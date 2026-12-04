"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CalendarClock, ChevronRight, Info, Pencil, Play, Plus, Search, Trash2, X } from "lucide-react";
import {
  api,
  OS_SHELLS,
  qk,
  shellRunsOn,
  type Command,
  type Device,
  type Script,
  type Task,
  type TaskActionType,
  type TaskInput,
} from "@/lib/api";
import { useDebounced } from "@/lib/hooks";
import { useCan } from "@/lib/session";
import { cn, formatDateTime, osLabel, relativeTime, titleCase } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { TableSkeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Segmented } from "@/components/ui/tabs";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { CommandStatusBadge, EmptyState, ErrorState, OsIcon, PageHeader } from "@/components/common";
import { CommandOutput } from "@/components/commands";
import { toast } from "@/components/toast";

/** Times are in the task's own time zone (shown next to the cron box). */
const CRON_PRESETS = [
  { value: "0 * * * *", label: "Every hour" },
  { value: "0 2 * * *", label: "Daily at 02:00" },
  { value: "0 9 * * 1-5", label: "Weekdays at 09:00" },
  { value: "0 3 * * 0", label: "Sundays at 03:00" },
  { value: "0 0 1 * *", label: "Monthly on the 1st at 00:00" },
];

const ACTIONS: { value: TaskActionType; label: string }[] = [
  { value: "run_script", label: "Run a library script" },
  { value: "compliance_check", label: "Re-evaluate compliance" },
  { value: "refresh_inventory", label: "Refresh inventory" },
  { value: "reboot", label: "Reboot" },
  { value: "lock", label: "Lock screen" },
];

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const DESCRIPTORS: Record<string, string> = {
  "@hourly": "Every hour at :00",
  "@daily": "Every day at 00:00",
  "@midnight": "Every day at 00:00",
  "@weekly": "Sundays at 00:00",
  "@monthly": "Day 1 of each month at 00:00",
  "@yearly": "1 January at 00:00",
  "@annually": "1 January at 00:00",
};

const browserZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
};

const isNum = (s: string, max: number) => /^\d{1,2}$/.test(s) && Number(s) <= max;
const pad = (s: string) => s.padStart(2, "0");

/** A plain-words summary for common cron patterns, or null when the times list says it better. */
function describeCron(cron: string): string | null {
  const expr = cron.trim().replace(/\s+/g, " ");
  if (DESCRIPTORS[expr]) return DESCRIPTORS[expr];
  const f = expr.split(" ");
  if (f.length !== 5) return null;
  const [m, h, dom, mon, dow] = f as [string, string, string, string, string];
  if (mon !== "*") return null;
  if (expr === "* * * * *") return "Every minute";
  const step = /^\*\/(\d+)$/.exec(m);
  if (step && h === "*" && dom === "*" && dow === "*") return `Every ${step[1]} minutes`;
  if (!isNum(m, 59)) return null;
  if (h === "*" && dom === "*" && dow === "*") return `Every hour at :${pad(m)}`;
  if (!isNum(h, 23)) return null;
  const at = `${pad(h)}:${pad(m)}`;
  if (dom === "*" && dow === "*") return `Every day at ${at}`;
  if (dom === "*" && (dow === "1-5" || dow === "MON-FRI")) return `Weekdays at ${at}`;
  if (dom === "*" && (dow === "0,6" || dow === "6,0")) return `Weekends at ${at}`;
  if (dom === "*" && /^[0-7](,[0-7])*$/.test(dow)) {
    const days = dow.split(",").map((d) => DAYS[Number(d)] ?? d);
    return `${days.length === 1 ? `${days[0]}s` : days.map((d) => d.slice(0, 3)).join(", ")} at ${at}`;
  }
  if (dow === "*" && isNum(dom, 31) && Number(dom) > 0) return `Day ${Number(dom)} of each month at ${at}`;
  return null;
}

