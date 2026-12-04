/**
 * Typed client for the UEM REST API (docs/API.md, v1).
 *
 * - All URLs are relative (/api/...) so the same build works behind Caddy and
 *   behind the Next.js dev/standalone rewrites.
 * - Mutating requests carry X-CSRF-Token copied from the readable uem_csrf cookie.
 * - Errors come back as {"error": "..."}; they are thrown as ApiError.
 * - A 401 redirects the browser to /login (except for the auth endpoints themselves).
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export const PERMISSIONS = [
  "devices.read",
  "devices.write",
  "commands.run",
  "scripts.write",
  "compliance.write",
  "tasks.write",
  "enrollment.write",
  "users.write",
  "webhooks.write",
  "alerts.write",
  "audit.read",
  "settings.write",
  "kb.read",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export type Role = "owner" | "admin" | "helpdesk" | "auditor";
export const ROLES: Role[] = ["owner", "admin", "helpdesk", "auditor"];

export type User = {
  id: string;
  email: string;
  name: string;
  role: Role;
  created_at: string;
  last_login_at: string | null;
  mfa_enabled: boolean;
};

export type Org = { id: string; name: string; server_url: string; usage_tracking: boolean; idle_threshold_sec: number; created_at: string };

export type Me = { user: User; org: Org; permissions: string[] };

/** A correct password either signs in, or asks for a two-step code first. */
export type LoginResult = Me | { mfa_required: true };
export const needsCode = (r: LoginResult): r is { mfa_required: true } => "mfa_required" in r;

export type MfaStatus = { enabled: boolean; enabled_at: string | null; recovery_codes_left: number; trusted_browsers: number };
export type MfaSetup = { secret: string; uri: string };
export type RecoveryCodes = { recovery_codes: string[] };

export type DeviceStatus = "online" | "offline";
export type ComplianceState = "compliant" | "non_compliant" | "unknown";
export type OsFamily = "windows" | "macos" | "linux" | (string & {});

export type Device = {
  id: string;
  name: string;
  hostname: string;
  os_family: OsFamily;
  os_name: string;
  os_version: string;
  os_build: string;
  arch: string;
  serial: string;
  model: string;
  manufacturer: string;
  agent_version: string;
  ip_address: string;
  mac_address: string;
  logged_in_user: string;
  /** Once set, the device's name is generated as "<group> | <employee>". */
  employee_name: string;
  /** The address the agent last connected from, as the server saw it. */
  remote_ip: string;
  status: DeviceStatus;
  last_seen_at: string | null;
  enrolled_at: string;
  compliance_state: ComplianceState;
  group_id: string | null;
  group_name: string | null;
  tags: string[];
  cpu_pct: number | null;
  mem_pct: number | null;
  disk_pct: number | null;
  battery_pct: number | null;
};

export type Disk = {
  mount: string;
  fstype: string;
  total_bytes: number;
  used_bytes: number;
  free_bytes: number;
};

export type Firmware = {
  vendor?: string;
  version?: string;
  release_date?: string;
  secure_boot?: boolean;
  security_chip?: string;
  tpm_enabled?: boolean;
};
export type GPU = { name: string; driver_version?: string; cores?: number };
export type MemoryLayout = {
  type?: string;
  speed_mts?: number;
  slots_total?: number;
  slots_used?: number;
  soldered?: boolean;
  modules?: { slot?: string; capacity_bytes: number; type?: string; speed_mts?: number }[];
};
export type PhysicalDrive = { model: string; media?: string; bus?: string; size_bytes?: number; health?: string };

export type SecuritySetting = { name: string; enabled: boolean | null; detail?: string };
export type AVStatus = {
  name: string;
  realtime?: boolean;
  up_to_date?: boolean;
  signature_age_days?: number;
  tamper_protected?: boolean;
  version?: string;
};

export type NetKind = "ethernet" | "wifi" | "vpn" | "virtual" | "bluetooth";

export type NetInterface = {
  name: string;
  mac: string;
  addrs: string[];
  up: boolean;
  // From agents 2026.11.18 on.
  kind?: NetKind;
  description?: string;
  speed_mbps?: number;
  dhcp?: boolean;
  gateway?: string;
};

export type WifiLink = { ssid?: string; signal_pct?: number; band?: string; radio?: string; rx_mbps?: number };

