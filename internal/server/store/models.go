package store

import (
	"encoding/json"
	"time"
)

// The JSON shapes here are the API contract documented in docs/API.md.

type Org struct {
	ID               string    `json:"id"`
	Name             string    `json:"name"`
	ServerURL        string    `json:"server_url"`
	UsageTracking    bool      `json:"usage_tracking"`
	IdleThresholdSec int       `json:"idle_threshold_sec"`
	CreatedAt        time.Time `json:"created_at"`
}

type User struct {
	ID           string     `json:"id"`
	OrgID        string     `json:"-"`
	Email        string     `json:"email"`
	Name         string     `json:"name"`
	Role         string     `json:"role"`
	PasswordHash string     `json:"-"`
	CreatedAt    time.Time  `json:"created_at"`
	LastLoginAt  *time.Time `json:"last_login_at"`
	MFAEnabled   bool       `json:"mfa_enabled"`
}

type Session struct {
	ID        string
	UserID    string
	OrgID     string
	CSRFToken string
	ExpiresAt time.Time
}

type Group struct {
	ID          string    `json:"id"`
	Name        string    `json:"name"`
	Description string    `json:"description"`
	BlockedApps []string  `json:"blocked_apps"`
	DeviceCount int       `json:"device_count"`
	CreatedAt   time.Time `json:"created_at"`
}

type EnrollmentToken struct {
	ID          string     `json:"id"`
	OrgID       string     `json:"-"`
	Token       string     `json:"token"`
	Description string     `json:"description"`
	GroupID     *string    `json:"group_id"`
	GroupName   *string    `json:"group_name"`
	ExpiresAt   *time.Time `json:"expires_at"`
	MaxUses     *int       `json:"max_uses"`
	Uses        int        `json:"uses"`
	Revoked     bool       `json:"revoked"`
	CreatedAt   time.Time  `json:"created_at"`
	CreatedBy   *string    `json:"created_by"`   // creator's email; nil if the user was deleted
	LastUsedAt  *time.Time `json:"last_used_at"` // newest enrollment with this token
}

type Device struct {
	ID              string     `json:"id"`
	OrgID           string     `json:"-"`
	Name            string     `json:"name"`
	Hostname        string     `json:"hostname"`
	OSFamily        string     `json:"os_family"`
	OSName          string     `json:"os_name"`
	OSVersion       string     `json:"os_version"`
	OSBuild         string     `json:"os_build"`
	Arch            string     `json:"arch"`
	Serial          string     `json:"serial"`
	Model           string     `json:"model"`
	Manufacturer    string     `json:"manufacturer"`
	AgentVersion    string     `json:"agent_version"`
	IPAddress       string     `json:"ip_address"`
	MACAddress      string     `json:"mac_address"`
	LoggedInUser    string     `json:"logged_in_user"`
	EmployeeName    string     `json:"employee_name"`
	RemoteIP        string     `json:"remote_ip"` // the address the agent last connected from
	Status          string     `json:"status"`
	LastSeenAt      *time.Time `json:"last_seen_at"`
	EnrolledAt      time.Time  `json:"enrolled_at"`
	ComplianceState string     `json:"compliance_state"`
	GroupID         *string    `json:"group_id"`
	GroupName       *string    `json:"group_name"`
	Tags            []string   `json:"tags"`
	CPUPct          *float64   `json:"cpu_pct"`
	MemPct          *float64   `json:"mem_pct"`
	DiskPct         *float64   `json:"disk_pct"`
	BatteryPct      *float64   `json:"battery_pct"`
}

type DeviceDetail struct {
	Device
	Inventory json.RawMessage `json:"inventory"`
	// RuleTags maps each tag a compliance rule added to the rules responsible.
	RuleTags map[string][]string `json:"rule_tags"`
}

type Software struct {
	Name        string     `json:"name"`
	Version     string     `json:"version"`
	Publisher   string     `json:"publisher"`
	Source      string     `json:"source"`
	InstallDate *string    `json:"install_date"`
	LastUsed    *time.Time `json:"last_used"`      // most recent tracked use by any user
	Category    string     `json:"category"`       // set by the API from the compliance catalog
	Flag        string     `json:"flag,omitempty"` // set by the API from the compliance catalog
	// Infrastructure: an admin marked this app as infrastructure in App usage.
	Infrastructure bool `json:"infrastructure"`
}

