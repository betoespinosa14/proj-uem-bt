// Package scheduler runs admin-defined cron tasks and the server's own
// housekeeping loops (offline detection, command timeouts, retention).
package scheduler

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"strings"
	"sync"
	"time"

	"github.com/robfig/cron/v3"

	"github.com/uem/uem/internal/protocol"
	"github.com/uem/uem/internal/server/audit"
	"github.com/uem/uem/internal/server/core"
	"github.com/uem/uem/internal/server/store"
)

const ActionComplianceCheck = "compliance_check"

var parser = cron.NewParser(cron.Minute | cron.Hour | cron.Dom | cron.Month | cron.Dow | cron.Descriptor)

// ValidateCron checks a standard 5-field cron expression.
func ValidateCron(expr string) error {
	if strings.Contains(expr, "TZ=") {
		return fmt.Errorf("invalid cron expression: set the time zone separately")
	}
	if _, err := parser.Parse(expr); err != nil {
		return fmt.Errorf("invalid cron expression: %v", err)
	}
	return nil
}

// ValidateTimezone checks an IANA time zone name such as "Asia/Manila".
func ValidateTimezone(tz string) error {
	if tz == "" || tz == "Local" {
		return fmt.Errorf("invalid time zone %q", tz)
	}
	if _, err := time.LoadLocation(tz); err != nil {
		return fmt.Errorf("unknown time zone %q", tz)
	}
	return nil
}

// spec is the expression the cron library runs: the task's cron in its zone.
func spec(cronExpr, tz string) string {
	if tz == "" {
		tz = "UTC"
	}
	return "CRON_TZ=" + tz + " " + cronExpr
}

// NextRuns returns the next n times an expression fires in the given zone,
// after from. It validates both, so the console can preview a schedule.
func NextRuns(cronExpr, tz string, from time.Time, n int) ([]time.Time, error) {
	if err := ValidateCron(cronExpr); err != nil {
		return nil, err
	}
	if err := ValidateTimezone(tz); err != nil {
		return nil, err
	}
	sched, err := parser.Parse(spec(cronExpr, tz))
	if err != nil {
		return nil, fmt.Errorf("invalid cron expression: %v", err)
	}
	out := make([]time.Time, 0, n)
	t := from
	for range n {
		t = sched.Next(t)
		if t.IsZero() {
			break
		}
		out = append(out, t)
	}
	return out, nil
}

type Scheduler struct {
	core *core.Core
	cron *cron.Cron

	mu      sync.Mutex
	entries map[string]cron.EntryID // taskID → cron entry
	ctx     context.Context

	OfflineAfter time.Duration
}

func New(c *core.Core) *Scheduler {
	return &Scheduler{
		core:         c,
		cron:         cron.New(cron.WithParser(parser), cron.WithLocation(time.UTC)),
		entries:      map[string]cron.EntryID{},
		OfflineAfter: 90 * time.Second,
	}
}

// SnapshotStartDelay gives agents time to reconnect after a server start before the
// first Dashboard snapshot is taken.
const SnapshotStartDelay = 5 * time.Minute

// Start loads tasks and begins the cron and housekeeping loops.
func (s *Scheduler) Start(ctx context.Context) error {
	s.ctx = ctx
	if err := s.Reload(ctx); err != nil {
		return err
	}
	s.cron.Start()
	go func() {
		<-ctx.Done()
		s.cron.Stop()
	}()
	go s.every(ctx, 15*time.Second, s.markOffline)
	go s.every(ctx, time.Minute, s.expireCommands)
	go s.every(ctx, time.Hour, s.retention)
	// Dashboard trends: today's figures, refreshed every hour. The first one waits a few
	// minutes: at start every device is marked offline until its agent reconnects, and a
	// snapshot taken then would record the whole fleet as offline.
	go func() {
		select {
		case <-ctx.Done():
			return
		case <-time.After(SnapshotStartDelay):
		}
		s.snapshot(ctx)
		s.every(ctx, time.Hour, s.snapshot)
	}()
	return nil
}