export type Inventory = {
  collected_at: string;
  os: {
    family: string;
    name: string;
    version: string;
    build: string;
    kernel: string;
    arch: string;
    uptime_seconds: number;
    boot_time: string;
  };
  hardware: {
    manufacturer: string;
    model: string;
    serial: string;
    cpu_model: string;
    cpu_cores: number;
    cpu_threads: number;
    memory_total_bytes: number;
    memory_used_bytes: number;
    disks: Disk[];
    battery: {
      present: boolean;
      percent: number;
      state: string;
      health_pct: number | null;
      cycle_count?: number;
      design_mwh?: number;
      full_mwh?: number;
    };
    // Hardware inventory v2: only from agents 2026.11.15 on.
    firmware?: Firmware;
    gpus?: GPU[];
    memory?: MemoryLayout;
    drives?: PhysicalDrive[];
  };
  network: {
    hostname: string;
    primary_ip: string;
    primary_mac: string;
    wifi_ssid: string | null;
    interfaces: NetInterface[];
    // From agents 2026.11.18 on (details is set when they were collected).
    details?: boolean;
    gateway?: string;
    dns?: string[];
    domain?: string;
    domain_joined?: boolean;
    wifi?: WifiLink;
  };
  security: {
    disk_encrypted: boolean | null;
    encryption_method: string | null;
    firewall_enabled: boolean | null;
    screen_lock_enabled: boolean | null;
    pending_updates: number | null;
    antivirus: string | null;
    // From agents 2026.11.20 on (details is set when they were collected).
    details?: boolean;
    encryption_volume?: string;
    firewall_profiles?: SecuritySetting[];
    av?: AVStatus;
    os_integrity?: SecuritySetting[];
    user?: string;
    user_admin?: boolean;
    screen_lock_minutes?: number;
  };
  users: { logged_in: string[] };
};

// rule_tags: each tag a compliance rule added → the rules responsible.
export type DeviceDetail = Device & { inventory: Inventory | null; rule_tags?: Record<string, string[]> | null };

export type SoftwareItem = {
  name: string;
  version: string;
  publisher: string;
  source: string;
  install_date: string | null;
  last_used: string | null;
  category: "system" | "third_party";
  flag?: "gambling" | "game";
  /** Marked as infrastructure in App usage. */
  infrastructure?: boolean;
};

export type UsagePeriod = 1 | 7 | 30 | 90 | 365;

export type UsageGroup = "app" | "app_user";

export type FleetUsageRow = {
  device_id: string;
  device_name: string;
  /** Account signed in on the device (shown on unused rows, which have no user). */
  device_user: string;
  app: string;
  /** Empty for an installed app with no active use in the period. */
  user: string;
  installed: boolean;
  /** Last active use (keyboard or mouse); for unused rows, ever (null if never). On Linux, last seen open. */
  last_used: string | null;
  days_used: number;
  minutes: number;
  active_seconds: number;
  third_party: boolean;
};

export type FleetAppRow = {
  app: string;
  users: number;
  /** People and devices with active use in the period (any open time on Linux). */
  devices: number;
  /** Devices it is installed on now. */
  installed_on: number;
  /** Last active use (keyboard or mouse); for unused apps, ever (null if never). */
  last_used: string | null;
  minutes: number;
  active_seconds: number;
  third_party: boolean;
};

/** device_id narrows everything to one device (the device page's Usage tab). */
/** yesterday: that day only (days is then 1). */
/** third_party: third-party apps only (the unused list always is). */
export type FleetUsageFilters = {
  app?: string;
  days?: UsagePeriod;
  yesterday?: boolean;
  unused?: boolean;
  third_party?: boolean;
  group_id?: string;
  device_id?: string;
};
type SummaryFilters = Pick<FleetUsageFilters, "app" | "days" | "yesterday" | "group_id" | "device_id">;

/** third_party is set on idle_apps only: false for OS built-ins (Terminal, System Settings). */
export type UsageAppStat = { app: string; active_seconds: number; minutes: number; users: number; devices: number; third_party?: boolean };
/**
 * The App usage dashboard. Use is split per (device, app, user): foreground if
 * someone was active in it at least once in the period, background-only
 * otherwise. Open time and the app/user lists count foreground use only.
 */