type TelemetryPoint struct {
	TS         time.Time `json:"ts"`
	CPUPct     *float64  `json:"cpu_pct"`
	MemPct     *float64  `json:"mem_pct"`
	DiskPct    *float64  `json:"disk_pct"`
	BatteryPct *float64  `json:"battery_pct"`
}

type Command struct {
	ID            string          `json:"id"`
	OrgID         string          `json:"-"`
	DeviceID      string          `json:"device_id"`
	DeviceName    string          `json:"device_name"`
	Type          string          `json:"type"`
	Payload       json.RawMessage `json:"payload"`
	Status        string          `json:"status"`
	ExitCode      *int            `json:"exit_code"`
	Stdout        string          `json:"stdout"`
	Stderr        string          `json:"stderr"`
	Error         *string         `json:"error"`
	IssuedByEmail *string         `json:"issued_by_email"`
	Source        string          `json:"source"`
	CreatedAt     time.Time       `json:"created_at"`
	SentAt        *time.Time      `json:"sent_at"`
	CompletedAt   *time.Time      `json:"completed_at"`
}

type Script struct {
	ID             string      `json:"id"`
	Name           string      `json:"name"`
	Description    string      `json:"description"`
	Shell          string      `json:"shell"`
	Body           string      `json:"body"`
	TimeoutSeconds int         `json:"timeout_seconds"`
	CreatedAt      time.Time   `json:"created_at"`
	UpdatedAt      time.Time   `json:"updated_at"`
	UsedBy         []ScriptUse `json:"used_by"`
}

// ScriptUse is a scheduled task or compliance rule whose action runs a script.
type ScriptUse struct {
	Kind string `json:"kind"` // "task" or "rule"
	ID   string `json:"id"`
	Name string `json:"name"`
}

type Condition struct {
	Field string          `json:"field"`
	Op    string          `json:"op"`
	Value json.RawMessage `json:"value"`
}

type CommandSpec struct {
	Type    string          `json:"type"`
	Payload json.RawMessage `json:"payload"`
}

type RuleActions struct {
	Alert   bool         `json:"alert"`
	Webhook bool         `json:"webhook"`
	Tag     *string      `json:"tag"`
	Command *CommandSpec `json:"command"`
}

type Rule struct {
	ID               string      `json:"id"`
	OrgID            string      `json:"-"`
	Name             string      `json:"name"`
	Description      string      `json:"description"`
	Enabled          bool        `json:"enabled"`
	Severity         string      `json:"severity"`
	OSFamilies       []string    `json:"os_families"`
	GroupID          *string     `json:"group_id"`
	Match            string      `json:"match"`
	Conditions       []Condition `json:"conditions"`
	Actions          RuleActions `json:"actions"`
	CreatedAt        time.Time   `json:"created_at"`
	UpdatedAt        time.Time   `json:"updated_at"`
	ViolatingDevices int         `json:"violating_devices"`
}

type ComplianceResult struct {
	RuleID      string    `json:"rule_id"`
	RuleName    string    `json:"rule_name"`
	Severity    string    `json:"severity"`
	Passed      bool      `json:"passed"`
	Details     string    `json:"details"`
	EvaluatedAt time.Time `json:"evaluated_at"`
}

// RuleViolation is one device failing a compliance rule, and why.
type RuleViolation struct {
	DeviceID    string    `json:"device_id"`
	DeviceName  string    `json:"device_name"`
	User        string    `json:"user"`
	OSFamily    string    `json:"os_family"`
	Details     string    `json:"details"`
	EvaluatedAt time.Time `json:"evaluated_at"`
}

type TaskTarget struct {
	GroupID   *string  `json:"group_id"`
	DeviceIDs []string `json:"device_ids"`
	All       bool     `json:"all"`
}

type TaskAction struct {
	Type    string          `json:"type"`
	Payload json.RawMessage `json:"payload"`
}

type Task struct {
	ID        string       `json:"id"`
	OrgID     string       `json:"-"`
	Name      string       `json:"name"`
	Enabled   bool         `json:"enabled"`
	Cron      string       `json:"cron"`
	Timezone  string       `json:"timezone"`
	Target    TaskTarget   `json:"target"`
	Action    TaskAction   `json:"action"`
	LastRunAt *time.Time   `json:"last_run_at"`
	LastRun   *TaskLastRun `json:"last_run"`
	NextRunAt *time.Time   `json:"next_run_at"`
	CreatedAt time.Time    `json:"created_at"`
}

