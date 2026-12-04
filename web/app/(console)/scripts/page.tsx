"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, FileCode2, Pencil, Plus, Search, ShieldCheck, Trash2, X } from "lucide-react";
import { api, qk, SHELLS, type Script, type ScriptUse, type Shell } from "@/lib/api";
import { useCan } from "@/lib/session";
import { relativeTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { TableSkeleton } from "@/components/ui/skeleton";
import { CodeEditor } from "@/components/ui/textarea";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { EmptyState, ErrorState, PageHeader } from "@/components/common";
import { toast } from "@/components/toast";

/** A starting point shown in an empty script box, per shell. */
const PLACEHOLDERS: Record<Shell, string> = {
  powershell: "# PowerShell, runs as SYSTEM\nGet-Volume | Select-Object DriveLetter, SizeRemaining, Size",
  cmd: "REM cmd.exe, runs as SYSTEM\nipconfig /all",
  zsh: "#!/bin/zsh\n# Runs as root\ndf -h /",
  bash: "#!/usr/bin/env bash\n# Runs as root\nset -euo pipefail\ndf -h /",
  sh: "#!/bin/sh\n# Runs as root\ndf -h /",
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "1 task · 2 rules" */
function usageLabel(uses: ScriptUse[]): string {
  const tasks = uses.filter((u) => u.kind === "task").length;
  const rules = uses.length - tasks;
  return [tasks && plural(tasks, "task"), rules && plural(rules, "rule")].filter(Boolean).join(" · ");
}

/** The tasks and rules that run a script, each linking to its page. */
function UsageList({ uses }: { uses: ScriptUse[] }) {
  return (
    <ul className="space-y-1">
      {uses.map((u) => {
        const Icon = u.kind === "task" ? CalendarClock : ShieldCheck;
        return (
          <li key={`${u.kind}-${u.id}`} className="flex items-center gap-2 text-sm">
            <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
            <Link href={u.kind === "task" ? "/tasks" : "/compliance"} className="font-medium text-primary underline-offset-2 hover:underline">
              {u.name}
            </Link>
            <span className="text-xs text-muted-foreground">{u.kind === "task" ? "Scheduled task" : "Compliance rule"}</span>
          </li>
        );
      })}
    </ul>
  );
}

export default function ScriptsPage() {
  const can = useCan();
  const qc = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: qk.scripts, queryFn: api.scripts.list });
  const [editing, setEditing] = useState<Script | "new" | null>(null);
  const [deleting, setDeleting] = useState<Script | null>(null);
  const [q, setQ] = useState("");
  const [shellFilter, setShellFilter] = useState<string>("all");
  const all = useMemo(() => data?.items ?? [], [data]);
  const shellsInUse = useMemo(() => SHELLS.filter((sh) => all.some((x) => x.shell === sh)), [all]);
  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return all.filter(
      (x) =>
        (shellFilter === "all" || x.shell === shellFilter) &&
        words.every((w) => `${x.name} ${x.description}`.toLowerCase().includes(w)),
    );
  }, [all, q, shellFilter]);
  const filtering = q.trim() !== "" || shellFilter !== "all";
  const remove = useMutation({
    mutationFn: (id: string) => api.scripts.remove(id),
    onSuccess: () => {
      toast.success("Script deleted");
      setDeleting(null);
      void qc.invalidateQueries({ queryKey: qk.scripts });
    },
    onError: (e) => toast.error("Couldn't delete script", e),
  });

  return (
    <>
      <PageHeader
        title="Script library"
        description="Reusable PowerShell, bash and shell scripts to run on devices, on demand or on a schedule."
        actions={
          can("scripts.write") && (
            <Button onClick={() => setEditing("new")}>
              <Plus /> New script
            </Button>
          )
        }
      />
      {all.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[14rem] max-w-md flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape" && q) {
                  e.preventDefault();
                  setQ("");
                }
              }}
              placeholder="Search scripts"
              className="pl-8 pr-8"
              aria-label="Search scripts"
            />
            {q && (
              <button
                type="button"
                onClick={() => setQ("")}
                aria-label="Clear search"
                title="Clear search (Esc)"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <Select
            aria-label="Filter by shell"
            className="w-40"
            value={shellFilter}
            onValueChange={setShellFilter}
            options={[{ value: "all", label: "All shells" }, ...shellsInUse.map((sh) => ({ value: sh, label: sh }))]}
          />
          {filtering && (
            <p className="text-sm text-muted-foreground">
              {shown.length} of {plural(all.length, "script")}
            </p>
          )}
        </div>
      )}
      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <Card className="overflow-hidden">
          {isLoading ? (
            <TableSkeleton rows={4} cols={4} />
          ) : !data?.items.length ? (
            <EmptyState icon={FileCode2} title="No scripts yet" description="Save scripts here to run them on one device, many devices, or on a schedule." />
          ) : shown.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No scripts match"
              description="Try another word or shell."
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setQ("");
                    setShellFilter("all");
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Name</TH>
                  <TH>Shell</TH>
                  <TH className="hidden sm:table-cell">Used by</TH>
                  <TH className="hidden md:table-cell">Timeout</TH>
                  <TH className="hidden md:table-cell">Updated</TH>
                  <TH className="w-24">
                    <span className="sr-only">Actions</span>
                  </TH>
                </TR>
              </THead>
              <TBody>
                {shown.map((s) => (
                  <TR key={s.id}>
                    <TD>
                      <p className="font-medium">{s.name}</p>
                      {s.description && <p className="text-xs text-muted-foreground">{s.description}</p>}
                    </TD>
                    <TD>
                      <Badge variant="outline" className="font-mono">
                        {s.shell}
                      </Badge>
                    </TD>
                    <TD className="hidden sm:table-cell">
                      {s.used_by.length > 0 ? (
                        <Badge variant="primary" title={s.used_by.map((u) => `${u.kind === "task" ? "Task" : "Rule"}: ${u.name}`).join("\n")}>
                          {usageLabel(s.used_by)}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground" title="No scheduled task or compliance rule runs this script">
                          —
                        </span>
                      )}
                    </TD>
                    <TD className="hidden tabular text-muted-foreground md:table-cell">{s.timeout_seconds}s</TD>
                    <TD className="hidden text-muted-foreground md:table-cell">{relativeTime(s.updated_at)}</TD>
                    <TD>
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setEditing(s)}
                          aria-label={`Open ${s.name}`}
                          title={can("scripts.write") ? "Edit script" : "View script"}
                        >
                          <Pencil />
                        </Button>
                        {can("scripts.write") && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setDeleting(s)}
                            aria-label={`Delete ${s.name}`}
                            title="Delete script"
                            className="hover:text-destructive"
                          >
                            <Trash2 />
                          </Button>
                        )}
                      </div>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </Card>
      )}
      {editing && <ScriptDialog script={editing === "new" ? null : editing} readOnly={!can("scripts.write")} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name}?`}
        description={
          deleting?.used_by.length
            ? `It's used by ${usageLabel(deleting.used_by)}. They will fail until they're changed to another script. Past command history is kept.`
            : "No scheduled task or compliance rule uses it. Past command history is kept."
        }
        confirmLabel="Delete script"
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      >
        {deleting && deleting.used_by.length > 0 && <UsageList uses={deleting.used_by} />}
      </ConfirmDialog>
    </>
  );
}

function ScriptDialog({ script, readOnly, onClose }: { script: Script | null; readOnly: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState(script?.name ?? "");
  const [description, setDescription] = useState(script?.description ?? "");
  const [shell, setShell] = useState<Shell>(script?.shell ?? "bash");
  const [body, setBody] = useState(script?.body ?? "");
  const [timeout, setTimeoutSecs] = useState(script?.timeout_seconds ?? 300);
  const save = useMutation({
    mutationFn: () => {
      const b = { name, description, shell, body, timeout_seconds: timeout };
      return script ? api.scripts.update(script.id, b) : api.scripts.create(b);
    },
    onSuccess: () => {
      toast.success(script ? "Script saved" : "Script created");
      void qc.invalidateQueries({ queryKey: qk.scripts });
      onClose();
    },
    onError: (e) => toast.error("Couldn't save script", e),
  });
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={readOnly ? script?.name : script ? "Edit script" : "New script"}
      size="xl"
      footer={
        readOnly ? (
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        ) : (
          <>
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button loading={save.isPending} disabled={!name.trim() || !body.trim()} onClick={() => save.mutate()}>
              Save
            </Button>
          </>
        )
      }
    >
      <fieldset disabled={readOnly} className="space-y-4">
        {script && script.used_by.length > 0 && (
          <div className="rounded-lg border border-border bg-muted/40 px-4 py-3">
            <p className="mb-2 text-sm">
              <span className="font-medium">Used by {usageLabel(script.used_by)}.</span>{" "}
              <span className="text-muted-foreground">Changes apply the next time they run.</span>
            </p>
            <UsageList uses={script.used_by} />
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_10rem_9rem]">
          <Field label="Name" htmlFor="sname">
            <Input id="sname" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Clear browser caches" />
          </Field>
          <Field label="Shell" htmlFor="sshell">
            <Select id="sshell" value={shell} onValueChange={(v) => setShell(v as Shell)} options={SHELLS.map((s) => ({ value: s, label: s }))} />
          </Field>
          <Field label="Timeout (s)" htmlFor="stimeout">
            <Input id="stimeout" type="number" min={1} max={3600} value={timeout} onChange={(e) => setTimeoutSecs(Number(e.target.value))} />
          </Field>
        </div>
        <Field label="Description" htmlFor="sdesc">
          <Input id="sdesc" value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <Field label="Script" htmlFor="sbody" hint="Runs as root/SYSTEM. A non-zero exit code marks the command as failed.">
          <CodeEditor id="sbody" rows={16} value={body} onChange={(e) => setBody(e.target.value)} placeholder={PLACEHOLDERS[shell]} />
        </Field>
      </fieldset>
    </Dialog>
  );
}