export type UsageSummary = {
  totals: {
    active_seconds: number;
    open_minutes: number;
    apps_used: number;
    active_users: number;
    devices: number;
    background_minutes: number;
    background_apps: number;
    /** Rows in `background` that are third-party software rather than system processes. */
    background_third_party: number;
    unused_apps: number;
    /** Third-party helper components (updaters, crash reporters, runtimes) left out of unused_apps. */
    unused_components: number;
    /** While searching: installs of the matched apps on devices with no active use in the period (0 otherwise). */
    unused_installs: number;
  };
  /** Days with any report, oldest first (device-local YYYY-MM-DD). Missing days had no data. */
  /** users: accounts with any active time that day (people who worked). */
  daily: { day: string; active_seconds: number; minutes: number; devices: number; apps: number; users: number }[];
  top_apps: UsageAppStat[];
  /** The most idle apps (up to 40, so system ones can be hidden and ten still shown). */
  idle_apps: UsageAppStat[];
  /**
   * employee: the employee name of the device the account was most active on ("" if none), shown in place of the account.
   * groups: the group names of the devices used (sorted; empty when none are in a group).
   */
  top_users: {
    user: string;
    employee: string;
    active_seconds: number;
    open_minutes: number;
    apps: number;
    devices: number;
    device_names: string[];
    groups: string[];
  }[];
  /** Every background entry (one app on one device for one account), up to 500. */
  background: { app: string; device_id: string; device_name: string; user: string; minutes: number; third_party: boolean }[];
  /** Apps marked as infrastructure: open by design, left out of open totals and idle ranking. */
  infrastructure: UsageAppStat[];
  /**
   * Today only: the last working day before it (30+ minutes of combined use, so
   * weekends and holidays are skipped), in full, as a reference for a normal day.
   * apps is keyed by lowercased app name, users by account.
   */
  compare?: {
    day: string;
    active_seconds: number;
    active_users: number;
    apps_used: number;
    apps: Record<string, number>;
    users: Record<string, number>;
  };
};

export type TelemetryPoint = {
  ts: string;
  cpu_pct: number | null;
  mem_pct: number | null;
  disk_pct: number | null;
  battery_pct: number | null;
};

export type CommandType =
  | "run_script"
  | "reboot"
  | "shutdown"
  | "lock"
  | "display_message"
  | "refresh_inventory"
  | "uninstall_agent"
  | "update_agent";

export const COMMAND_TYPES: CommandType[] = [
  "run_script",
  "reboot",
  "shutdown",
  "lock",
  "display_message",
  "refresh_inventory",
  "uninstall_agent",
  "update_agent",
];

/** The agent version the server offers (null when no builds are published). */
export type AgentLatest = { version: string | null; self_update_since: string };

function versionBase(v: string): number[] {
  return v.replace(/^v/, "").split("-")[0]!.split(".").map((n) => Number.parseInt(n, 10) || 0);
}

/** Whether an agent at `current` is behind `latest`; mirrors the server's agentdist.Outdated. */
export function agentOutdated(current: string | null | undefined, latest: string | null | undefined): boolean {
  if (!latest || current === latest) return false;
  if (!current) return true;
  const a = versionBase(current);
  const b = versionBase(latest);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (x !== y) return x < y;
  }
  return current.endsWith("-dirty") && !latest.endsWith("-dirty");
}

export type Shell = "bash" | "sh" | "zsh" | "powershell" | "cmd";
export const SHELLS: Shell[] = ["bash", "sh", "zsh", "powershell", "cmd"];
/** Shells the agent can run on each OS (internal/agent/exec): no bash/sh/zsh on Windows, no cmd elsewhere.
 *  Same table as core.ShellRunsOn on the server, which skips other devices when a task runs. */
export const OS_SHELLS: Record<string, Shell[]> = {
  windows: ["powershell", "cmd"],
  macos: ["zsh", "bash", "sh"],
  linux: ["bash", "sh", "zsh"],
};
/** Whether a script in this shell can run on this OS. Unknown OS families get the benefit of the doubt. */
export function shellRunsOn(shell: string, os: string): boolean {
  const list = OS_SHELLS[os];
  return !list || list.includes(shell as Shell);
}