// TaskLastRun is what the most recent run of a task did. Devices is how many
// it was sent to (or checked, for compliance checks), Skipped how many were
// left out because their OS can't run the script's shell. The status counts
// come from the commands that run created.
type TaskLastRun struct {
	Devices   int `json:"devices"`
	Skipped   int `json:"skipped"`
	Succeeded int `json:"succeeded"`
	Failed    int `json:"failed"`
	Pending   int `json:"pending"`
}

type Alert struct {
	ID         string     `json:"id"`
	OrgID      string     `json:"-"`
	DeviceID   *string    `json:"device_id"`
	DeviceName *string    `json:"device_name"`
	RuleID     *string    `json:"rule_id"`
	Severity   string     `json:"severity"`
	Title      string     `json:"title"`
	Message    string     `json:"message"`
	Status     string     `json:"status"`
	CreatedAt  time.Time  `json:"created_at"`
	ResolvedAt *time.Time `json:"resolved_at"`
}

type Webhook struct {
	ID             string     `json:"id"`
	OrgID          string     `json:"-"`
	Name           string     `json:"name"`
	URL            string     `json:"url"`
	Format         string     `json:"format"` // "generic" or "teams"
	Secret         string     `json:"secret"`
	Events         []string   `json:"events"`
	Enabled        bool       `json:"enabled"`
	CreatedAt      time.Time  `json:"created_at"`
	LastStatus     *int       `json:"last_status"`
	LastDeliveryAt *time.Time `json:"last_delivery_at"`
}

type AuditEntry struct {
	ID         int64           `json:"id"`
	OrgID      string          `json:"-"`
	TS         time.Time       `json:"ts"`
	ActorType  string          `json:"actor_type"`
	ActorID    *string         `json:"actor_id"`
	ActorEmail *string         `json:"actor_email"`
	Action     string          `json:"action"`
	TargetType *string         `json:"target_type"`
	TargetID   *string         `json:"target_id"`
	Details    json.RawMessage `json:"details"`
	IP         *string         `json:"ip"`
	PrevHash   string          `json:"-"`
	Hash       string          `json:"hash"`
}

type OSCount struct {
	OSFamily string `json:"os_family"`
	Count    int    `json:"count"`
	Online   int    `json:"online"`
}

// FailingRule is a compliance rule and how many active devices currently fail it.
type FailingRule struct {
	RuleID   string `json:"rule_id"`
	Name     string `json:"name"`
	Severity string `json:"severity"`
	Devices  int    `json:"devices"`
}

type Dashboard struct {
	DevicesTotal   int            `json:"devices_total"`
	Online         int            `json:"online"`
	Offline        int            `json:"offline"`
	Compliant      int            `json:"compliant"`
	NonCompliant   int            `json:"non_compliant"`
	Unknown        int            `json:"unknown"`
	OpenAlerts     int            `json:"open_alerts"`
	ByOS           []OSCount      `json:"by_os"`
	FailingRules   []FailingRule  `json:"failing_rules"`
	RecentAlerts   []Alert        `json:"recent_alerts"` // open alerts, most severe first
	RecentCommands []Command      `json:"recent_commands"`
	Health         []HealthIssue  `json:"health"`
	Posture        Posture        `json:"posture"`
	AgentVersions  []VersionCount `json:"agent_versions"`
	LatestAgent    string         `json:"latest_agent"` // set by the API from the published agent builds
	Trend          []Snapshot     `json:"trend"`        // daily history, oldest first; set by the API
}

// HealthIssue is one device needing attention on the Device health card.
// Kind is disk, cpu or memory (Value in percent) or offline (Value in seconds).
type HealthIssue struct {
	DeviceID   string     `json:"device_id"`
	Name       string     `json:"name"`
	Kind       string     `json:"kind"`
	Value      float64    `json:"value"`
	LastSeenAt *time.Time `json:"last_seen_at"`
}

// Posture counts devices by security setting; Reported is how many have sent an inventory.
type Posture struct {
	Reported       int `json:"reported"`
	Encrypted      int `json:"encrypted"`
	Firewall       int `json:"firewall"`
	Antivirus      int `json:"antivirus"`
	UpdatesPending int `json:"updates_pending"`
}

type VersionCount struct {
	Version string `json:"version"`
	Count   int    `json:"count"`
}
