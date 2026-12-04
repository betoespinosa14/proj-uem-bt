---
title: FAQ: Scheduled tasks
section: FAQ
order: 50
summary: Scheduled tasks, cron expressions, time zones, holidays, targets, skipped devices and what happens to offline devices.
reviewed: 2026-12-04
---

### What is a scheduled task?

An action BEACON runs on a set of devices on a timetable (**Scheduled tasks** page). Creating, editing, enabling, deleting and **Run now** need `tasks.write` (owners and admins). Code: `internal/server/scheduler/scheduler.go`.

### What can a task do?

- **Run a library script**
- **Re-evaluate compliance** (rechecks rules on the server; nothing is sent to devices)
- **Refresh inventory**
- **Reboot**
- **Lock screen**

Shut down, Send message, Update agent and Uninstall agent aren't offered as task actions in the console.

### Which devices does it run on?

All devices, one group, or a hand-picked list. The list is worked out **each time the task runs**, so devices that join a group later are included, and retired devices are left out.

In the hand-picked list, the search box matches the device name, employee and group, and the **All / Windows / macOS / Linux** chips pick the OS. The line above the list says how many are ticked, and while a filter is on, how many of them are shown. **Clear shown** unticks only the devices you can see; **Clear all** unticks every one.

### What if a device can't run the task's script?

It's **skipped**. A script only runs on the systems its shell exists on: PowerShell and cmd on Windows, zsh, bash and sh on macOS and Linux. So a zsh script on **All devices** runs on the Macs and Linux machines and leaves the Windows PCs out, rather than sending them a command that's bound to fail. The New task dialog says how many devices in the target will be skipped, and the result of each run shows the count. In **Specific devices**, a device that can't run the chosen script can't be ticked, and Save stays off if none of the ticked devices can run it. For **All devices** or a group you only get a warning, because a device that can run it may join later. PowerShell on a Mac or Linux machine counts as skipped even if `pwsh` is installed there.

### How do I write the schedule?

A standard 5-field cron expression: `minute hour day-of-month month day-of-week`. The console offers presets:

| Preset | Cron |
|---|---|
| Every hour | `0 * * * *` |
| Daily at 02:00 | `0 2 * * *` |
| Weekdays at 09:00 | `0 9 * * 1-5` |
| Sundays at 03:00 | `0 3 * * 0` |
| Monthly on the 1st at 00:00 | `0 0 1 * *` |

Shortcuts like `@daily` and `@hourly` are accepted too. As you type, the dialog shows the schedule in words (for example "Weekdays at 09:00") and the **next three run times**. If the expression is wrong it says so straight away and Save stays off. ### Are there limits on how often a task runs?

Yes, because every run queues a command for each device, and devices that are off get all of them when they reconnect:

- No task can run more often than **every 5 minutes**. `* * * * *` (every minute) is refused.
- **Reboot** and **Lock screen** tasks can run at most **once an hour**.
- A **Reboot** or **Lock screen** task, or any task that runs more than once an hour, needs a tick to confirm before you can save it, for example "Yes, reboot all 10 devices every day at 02:00 (Asia/Manila)." Editing such a task asks again.

The server applies the same limits, so they also hold for the API.

### What time zone are schedules in?

Each task has its own **time zone**, shown next to the cron box. A new task starts in your browser's zone (for example Asia/Manila), so `0 2 * * *` means 02:00 local time. You can switch it to UTC. The table shows each task's zone, and its next run in that zone. In places with daylight saving time, a task keeps its local time when the clocks change.

Tasks created before 2026.12.1 keep **UTC**, because that's how they always ran. Edit the task to change its zone.

### Does it skip weekends and holidays?

Weekends, yes, if you use a day-of-week range like `1-5` (Monday to Friday). Holidays, no: there's no holiday calendar for tasks. Disable the task for that day, or accept that it runs.

(App usage's "last working day" comparison does skip holidays by itself, but that's a different feature. See [FAQ: App usage](faq-app-usage.md).)

### What happens to devices that are offline when the task runs?

Commands to them are **queued** and run when they reconnect. So a nightly reboot task makes a laptop that was off all night reboot when it's next switched on and connects. Keep that in mind for disruptive actions. **Re-evaluate compliance** runs on the server and covers offline devices too.

### Can I run a task right away?

Yes, **Run now** (the play button). It runs on the current targets and shows how many devices it went to, and how many were skipped. The run is recorded as `task.run` with you as the actor; scheduled runs show the `system` actor.

### Does a task use the latest version of its script?

Yes. Tasks store the script's ID, so edits apply from the next run. If the script is deleted, the task fails until you choose another script.

### Do tasks run if the server was down at the scheduled time?

No. Missed runs aren't made up. The next run happens at the next scheduled time after the server is back.

### Is a disabled task kept?

Yes. Disabled tasks keep their settings and are skipped. The switch in the Enabled column turns them on and off.

### How do I see what a task did?

The **Last run** column shows when it last ran and what happened: how many devices succeeded, failed or are still waiting (offline devices run it when they reconnect), and how many were skipped. Click **Ran … ago** or any of the counts to see each device's result: status, exit code, when it finished, and its output (click a row). The device name opens that device's Commands tab. For **Re-evaluate compliance** it shows how many devices were checked. Each run is in the audit log as `task.run` with the number of devices (and `skipped_wrong_os` when any were skipped). Each command it sent is on the device's Commands tab, showing **Scheduler** where a person's email would be.

### What's a good task to start with?

A nightly **Re-evaluate compliance** on all devices, so time-based rules like "checked in within 24 h" are rechecked even for devices that are off. See [FAQ: Compliance](faq-compliance.md).