export type RunScriptPayload =
  | { script_id: string }
  | { shell: Shell; script: string; timeout_seconds?: number };
export type PowerPayload = { delay_seconds?: number };
export type MessagePayload = { title: string; message: string };

export type CommandStatus =
  | "queued"
  | "sent"
  | "running"
  | "succeeded"
  | "failed"
  | "timeout"
  | "cancelled";

export const TERMINAL_COMMAND_STATUSES: CommandStatus[] = ["succeeded", "failed", "timeout", "cancelled"];

export type Command = {
  id: string;
  device_id: string;
  device_name: string;
  type: CommandType;
  payload: Record<string, unknown>;
  status: CommandStatus;
  exit_code: number | null;
  stdout: string;
  stderr: string;
  error: string | null;
  issued_by_email: string | null;
  source: "user" | "scheduler" | "compliance";
  created_at: string;
  sent_at: string | null;
  completed_at: string | null;
};

export type CommandRequest = { type: CommandType; payload: Record<string, unknown> };

export type Group = {
  id: string;
  name: string;
  description: string;
  blocked_apps: string[];
  device_count: number;
  created_at: string;
};
export type GroupInput = { name: string; description: string; blocked_apps: string[] };

export type EnrollmentToken = {
  id: string;
  token: string;
  description: string;
  group_id: string | null;
  group_name: string | null;
  expires_at: string | null;
  max_uses: number | null;
  uses: number;
  revoked: boolean;
  created_at: string;
  /** Creator's email; null if that user was deleted. */
  created_by: string | null;
  /** When a device last enrolled with this token. */
  last_used_at: string | null;
};
export type EnrollmentTokenInput = {
  description: string;
  group_id?: string;
  expires_in_hours?: number;
  max_uses?: number;
};
export type InstallCommands = { linux: string; macos: string; windows: string };

export type Script = {
  id: string;
  name: string;
  description: string;
  shell: Shell;
  body: string;
  timeout_seconds: number;
  created_at: string;
  updated_at: string;
  /** Scheduled tasks and compliance rules whose action runs this script. */
  used_by: ScriptUse[];
};
export type ScriptUse = { kind: "task" | "rule"; id: string; name: string };
export type ScriptInput = Pick<Script, "name" | "description" | "shell" | "body" | "timeout_seconds">;

export type ConditionOp =
  | "eq"
  | "neq"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "version_gte"
  | "version_lt"
  | "contains"
  | "not_contains"
  | "is_true"
  | "is_false"
  | "none_found"
  | "any_found";

export type Condition = { field: string; op: ConditionOp; value: unknown };
export type Severity = "low" | "medium" | "high" | "critical";
export const SEVERITIES: Severity[] = ["low", "medium", "high", "critical"];

export type RuleActions = {
  alert: boolean;
  webhook: boolean;
  tag: string | null;
  command: CommandRequest | null;
};

export type Rule = {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  severity: Severity;
  os_families: string[];
  group_id: string | null;
  match: "all" | "any";
  conditions: Condition[];
  actions: RuleActions;
  created_at: string;
  updated_at: string;
  violating_devices: number;
};
export type RuleInput = Omit<Rule, "id" | "created_at" | "updated_at" | "violating_devices">;

export type ComplianceResult = {
  rule_id: string;
  rule_name: string;
  severity: Severity;
  passed: boolean;
  details: string;
  evaluated_at: string;
};

export type FieldType = "bool" | "number" | "string" | "version" | "list";
export type ComplianceField = { field: string; label: string; type: FieldType; ops: string[]; unit?: string };

/** A device failing a compliance rule, and why. */
export type RuleViolation = {
  device_id: string;
  device_name: string;
  /** The account signed in on the device, if known. */
  user: string;
  os_family: string;
  details: string;
  evaluated_at: string;
};

export type TaskActionType = CommandType | "compliance_check";
export type TaskTarget = { group_id: string | null; device_ids: string[]; all: boolean };
export type Task = {
  id: string;
  name: string;
  enabled: boolean;
  cron: string;
  /** IANA zone the cron runs in, e.g. "Asia/Manila". */
  timezone: string;
  target: TaskTarget;
  action: { type: TaskActionType; payload: Record<string, unknown> };
  last_run_at: string | null;
  /** What the last run did; null if it never ran. */
  last_run: TaskLastRun | null;
  next_run_at: string | null;
  created_at: string;
};
export type TaskLastRun = { devices: number; skipped: number; succeeded: number; failed: number; pending: number };
export type TaskRunResult = { devices: number; skipped: number };
export type TaskInput = Pick<Task, "name" | "enabled" | "cron" | "timezone" | "target" | "action">;