/** "Sat 5 Dec, 02:00" in the given zone. */
function formatInZone(ts: string, timeZone: string) {
  try {
    return new Date(ts).toLocaleString(undefined, {
      timeZone,
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  } catch {
    return new Date(ts).toLocaleString();
  }
}

function timeInZone(ts: string, timeZone: string) {
  return new Date(ts).toLocaleTimeString(undefined, { timeZone, hour: "2-digit", minute: "2-digit", hour12: false });
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "Windows", "macOS and Linux": the OSes that can run a shell. */
function osesFor(shell: string, joiner = "and") {
  const names = Object.entries(OS_SHELLS)
    .filter(([, shells]) => shells.includes(shell as never))
    .map(([os]) => osLabel(os));
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} ${joiner} ${names[names.length - 1]}` : (names[0] ?? shell);
}

export default function TasksPage() {
  const can = useCan();
  const qc = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: qk.tasks, queryFn: api.tasks.list });
  const scripts = useQuery({ queryKey: qk.scripts, queryFn: api.scripts.list });
  const groups = useQuery({ queryKey: qk.groups, queryFn: api.groups.list });
  const [editing, setEditing] = useState<Task | "new" | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);
  const [lastRunOf, setLastRunOf] = useState<{ task: Task; filter: RunFilter } | null>(null);

  const invalidate = () => void qc.invalidateQueries({ queryKey: qk.tasks });
  const run = useMutation({
    mutationFn: (t: Task) => api.tasks.run(t.id),
    onSuccess: (r, t) => {
      const sent = t.action.type === "compliance_check" ? `Checked ${plural(r.devices, "device")}.` : `Sent to ${plural(r.devices, "device")}.`;
      toast.success("Task started", r.skipped ? `${sent} ${plural(r.skipped, "device")} skipped: their OS can't run this script.` : sent);
      invalidate();
    },
    onError: (e) => toast.error("Couldn't run task", e),
  });
  const toggle = useMutation({
    mutationFn: (t: Task) => api.tasks.update(t.id, { enabled: !t.enabled }),
    onSuccess: invalidate,
    onError: (e) => toast.error("Couldn't update task", e),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.tasks.remove(id),
    onSuccess: () => {
      toast.success("Task deleted");
      setDeleting(null);
      invalidate();
    },
    onError: (e) => toast.error("Couldn't delete task", e),
  });

  const actionLabel = (t: Task) => {
    if (t.action.type === "run_script") {
      const s = scripts.data?.items.find((x) => x.id === t.action.payload.script_id);
      return s ? `Script: ${s.name} (${s.shell})` : "Run script (script deleted)";
    }
    return ACTIONS.find((a) => a.value === t.action.type)?.label ?? titleCase(t.action.type);
  };
  const targetLabel = (t: Task) =>
    t.target.all
      ? "All devices"
      : t.target.group_id
        ? `Group: ${groups.data?.items.find((g) => g.id === t.target.group_id)?.name ?? "…"}`
        : plural(t.target.device_ids.length, "device");

  return (
    <>
      <PageHeader
        title="Scheduled tasks"
        description="Automate scripts, reboots, inventory refreshes and compliance checks on a schedule."
        actions={
          can("tasks.write") && (
            <Button onClick={() => setEditing("new")}>
              <Plus /> New task
            </Button>
          )
        }
      />
      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <Card className="overflow-hidden">
          {isLoading ? (
            <TableSkeleton rows={3} cols={5} />
          ) : !data?.items.length ? (
            <EmptyState icon={CalendarClock} title="No scheduled tasks" description="For example: re-check compliance nightly, or run a cleanup script every Sunday." />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Task</TH>
                  <TH>Schedule</TH>
                  <TH className="hidden md:table-cell">Target</TH>
                  <TH className="hidden lg:table-cell">Last run</TH>
                  <TH className="hidden sm:table-cell">Next run</TH>
                  <TH>Enabled</TH>
                  <TH className="w-28">
                    <span className="sr-only">Actions</span>
                  </TH>
                </TR>
              </THead>
              <TBody>
                {data.items.map((t) => (
                  <TR key={t.id}>
                    <TD>
                      <p className="font-medium">{t.name}</p>
                      <p className="text-xs text-muted-foreground">{actionLabel(t)}</p>
                    </TD>
                    <TD>
                      <p className="text-sm">{describeCron(t.cron) ?? <span className="font-mono">{t.cron}</span>}</p>
                      <p className="whitespace-nowrap text-xs text-muted-foreground">
                        {describeCron(t.cron) && <span className="font-mono">{t.cron} · </span>}
                        {t.timezone}
                      </p>
                    </TD>
                    <TD className="hidden whitespace-nowrap md:table-cell">{targetLabel(t)}</TD>
                    <TD className="hidden text-xs lg:table-cell">
                      <LastRun task={t} onOpen={(filter) => setLastRunOf({ task: t, filter })} />
                    </TD>
                    <TD className="hidden whitespace-nowrap text-xs text-muted-foreground sm:table-cell">
                      {t.enabled && t.next_run_at ? formatInZone(t.next_run_at, t.timezone) : t.enabled ? "—" : "Paused"}
                    </TD>
                    <TD>
                      <Switch checked={t.enabled} disabled={!can("tasks.write")} onCheckedChange={() => toggle.mutate(t)} aria-label={`Enable ${t.name}`} />
                    </TD>
                    <TD>
                      {can("tasks.write") && (
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => run.mutate(t)}
                            loading={run.isPending && run.variables?.id === t.id}
                            aria-label={`Run ${t.name} now`}
                            title="Run now"
                          >
                            <Play />
                          </Button>
                          <Button variant="ghost" size="icon-sm" onClick={() => setEditing(t)} aria-label={`Edit ${t.name}`} title="Edit task">
                            <Pencil />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setDeleting(t)}
                            aria-label={`Delete ${t.name}`}
                            title="Delete task"
                            className="hover:text-destructive"
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      )}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </Card>
      )}
      {lastRunOf && (
        <LastRunDialog
          task={lastRunOf.task}
          initialFilter={lastRunOf.filter}
          shell={scripts.data?.items.find((x) => x.id === lastRunOf.task.action.payload.script_id)?.shell}
          onClose={() => setLastRunOf(null)}
        />
      )}
      {editing && <TaskDialog task={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete "${deleting?.name}"?`}
        description="It won't run again. Commands it already sent stay in each device's history, and the audit log keeps its runs."
        confirmLabel="Delete task"
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </>
  );
}

type RunFilter = "all" | "failed" | "waiting" | "succeeded";
const WAITING = ["queued", "sent", "running"];
const FAILED = ["failed", "timeout", "cancelled"];
const inFilter = (c: Command, f: RunFilter) =>
  f === "all" || (f === "failed" ? FAILED.includes(c.status) : f === "waiting" ? WAITING.includes(c.status) : c.status === "succeeded");

/** "Ran 2h ago" plus what happened. Each count opens the run's devices, filtered to it. */
function LastRun({ task: t, onOpen }: { task: Task; onOpen: (f: RunFilter) => void }) {
  if (!t.last_run_at) return <span className="text-muted-foreground">Never run</span>;
  const r = t.last_run;
  const parts: { text: string; className?: string; filter?: RunFilter }[] = [];
  if (r) {
    if (t.action.type === "compliance_check") {
      parts.push({ text: `Checked ${plural(r.devices, "device")}` });
    } else {
      if (r.succeeded) parts.push({ text: `${r.succeeded} succeeded`, className: "text-success", filter: "succeeded" });
      if (r.failed) parts.push({ text: `${r.failed} failed`, className: "font-medium text-destructive", filter: "failed" });
      if (r.pending) parts.push({ text: `${r.pending} waiting`, filter: "waiting" });
      if (!r.devices) parts.push({ text: "Sent to no devices" });
    }
    if (r.skipped) parts.push({ text: `${r.skipped} skipped`, className: "text-muted-foreground" });
  }
  const clickable = t.action.type !== "compliance_check" && !!r?.devices;
  return (
    <div>
      {clickable ? (
        <button
          type="button"
          onClick={() => onOpen("all")}
          className="inline-flex items-center gap-0.5 rounded text-muted-foreground underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          title="See each device's result"
        >
          Ran {relativeTime(t.last_run_at)}
          <ChevronRight className="h-3 w-3" />
        </button>
      ) : (
        <p className="text-muted-foreground">Ran {relativeTime(t.last_run_at)}</p>
      )}
      {parts.length > 0 && (
        <p>
          {parts.map((p, i) => (
            <span key={p.text} className="whitespace-nowrap">
              {i > 0 && <span className="text-muted-foreground"> · </span>}
              {p.filter && clickable ? (
                <button
                  type="button"
                  onClick={() => onOpen(p.filter!)}
                  className={cn(
                    "rounded underline decoration-dotted underline-offset-2 hover:decoration-solid focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                    p.className,
                  )}
                  title={`Show the ${p.text.replace(/^\d+ /, "")} devices`}
                >
                  {p.text}
                </button>
              ) : (
                <span
                  className={p.className}
                  title={p.text.endsWith("skipped") ? "Their OS can't run this script, so it wasn't sent to them." : undefined}
                >
                  {p.text}
                </span>
              )}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

/** Each device's result in the task's most recent run, with its output. */
function LastRunDialog({
  task,
  initialFilter,
  shell,
  onClose,
}: {
  task: Task;
  initialFilter: RunFilter;
  shell?: string;
  onClose: () => void;
}) {
  const [filter, setFilter] = useState<RunFilter>(initialFilter);
  const [open, setOpen] = useState<string | null>(null);
  const { data, isLoading, error } = useQuery({
    queryKey: qk.taskLastRun(task.id),
    queryFn: () => api.tasks.lastRun(task.id),
    refetchInterval: (q) => (q.state.data?.items.some((c) => WAITING.includes(c.status)) ? 10_000 : false),
  });
  const all = (data?.items ?? []).slice().sort((a, b) => a.device_name.localeCompare(b.device_name));
  const count = (f: RunFilter) => all.filter((c) => inFilter(c, f)).length;
  const shown = all.filter((c) => inFilter(c, filter));
  const skipped = task.last_run?.skipped ?? 0;
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Last run: ${task.name}`}
      description={task.last_run_at ? `Started ${formatDateTime(task.last_run_at)}. Devices that were offline run it when they reconnect.` : undefined}
      size="lg"
      footer={
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="space-y-3">
        <Segmented
          value={filter}
          onChange={(f) => {
            setFilter(f);
            setOpen(null);
          }}
          options={[
            { value: "all", label: `All ${count("all")}` },
            { value: "failed", label: `Failed ${count("failed")}` },
            { value: "waiting", label: `Waiting ${count("waiting")}` },
            { value: "succeeded", label: `Succeeded ${count("succeeded")}` },
          ]}
        />
        {error ? (
          <ErrorState error={error} />
        ) : isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (
          <div className="max-h-[26rem] overflow-y-auto rounded-md border border-border">
            <Table>
              <THead>
                <TR>
                  <TH>Device</TH>
                  <TH>Status</TH>
                  <TH className="hidden sm:table-cell">Exit code</TH>
                  <TH className="hidden sm:table-cell">Finished</TH>
                  <TH className="w-8">
                    <span className="sr-only">Output</span>
                  </TH>
                </TR>
              </THead>
              <TBody>
                {shown.map((c) => (
                  <Fragment key={c.id}>
                    <TR className="cursor-pointer" onClick={() => setOpen(open === c.id ? null : c.id)}>
                      <TD>
                        <Link
                          href={`/devices/${c.device_id}?tab=commands`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-medium text-primary underline-offset-2 hover:underline"
                        >
                          {c.device_name}
                        </Link>
                      </TD>
                      <TD>
                        <CommandStatusBadge status={c.status} />
                      </TD>
                      <TD className="hidden font-mono text-xs sm:table-cell">{c.exit_code ?? "—"}</TD>
                      <TD className="hidden whitespace-nowrap text-xs text-muted-foreground sm:table-cell">
                        {c.completed_at ? relativeTime(c.completed_at) : "—"}
                      </TD>
                      <TD>
                        <button
                          type="button"
                          aria-expanded={open === c.id}
                          aria-label={`${open === c.id ? "Hide" : "Show"} output for ${c.device_name}`}
                          className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <ChevronRight className={cn("h-4 w-4 transition-transform", open === c.id && "rotate-90")} />
                        </button>
                      </TD>
                    </TR>
                    {open === c.id && (
                      <TR>
                        <TD colSpan={5} className="bg-muted/30">
                          <CommandOutput cmd={c} />
                        </TD>
                      </TR>
                    )}
                  </Fragment>
                ))}
                {shown.length === 0 && (
                  <TR>
                    <TD colSpan={5} className="text-center text-sm text-muted-foreground">
                      {all.length ? "No devices with this result." : "This run sent no commands."}
                    </TD>
                  </TR>
                )}
              </TBody>
            </Table>
          </div>
        )}
        {skipped > 0 && (
          <p className="text-xs text-muted-foreground">
            {plural(skipped, "device")} skipped: their OS can&apos;t run {shell ?? "this script"}.
          </p>
        )}
      </div>
    </Dialog>
  );
}

function TaskDialog({ task, onClose }: { task: Task | null; onClose: () => void }) {
  const qc = useQueryClient();
  const scripts = useQuery({ queryKey: qk.scripts, queryFn: api.scripts.list });
  const groups = useQuery({ queryKey: qk.groups, queryFn: api.groups.list });
  const devices = useQuery({ queryKey: qk.devices({}), queryFn: () => api.devices.list({}) });
  const localZone = useMemo(browserZone, []);
  const [name, setName] = useState(task?.name ?? "");
  const [cron, setCron] = useState(task?.cron ?? "0 2 * * *");
  const [timezone, setTimezone] = useState(task?.timezone ?? localZone);
  const [enabled, setEnabled] = useState(task?.enabled ?? true);
  const [actionType, setActionType] = useState<TaskActionType>(task?.action.type ?? "run_script");
  const [scriptId, setScriptId] = useState(typeof task?.action.payload.script_id === "string" ? task.action.payload.script_id : "");
  const initialTarget = task ? (task.target.all ? "all" : task.target.group_id ? "group" : "devices") : "all";
  const [targetKind, setTargetKind] = useState<"all" | "group" | "devices">(initialTarget);
  const [groupId, setGroupId] = useState(task?.target.group_id ?? "");
  const [deviceIds, setDeviceIds] = useState<string[]>(task?.target.device_ids ?? []);

  const zoneOptions = [...new Set([localZone, "UTC", timezone])].map((z) => ({
    value: z,
    label: z === localZone && z !== "UTC" ? `${z} (local)` : z,
  }));

  const debouncedCron = useDebounced(cron.trim(), 300);
  const preview = useQuery({
    queryKey: ["taskPreview", debouncedCron, timezone, actionType],
    queryFn: () => api.tasks.preview(debouncedCron, timezone, actionType),
    enabled: debouncedCron !== "",
    retry: false,
    staleTime: 30_000,
  });
  const previewSettled = debouncedCron === cron.trim() && !preview.isFetching;
  const cronInvalid = previewSettled && preview.isError;

  const script = actionType === "run_script" ? scripts.data?.items.find((s) => s.id === scriptId) : undefined;
  const allDevices = devices.data?.items ?? [];
  const targeted =
    targetKind === "all"
      ? allDevices
      : targetKind === "group"
        ? allDevices.filter((d) => groupId && d.group_id === groupId)
        : allDevices.filter((d) => deviceIds.includes(d.id));
  // Specific devices where none can run the chosen script: saving would do nothing.
  const noneCanRun =
    targetKind === "devices" && !!script && targeted.length > 0 && targeted.every((d) => !shellRunsOn(script.shell, d.os_family));

  // Reboot/lock tasks, and anything that runs more than once an hour, need an explicit tick.
  const gapMin = previewSettled && preview.data ? Math.round(preview.data.min_gap_seconds / 60) : 0;
  const disruptive = actionType === "reboot" || actionType === "lock";
  const frequent = gapMin > 0 && gapMin < 60;
  const willRunOn = script ? targeted.filter((d) => shellRunsOn(script.shell, d.os_family)).length : targeted.length;
  const summary = describeCron(cron);
  const when = summary ? summary.charAt(0).toLowerCase() + summary.slice(1) : "on this schedule";
  const confirmText = disruptive
    ? `Yes, ${actionType === "reboot" ? "reboot" : "lock"} ${targetKind === "all" ? "all " : ""}${plural(willRunOn, "device")} ${when} (${timezone}).`
    : frequent
      ? `Yes, run this every ${gapMin} minutes on ${plural(willRunOn, "device")}.`
      : "";
  const confirmSig = `${confirmText}|${cron.trim()}|${actionType}|${targetKind}|${groupId}|${deviceIds.join(",")}`;
  const [confirmedSig, setConfirmedSig] = useState("");
  const needsConfirm = (disruptive || frequent) && !cronInvalid;
  const confirmed = !needsConfirm || confirmedSig === confirmSig;

  const save = useMutation({
    mutationFn: () => {
      const body: TaskInput = {
        name,
        cron: cron.trim(),
        timezone,
        enabled,
        action: { type: actionType, payload: actionType === "run_script" ? { script_id: scriptId } : {} },
        target: {
          all: targetKind === "all",
          group_id: targetKind === "group" ? groupId : null,
          device_ids: targetKind === "devices" ? deviceIds : [],
        },
      };
      return task ? api.tasks.update(task.id, body) : api.tasks.create(body);
    },
    onSuccess: () => {
      toast.success(task ? "Task saved" : "Task created");
      void qc.invalidateQueries({ queryKey: qk.tasks });
      onClose();
    },
    onError: (e) => toast.error("Couldn't save task", e),
  });

  const valid =
    name.trim() &&
    cron.trim() &&
    !cronInvalid &&
    (actionType !== "run_script" || scriptId) &&
    (targetKind !== "group" || groupId) &&
    (targetKind !== "devices" || deviceIds.length > 0) &&
    !noneCanRun &&
    confirmed;

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={task ? "Edit task" : "New scheduled task"}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={save.isPending} disabled={!valid} onClick={() => save.mutate()}>
            Save task
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Name" htmlFor="tname">
          <Input id="tname" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Nightly compliance check" />
        </Field>
        <div className="space-y-2">
          <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[1fr_1fr_11rem]">
            <Field label="Schedule" htmlFor="tpreset">
              <Select
                id="tpreset"
                value={CRON_PRESETS.some((p) => p.value === cron.trim()) ? cron.trim() : ""}
                onValueChange={(v) => v && setCron(v)}
                placeholder="Custom"
                options={CRON_PRESETS}
              />
            </Field>
            <Field label="Cron expression" htmlFor="tcron">
              <Input
                id="tcron"
                className="font-mono"
                value={cron}
                onChange={(e) => setCron(e.target.value)}
                aria-invalid={cronInvalid || undefined}
                aria-describedby="tcron-preview"
                spellCheck={false}
                autoComplete="off"
              />
            </Field>
            <Field label="Time zone" htmlFor="ttz">
              <Select id="ttz" value={timezone} onValueChange={(v) => v && setTimezone(v)} options={zoneOptions} />
            </Field>
          </div>
          <SchedulePreview
            id="tcron-preview"
            cron={cron.trim()}
            timezone={timezone}
            localZone={localZone}
            next={previewSettled && !preview.isError ? preview.data?.next : undefined}
            error={cronInvalid ? preview.error : null}
          />
        </div>
        <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2">
          <Field label="Action" htmlFor="taction">
            <Select id="taction" value={actionType} onValueChange={(v) => setActionType(v as TaskActionType)} options={ACTIONS} />
          </Field>
          {actionType === "run_script" && (
            <Field label="Script" htmlFor="tscript">
              <Select
                id="tscript"
                value={scriptId}
                onValueChange={setScriptId}
                placeholder="Choose a script"
                options={(scripts.data?.items ?? []).map((s) => ({ value: s.id, label: `${s.name} (${s.shell})` }))}
              />
            </Field>
          )}
        </div>
        <div>
          <p className="mb-2 text-sm font-medium">Target</p>
          <Segmented
            value={targetKind}
            onChange={setTargetKind}
            options={[
              { value: "all", label: "All devices" },
              { value: "group", label: "A group" },
              { value: "devices", label: "Specific devices" },
            ]}
          />
          {targetKind === "group" && (
            <Select
              className="mt-3"
              aria-label="Target group"
              value={groupId}
              onValueChange={setGroupId}
              placeholder="Choose a group"
              options={(groups.data?.items ?? []).map((g) => ({ value: g.id, label: g.name }))}
            />
          )}
          {targetKind === "devices" && (
            <DevicePicker devices={allDevices} loading={devices.isLoading} selected={deviceIds} onChange={setDeviceIds} script={script} />
          )}
          {script && <ShellNote script={script} targeted={targeted} blocking={noneCanRun} />}
        </div>
        {needsConfirm && previewSettled && (
          <label className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm">
            <Checkbox
              className="mt-0.5"
              checked={confirmedSig === confirmSig}
              onChange={(e) => setConfirmedSig(e.target.checked ? confirmSig : "")}
            />
            <span>
              <span className="font-medium">{confirmText}</span>
              <span className="block text-xs text-muted-foreground">
                {disruptive
                  ? "People using these devices are interrupted. Devices that are off run it when they next connect."
                  : "Each run queues a command for every target; devices that are off get them all when they reconnect."}
              </span>
            </span>
          </label>
        )}
        <label className="flex items-center gap-3 text-sm">
          <Switch checked={enabled} onCheckedChange={setEnabled} aria-label="Task enabled" /> Enabled
        </label>
      </div>
    </Dialog>
  );
}

/** Plain-words summary and the next run times, or why the expression is wrong. */
function SchedulePreview({
  id,
  cron,
  timezone,
  localZone,
  next,
  error,
}: {
  id: string;
  cron: string;
  timezone: string;
  localZone: string;
  next: string[] | undefined;
  error: unknown;
}) {
  if (!cron) {
    return (
      <p id={id} className="text-xs text-muted-foreground">
        Five fields: minute hour day month weekday.
      </p>
    );
  }
  if (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return (
      <p id={id} className="flex items-start gap-1.5 text-xs text-destructive" role="alert">
        <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />
        <span>
          {/^invalid cron expression: /i.test(msg)
            ? `${msg.replace(/^invalid cron expression: /i, "This schedule isn't valid: ")}. Use five fields: minute hour day month weekday.`
            : `${msg.charAt(0).toUpperCase()}${msg.slice(1)}.`}
        </span>
      </p>
    );
  }
  const summary = describeCron(cron);
  const otherZone = timezone !== localZone;
  return (
    <div id={id} className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs" aria-live="polite">
      <p>
        <span className="font-medium">{summary ?? "Custom schedule"}</span>
        <span className="text-muted-foreground"> ({timezone})</span>
      </p>
      <p className="mt-0.5 text-muted-foreground">
        {next ? (
          next.length ? (
            <>
              Next runs: {next.map((n) => formatInZone(n, timezone)).join(" · ")}
              {otherZone && next[0] && (
                <>
                  {" "}
                  · first one is {timeInZone(next[0], localZone)} in {localZone}
                </>
              )}
            </>
          ) : (
            "This schedule never runs."
          )
        ) : (
          "Working out the next runs…"
        )}
      </p>
    </div>
  );
}

/** Which targeted devices will be skipped because their OS can't run the script's shell. */
function ShellNote({ script, targeted, blocking }: { script: Script; targeted: Device[]; blocking?: boolean }) {
  const skipped = targeted.filter((d) => !shellRunsOn(script.shell, d.os_family));
  if (!targeted.length || !skipped.length) return null;
  const none = skipped.length === targeted.length;
  const skippedOs = [...new Set(skipped.map((d) => osLabel(d.os_family)))].join(" and ");
  return (
    <p
      className={cn("mt-2 flex items-start gap-1.5 text-xs", blocking ? "text-destructive" : none ? "text-warning" : "text-muted-foreground")}
      role={blocking ? "alert" : undefined}
    >
      {none ? <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" /> : <Info className="mt-px h-3.5 w-3.5 shrink-0" />}
      <span>
        This {script.shell} script runs on {osesFor(script.shell)} only.{" "}
        {blocking
          ? `None of the selected devices can run it. Pick at least one ${osesFor(script.shell, "or")} device.`
          : none
            ? `None of the ${plural(targeted.length, "device")} in this target can run it today, so it would do nothing until one joins.`
            : `${plural(skipped.length, `${skippedOs} device`)} in this target will be skipped.`}
      </span>
    </p>
  );
}

const OS_FILTERS = [
  { value: "all", label: "All" },
  { value: "windows", label: "Windows" },
  { value: "macos", label: "macOS" },
  { value: "linux", label: "Linux" },
] as const;
type OsFilter = (typeof OS_FILTERS)[number]["value"];

function DevicePicker({
  devices,
  loading,
  selected,
  onChange,
  script,
}: {
  devices: Device[];
  loading: boolean;
  selected: string[];
  onChange: (ids: string[]) => void;
  script?: Script;
}) {
  const [q, setQ] = useState("");
  const [os, setOs] = useState<OsFilter>("all");
  const needle = q.trim().toLowerCase();
  // The OS is chosen with the chips; the search box matches names only, so "mac" doesn't catch "Macanip".
  const shown = devices.filter(
    (d) =>
      (os === "all" || d.os_family === os) &&
      (!needle || [d.name, d.hostname, d.employee_name, d.group_name ?? ""].some((v) => v?.toLowerCase().includes(needle))),
  );
  const filtering = !!needle || os !== "all";
  const sel = new Set(selected);
  const canPick = (d: Device) => !script || shellRunsOn(script.shell, d.os_family);
  const pickable = shown.filter(canPick);
  const shownSelected = shown.filter((d) => sel.has(d.id));
  const allShownSelected = pickable.length > 0 && pickable.every((d) => sel.has(d.id));
  const osCount = (v: OsFilter) => (v === "all" ? devices.length : devices.filter((d) => d.os_family === v).length);
  return (
    <div className="mt-3 rounded-md border border-border">
      <div className="space-y-2 border-b border-border p-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-40 flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape" && q) {
                  e.stopPropagation();
                  setQ("");
                }
              }}
              placeholder="Filter by name, employee or group"
              aria-label="Filter devices"
              className="h-8 pl-8 pr-8 text-sm"
            />
            {q && (
              <button
                type="button"
                onClick={() => setQ("")}
                aria-label="Clear filter"
                title="Clear filter (Esc)"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <Segmented
            value={os}
            onChange={setOs}
            options={OS_FILTERS.filter((o) => o.value === "all" || osCount(o.value) > 0).map((o) => ({
              value: o.value,
              label: `${o.label} ${osCount(o.value)}`,
            }))}
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="mr-auto text-xs tabular-nums text-muted-foreground" aria-live="polite">
            <span className="font-medium text-foreground">{selected.length} selected</span>
            {filtering && ` · ${shownSelected.length} of them shown`}
          </span>
          <Button
            variant="ghost"
            size="sm"
            disabled={!pickable.length || allShownSelected}
            onClick={() => onChange([...new Set([...selected, ...pickable.map((d) => d.id)])])}
          >
            {filtering ? `Select shown (${pickable.length})` : `Select all (${pickable.length})`}
          </Button>
          {filtering && (
            <Button
              variant="ghost"
              size="sm"
              disabled={!shownSelected.length}
              onClick={() => onChange(selected.filter((id) => !shown.some((d) => d.id === id)))}
            >
              Clear shown ({shownSelected.length})
            </Button>
          )}
          <Button variant="ghost" size="sm" disabled={!selected.length} onClick={() => onChange([])}>
            Clear all ({selected.length})
          </Button>
        </div>
      </div>
      <div className="max-h-56 space-y-0.5 overflow-y-auto p-2">
        {shown.map((d) => {
          const wrongOs = !canPick(d);
          const checked = sel.has(d.id);
          return (
            <label
              key={d.id}
              className={cn("flex items-center gap-2 rounded px-1 py-1 text-sm", wrongOs && !checked ? "cursor-not-allowed" : "hover:bg-muted")}
              title={wrongOs ? `Can't run ${script?.shell} on ${osLabel(d.os_family)}` : undefined}
            >
              <Checkbox
                checked={checked}
                // Wrong-OS devices can't be added; one already ticked (script changed later) can still be removed.
                disabled={wrongOs && !checked}
                onChange={(e) => onChange(e.target.checked ? [...selected, d.id] : selected.filter((x) => x !== d.id))}
              />
              <OsIcon os={d.os_family} className={cn(wrongOs && "opacity-50")} />
              <span className={cn("min-w-0 flex-1 truncate", wrongOs && "text-muted-foreground")}>{d.name}</span>
              {wrongOs && <span className="shrink-0 text-xs text-muted-foreground">can&apos;t run {script?.shell}</span>}
            </label>
          );
        })}
        {loading && <p className="px-1 text-sm text-muted-foreground">Loading devices…</p>}
        {!loading && devices.length === 0 && <p className="px-1 text-sm text-muted-foreground">No devices enrolled.</p>}
        {!loading && devices.length > 0 && shown.length === 0 && (
          <p className="px-1 text-sm text-muted-foreground">No devices match these filters.</p>
        )}
      </div>
    </div>
  );
}