// Reload replaces all cron entries with the current enabled tasks.
func (s *Scheduler) Reload(ctx context.Context) error {
	tasks, err := s.core.Store.ListAllEnabledTasks(ctx)
	if err != nil {
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, id := range s.entries {
		s.cron.Remove(id)
	}
	s.entries = map[string]cron.EntryID{}
	for _, t := range tasks {
		taskID, orgID := t.ID, t.OrgID
		id, err := s.cron.AddFunc(spec(t.Cron, t.Timezone), func() {
			// Re-read so edits made since the last reload are honored.
			task, err := s.core.Store.GetTask(s.ctx, orgID, taskID)
			if err != nil || !task.Enabled {
				return
			}
			if _, err := s.Run(s.ctx, task, audit.System()); err != nil {
				slog.Error("scheduled task failed", "task", taskID, "err", err)
			}
		})
		if err != nil {
			slog.Warn("skipping task with invalid cron", "task", t.ID, "cron", t.Cron, "err", err)
			continue
		}
		s.entries[t.ID] = id
	}
	return nil
}

// Limits on how often a task may run. Commands queue for offline devices, so
// a too-frequent task piles up work, and a frequent reboot or lock makes the
// devices unusable.
const (
	MinInterval           = 5 * time.Minute
	MinDisruptiveInterval = time.Hour
)

// Disruptive reports whether an action interrupts the person using the device.
func Disruptive(action string) bool {
	return action == protocol.CmdReboot || action == protocol.CmdLock || action == protocol.CmdShutdown
}

// ShortestGap is the smallest time between consecutive runs over the next 10
// runs (0 if it runs fewer than twice).
func ShortestGap(cronExpr, tz string) (time.Duration, error) {
	next, err := NextRuns(cronExpr, tz, time.Now(), 10)
	if err != nil {
		return 0, err
	}
	var gap time.Duration
	for i := 1; i < len(next); i++ {
		if d := next[i].Sub(next[i-1]); gap == 0 || d < gap {
			gap = d
		}
	}
	return gap, nil
}

// CheckFrequency refuses schedules that run too often for their action.
func CheckFrequency(cronExpr, tz, action string) error {
	gap, err := ShortestGap(cronExpr, tz)
	if err != nil || gap == 0 {
		return err
	}
	if gap < MinInterval {
		return fmt.Errorf("tasks can run at most every 5 minutes; this schedule runs every %s", humanGap(gap))
	}
	if Disruptive(action) && gap < MinDisruptiveInterval {
		return fmt.Errorf("a reboot or lock task can run at most once an hour; this schedule runs every %s", humanGap(gap))
	}
	return nil
}

func humanGap(d time.Duration) string {
	if m := int(d.Minutes()); m == 1 {
		return "minute"
	} else if m < 60 {
		return fmt.Sprintf("%d minutes", m)
	}
	return d.String()
}

// RunResult is what one run of a task did.
type RunResult struct {
	Devices int `json:"devices"` // devices the action was sent to (or checked)
	Skipped int `json:"skipped"` // devices whose OS can't run the script's shell
}

// Run executes a task now against its targets. Devices whose OS can't run the
// script's shell are skipped rather than sent a command that is bound to fail.
func (s *Scheduler) Run(ctx context.Context, t store.Task, actor audit.Actor) (RunResult, error) {
	var res RunResult
	filter := store.DeviceFilter{}
	switch {
	case t.Target.All:
	case t.Target.GroupID != nil:
		filter.GroupID = *t.Target.GroupID
	default:
		filter.IDs = t.Target.DeviceIDs
	}
	devices, err := s.core.Store.ListDevices(ctx, t.OrgID, filter)
	if err != nil {
		return res, err
	}
	shell := ""
	if t.Action.Type == protocol.CmdRunScript {
		resolved, err := s.core.ResolvePayload(ctx, t.OrgID, t.Action.Type, t.Action.Payload)
		if err != nil {
			return res, err
		}
		var p struct {
			Shell string `json:"shell"`
		}
		_ = json.Unmarshal(resolved, &p)
		shell = p.Shell
	}
	// Recorded before any command is created, so the last-run counts (commands
	// created since last_run_at) include every command of this run.
	start := time.Now()
	for _, d := range devices {
		if shell != "" && !core.ShellRunsOn(shell, d.OSFamily) {
			res.Skipped++
			continue
		}
		if t.Action.Type == ActionComplianceCheck {
			err = s.core.EvaluateDevice(ctx, t.OrgID, d.ID)
		} else {
			var cmd store.Command
			cmd, err = s.core.IssueCommand(ctx, t.OrgID, d.ID, t.Action.Type, t.Action.Payload, actor, "scheduler")
			if err == nil {
				err = s.core.Store.SetCommandTask(ctx, cmd.ID, t.ID)
			}
		}
		if err != nil {
			slog.Warn("task target failed", "task", t.ID, "device", d.ID, "err", err)
			continue
		}
		res.Devices++
	}
	_ = s.core.Store.TouchTaskRun(ctx, t.ID, start, res.Devices, res.Skipped)
	details := map[string]any{"name": t.Name, "action": t.Action.Type, "devices": res.Devices}
	if res.Skipped > 0 {
		details["skipped_wrong_os"] = res.Skipped
	}
	s.core.Audit.Record(ctx, audit.Event{OrgID: t.OrgID, Actor: actor, Action: "task.run", TargetType: "task", TargetID: t.ID,
		Details: details})
	return res, nil
}

func (s *Scheduler) every(ctx context.Context, d time.Duration, fn func(context.Context)) {
	t := time.NewTicker(d)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
			fn(ctx)
		}
	}
}