export type Alert = {
  id: string;
  device_id: string | null;
  device_name: string | null;
  rule_id: string | null;
  severity: Severity;
  title: string;
  message: string;
  status: "open" | "resolved";
  created_at: string;
  resolved_at: string | null;
};

export type Dashboard = {
  devices_total: number;
  online: number;
  offline: number;
  compliant: number;
  non_compliant: number;
  unknown: number;
  open_alerts: number;
  by_os: { os_family: string; count: number; online: number }[];
  /** Enabled compliance rules that devices currently fail, most severe first (at most 6). */
  failing_rules: { rule_id: string; name: string; severity: Severity; devices: number }[];
  /** Open alerts, most severe first. */
  recent_alerts: Alert[];
  recent_commands: Command[];
  /** Devices needing attention: disk/cpu/memory in percent, offline in seconds. */
  health: { device_id: string; name: string; kind: "disk" | "cpu" | "memory" | "offline"; value: number; last_seen_at: string | null }[];
  /** Devices with each setting on; reported = devices that sent an inventory. */
  posture: { reported: number; encrypted: number; firewall: number; antivirus: number; updates_pending: number };
  agent_versions: { version: string; count: number }[];
  latest_agent: string;
  /** Daily history (server local date), oldest first, up to 30 days. */
  trend: FleetSnapshot[];
};

export type FleetSnapshot = {
  day: string;
  devices: number;
  online: number;
  offline: number;
  compliant: number;
  non_compliant: number;
  open_alerts: number;
  reported: number;
  encrypted: number;
  firewall: number;
  antivirus: number;
  updates_pending: number;
  agent_current: number;
  health_issues: number;
};

export type AuditEntry = {
  id: number;
  ts: string;
  actor_type: "user" | "system" | "device";
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  details: Record<string, unknown>;
  ip: string | null;
  hash: string;
};
export type AuditPage = { items: AuditEntry[]; next_before_id: number | null };
export type AuditVerify = { valid: boolean; checked: number; broken_at_id: number | null };
export type AuditFilters = { action?: string; actor?: string; target_id?: string; limit?: number; before_id?: number };

export type UserInput = { email: string; name: string; role: Role; password: string };
export type UserPatch = { name?: string; role?: Role; password?: string };

export const WEBHOOK_EVENTS = [
  "alert.created",
  "compliance.violation",
  "device.enrolled",
  "device.offline",
  "command.completed",
  "audit.*",
] as const;

export type WebhookFormat = "generic" | "teams";
export type Webhook = {
  id: string;
  name: string;
  url: string;
  format: WebhookFormat;
  secret: string;
  events: string[];
  enabled: boolean;
  created_at: string;
  last_status: number | null;
  last_delivery_at: string | null;
};
export type WebhookInput = { name: string; url: string; format: WebhookFormat; secret?: string; events: string[]; enabled: boolean };

export type DeviceFilters = {
  q?: string;
  status?: string;
  os?: string;
  compliance?: string;
  group_id?: string;
  /** Devices missing a security setting, as linked from the Dashboard. */
  posture?: string;
  /** Devices enrolled with this enrollment token, as linked from Enrollment. */
  token?: string;
};

export type Items<T> = { items: T[] };
export type Ok = { ok: boolean };

export type LiveEvent =
  | { type: "device.updated"; data: Device }
  | { type: "command.updated"; data: Command }
  | { type: "alert.created"; data: Alert };

// ---------------------------------------------------------------------------
// Fetch wrapper
// ---------------------------------------------------------------------------

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${name}=`;
  for (const part of document.cookie.split(";")) {
    const c = part.trim();
    if (c.startsWith(prefix)) return decodeURIComponent(c.slice(prefix.length));
  }
  return null;
}

const NO_REDIRECT_PATHS = ["/api/auth/login", "/api/auth/login/mfa", "/api/auth/signup", "/api/auth/logout"];
const PUBLIC_PAGES = ["/login", "/signup"];

let redirecting = false;
function redirectToLogin() {
  if (typeof window === "undefined" || redirecting) return;
  if (PUBLIC_PAGES.some((p) => window.location.pathname.startsWith(p))) return;
  redirecting = true;
  const next = window.location.pathname + window.location.search;
  window.location.assign(`/login?next=${encodeURIComponent(next)}`);
}

type Query = Record<string, string | number | boolean | null | undefined>;

export function withQuery(path: string, query?: Query): string {
  if (!query) return path;
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === "") continue;
    sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `${path}?${s}` : path;
}

export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET" && method !== "HEAD") {
    const csrf = getCookie("uem_csrf");
    if (csrf) headers["X-CSRF-Token"] = csrf;
  }

  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers,
      credentials: "same-origin",
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "Unable to reach the server. Check your connection.");
  }

  const text = await res.text();
  let data: unknown = undefined;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = undefined;
    }
  }

  const errMsg =
    data && typeof data === "object" && "error" in data && typeof (data as { error: unknown }).error === "string"
      ? (data as { error: string }).error
      : null;

  if (!res.ok || errMsg) {
    if (res.status === 401 && !NO_REDIRECT_PATHS.includes(path)) redirectToLogin();
    throw new ApiError(res.status, errMsg || defaultMessage(res.status));
  }
  return data as T;
}

function defaultMessage(status: number): string {
  if (status === 401) return "You are not signed in.";
  if (status === 403) return "You don't have permission to do that.";
  if (status === 404) return "Not found.";
  if (status >= 500) return `Server error (${status}).`;
  return `Request failed (${status}).`;
}

const get = <T>(path: string, query?: Query) => request<T>("GET", withQuery(path, query));
const post = <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {});
const patch = <T>(path: string, body: unknown) => request<T>("PATCH", path, body);
const del = <T>(path: string) => request<T>("DELETE", path);
const put = <T>(path: string, body: unknown) => request<T>("PUT", path, body);

const enc = encodeURIComponent;

// ---------------------------------------------------------------------------
// Endpoints
// ---------------------------------------------------------------------------

export const api = {
  auth: {
    signup: (b: { org_name: string; name: string; email: string; password: string }) =>
      post<Me>("/api/auth/signup", b),
    login: (b: { email: string; password: string }) => post<LoginResult>("/api/auth/login", b),
    loginCode: (b: { code: string; remember: boolean }) => post<Me>("/api/auth/login/mfa", b),
    logout: () => post<Ok>("/api/auth/logout"),
    me: () => get<Me>("/api/auth/me"),
    mfa: {
      status: () => get<MfaStatus>("/api/auth/mfa"),
      setup: () => post<MfaSetup>("/api/auth/mfa/setup"),
      enable: (code: string) => post<RecoveryCodes>("/api/auth/mfa/enable", { code }),
      disable: (password: string) => post<Ok>("/api/auth/mfa/disable", { password }),
      newRecoveryCodes: (password: string) => post<RecoveryCodes>("/api/auth/mfa/recovery-codes", { password }),
      forgetBrowsers: () => del<Ok>("/api/auth/mfa/trusted-browsers"),
    },
  },
  dashboard: (groupId = "") => get<Dashboard>("/api/dashboard", { group_id: groupId }),
  devices: {
    list: (f: DeviceFilters = {}) => get<Items<Device>>("/api/devices", f),
    get: (id: string) => get<DeviceDetail>(`/api/devices/${enc(id)}`),
    update: (id: string, b: { name?: string; employee_name?: string; group_id?: string | null; tags?: string[] }) =>
      patch<Device>(`/api/devices/${enc(id)}`, b),
    retire: (id: string) => del<Ok>(`/api/devices/${enc(id)}`),
    exportUrl: (f: DeviceFilters = {}) => withQuery("/api/devices/export.csv", f),
    software: (id: string) => get<Items<SoftwareItem>>(`/api/devices/${enc(id)}/software`),
    softwareExportUrl: (id: string, f: { q?: string; category?: string } = {}) =>
      withQuery(`/api/devices/${enc(id)}/software.csv`, f),
    telemetry: (id: string, hours: number) =>
      get<Items<TelemetryPoint> & { interval_sec: number }>(`/api/devices/${enc(id)}/telemetry`, { hours }),
    compliance: (id: string) => get<Items<ComplianceResult>>(`/api/devices/${enc(id)}/compliance`),
    commands: (id: string) => get<Items<Command>>(`/api/devices/${enc(id)}/commands`),
    sendCommand: (id: string, b: CommandRequest) => post<Command>(`/api/devices/${enc(id)}/commands`, b),
  },
  commands: {
    bulk: (b: { device_ids: string[] } & CommandRequest) => post<Items<Command>>("/api/commands/bulk", b),
    get: (id: string) => get<Command>(`/api/commands/${enc(id)}`),
  },
  groups: {
    list: () => get<Items<Group>>("/api/groups"),
    create: (b: GroupInput) => post<Group>("/api/groups", b),
    update: (id: string, b: Partial<GroupInput>) => patch<Group>(`/api/groups/${enc(id)}`, b),
    remove: (id: string) => del<Ok>(`/api/groups/${enc(id)}`),
  },
  enrollment: {
    list: () => get<Items<EnrollmentToken>>("/api/enrollment-tokens"),
    create: (b: EnrollmentTokenInput) => post<EnrollmentToken>("/api/enrollment-tokens", b),
    revoke: (id: string) => del<Ok>(`/api/enrollment-tokens/${enc(id)}`),
    install: (id: string) => get<InstallCommands>(`/api/enrollment-tokens/${enc(id)}/install`),
  },
  scripts: {
    list: () => get<Items<Script>>("/api/scripts"),
    get: (id: string) => get<Script>(`/api/scripts/${enc(id)}`),
    create: (b: ScriptInput) => post<Script>("/api/scripts", b),
    update: (id: string, b: Partial<ScriptInput>) => patch<Script>(`/api/scripts/${enc(id)}`, b),
    remove: (id: string) => del<Ok>(`/api/scripts/${enc(id)}`),
  },
  compliance: {
    fields: () => get<Items<ComplianceField>>("/api/compliance/fields"),
    rules: () => get<Items<Rule>>("/api/compliance/rules"),
    rule: (id: string) => get<Rule>(`/api/compliance/rules/${enc(id)}`),
    violations: (id: string) => get<Items<RuleViolation>>(`/api/compliance/rules/${enc(id)}/violations`),
    create: (b: RuleInput) => post<Rule>("/api/compliance/rules", b),
    update: (id: string, b: Partial<RuleInput>) => patch<Rule>(`/api/compliance/rules/${enc(id)}`, b),
    remove: (id: string) => del<Ok>(`/api/compliance/rules/${enc(id)}`),
    evaluate: () => post<{ evaluated: number }>("/api/compliance/evaluate"),
  },
  tasks: {
    list: () => get<Items<Task>>("/api/tasks"),
    create: (b: TaskInput) => post<Task>("/api/tasks", b),
    update: (id: string, b: Partial<TaskInput>) => patch<Task>(`/api/tasks/${enc(id)}`, b),
    remove: (id: string) => del<Ok>(`/api/tasks/${enc(id)}`),
    run: (id: string) => post<TaskRunResult>(`/api/tasks/${enc(id)}/run`),
    preview: (cron: string, timezone: string, action: string) =>
      post<{ next: string[]; min_gap_seconds: number }>("/api/tasks/preview", { cron, timezone, action }),
    lastRun: (id: string) => get<Items<Command>>(`/api/tasks/${enc(id)}/last-run`),
  },
  alerts: {
    list: (status?: "open" | "resolved") => get<Items<Alert>>("/api/alerts", { status }),
    resolve: (id: string) => post<unknown>(`/api/alerts/${enc(id)}/resolve`),
  },
  audit: {
    list: (f: AuditFilters = {}) => get<AuditPage>("/api/audit", f),
    verify: () => get<AuditVerify>("/api/audit/verify"),
    exportUrl: "/api/audit/export.csv",
  },
  users: {
    list: () => get<Items<User>>("/api/users"),
    create: (b: UserInput) => post<User>("/api/users", b),
    update: (id: string, b: UserPatch) => patch<User>(`/api/users/${enc(id)}`, b),
    remove: (id: string) => del<Ok>(`/api/users/${enc(id)}`),
    resetMfa: (id: string) => post<Ok>(`/api/users/${enc(id)}/reset-mfa`),
  },
  webhooks: {
    list: () => get<Items<Webhook>>("/api/webhooks"),
    create: (b: WebhookInput) => post<Webhook>("/api/webhooks", b),
    update: (id: string, b: Partial<WebhookInput>) => patch<Webhook>(`/api/webhooks/${enc(id)}`, b),
    remove: (id: string) => del<Ok>(`/api/webhooks/${enc(id)}`),
    test: (id: string) => post<unknown>(`/api/webhooks/${enc(id)}/test`),
  },
  agents: {
    latest: () => get<AgentLatest>("/api/agents/latest"),
  },
  org: {
    get: () => get<Org>("/api/org"),
    update: (b: { name?: string; server_url?: string; usage_tracking?: boolean; idle_threshold_sec?: number }) =>
      patch<Org>("/api/org", b),
  },
  usage: {
    list: (f: FleetUsageFilters = {}) => get<Items<FleetUsageRow>>("/api/usage", { ...f, group: "app_user" }),
    byApp: (f: FleetUsageFilters = {}) => get<Items<FleetAppRow>>("/api/usage", { ...f, group: "app" }),
    exportUrl: (f: FleetUsageFilters = {}, group: UsageGroup = "app_user") => withQuery("/api/usage/export.csv", { ...f, group }),
    summary: (f: SummaryFilters = {}) => get<UsageSummary>("/api/usage/summary", f),
    /** One row per unused third-party app per device, for license reclamation. */
    reclaimUrl: (f: SummaryFilters = {}) => withQuery("/api/usage/reclaim.csv", f),
    infrastructure: () => get<Items<{ app: string; created_at: string }>>("/api/usage/infrastructure"),
    markInfrastructure: (app: string) => put<void>("/api/usage/infrastructure", { app }),
    unmarkInfrastructure: (app: string) => del<void>(withQuery("/api/usage/infrastructure", { app })),
  },
  kb: {
    list: () => get<{ sections: string[]; articles: KBArticle[] }>("/api/kb"),
  },
};

export type KBArticle = {
  slug: string;
  /** Path in the repo, e.g. "docs/kb/backups.md". */
  file: string;
  title: string;
  section: string;
  order: number;
  summary: string;
  /** YYYY-MM-DD the article was last checked against the system. */
  reviewed: string;
  body: string;
};

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return "Something went wrong.";
}

/** Query keys, centralised so the live hook can patch/invalidate them. */
export const qk = {
  me: ["me"] as const,
  mfa: ["mfa"] as const,
  dashboard: ["dashboard"] as const,
  devices: (f?: DeviceFilters) => (f ? (["devices", f] as const) : (["devices"] as const)),
  device: (id: string) => ["device", id] as const,
  deviceSoftware: (id: string) => ["device", id, "software"] as const,
  usage: (f: FleetUsageFilters, group: UsageGroup) => ["usage", group, f] as const,
  usageSummary: (f: SummaryFilters) => ["usage", "summary", f] as const,
  usageInfrastructure: ["usage", "infrastructure"] as const,
  deviceTelemetry: (id: string, hours: number) => ["device", id, "telemetry", hours] as const,
  deviceCompliance: (id: string) => ["device", id, "compliance"] as const,
  deviceCommands: (id: string) => ["device", id, "commands"] as const,
  command: (id: string) => ["command", id] as const,
  groups: ["groups"] as const,
  enrollment: ["enrollment-tokens"] as const,
  scripts: ["scripts"] as const,
  complianceFields: ["compliance", "fields"] as const,
  complianceRules: ["compliance", "rules"] as const,
  ruleViolations: (id: string) => ["compliance", "rules", id, "violations"] as const,
  tasks: ["tasks"] as const,
  taskLastRun: (id: string) => ["tasks", id, "last-run"] as const,
  alerts: (status?: string) => (status ? (["alerts", status] as const) : (["alerts"] as const)),
  audit: (f?: Omit<AuditFilters, "before_id">) => (f ? (["audit", f] as const) : (["audit"] as const)),
  users: ["users"] as const,
  webhooks: ["webhooks"] as const,
  org: ["org"] as const,
  agentLatest: ["agents", "latest"] as const,
  kb: ["kb"] as const,
};