func (s *Scheduler) markOffline(ctx context.Context) {
	refs, err := s.core.Store.MarkStaleOffline(ctx, time.Now().Add(-s.OfflineAfter))
	if err != nil {
		slog.Error("mark offline", "err", err)
		return
	}
	for _, r := range refs {
		s.core.Hub.DisconnectAgent(r.ID)
		s.core.PublishDevice(ctx, r.OrgID, r.ID)
		if d, err := s.core.Store.GetDevice(ctx, r.OrgID, r.ID); err == nil {
			s.core.Hooks.Emit(ctx, r.OrgID, "device.offline", d)
		}
	}
}

func (s *Scheduler) expireCommands(ctx context.Context) {
	// Scripts may run up to an hour; allow margin before declaring them lost.
	cmds, err := s.core.Store.ExpireStaleCommands(ctx, 75*time.Minute)
	if err != nil {
		slog.Error("expire commands", "err", err)
		return
	}
	for _, c := range cmds {
		s.core.Hub.Publish(c.OrgID, "command.updated", c)
	}
}

func (s *Scheduler) snapshot(ctx context.Context) {
	if err := s.core.SnapshotFleet(ctx, time.Now()); err != nil && ctx.Err() == nil {
		slog.Error("dashboard snapshot", "err", err)
	}
}

func (s *Scheduler) retention(ctx context.Context) {
	now := time.Now()
	if err := s.core.Store.PurgeSnapshots(ctx, now.Add(-core.SnapshotRetention)); err != nil {
		slog.Error("purge dashboard snapshots", "err", err)
	}
	if err := s.core.Store.PurgeTelemetry(ctx, now.Add(-30*24*time.Hour)); err != nil {
		slog.Error("purge telemetry", "err", err)
	}
	if err := s.core.Store.PurgeUsage(ctx, now.AddDate(0, 0, -400)); err != nil {
		slog.Error("purge usage", "err", err)
	}
	if err := s.core.Store.PurgeExpiredSessions(ctx, now); err != nil {
		slog.Error("purge sessions", "err", err)
	}
	if err := s.core.Store.PurgeExpiredTrustedBrowsers(ctx, now); err != nil {
		slog.Error("purge remembered browsers", "err", err)
	}
}
