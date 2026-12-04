# Changelog

Notable changes to the UEM project, newest first.

Versions use **calendar versioning**: `YYYY.MM.N`, where N counts releases within the month from 0. For
example, 2026.11.0 is the first release of November 2026. Each release is a git tag (`v2026.11.0`), and agents
report this version in the console. A build made between releases reports e.g. `2026.11.0-3-g60f25a5`: 3
commits after 2026.11.0, at commit `60f25a5`.

## 2026.12.2 (2026-12-04): Scheduled tasks: last-run details, schedule limits, clearer device picker

Server and console; agents stay on 2026.11.51.

### Added
- **See each device's result of a task's last run.** Click "Ran … ago" or a count (succeeded, failed, waiting) in
  the Last run column: a list of devices with status, exit code and output, filtered to that result. New API
  `GET /api/tasks/{id}/last-run`.
- **Limits on how often a task runs:** at most every 5 minutes, and Reboot or Lock screen at most once an hour.
- **A confirmation tick** before saving a Reboot or Lock screen task, or any task that runs more than once an hour.
- **OS chips** (All, Windows, macOS, Linux) in the Specific devices list. The search box now matches names,
  employees and groups only.
- Device pages open on a given tab with `?tab=` (for example `?tab=commands`).

### Changed
- The Specific devices list says how many devices are selected and, while filtering, how many of them are shown.
  **Clear shown** and **Clear all** replace the single Clear button.
- Devices that can't run the chosen script can't be ticked, and Save stays off when none of the ticked devices can
  run it.

## 2026.12.1 (2026-12-04): Scheduled tasks: local time zones, schedule preview, skipped devices, last-run results

Server and console; agents stay on 2026.11.51. Includes database migration 00014.

### Added
- **Each task has a time zone.** New tasks start in the browser's zone (for example Asia/Manila), so "Daily at
  02:00" means 02:00 local time. Tasks created earlier keep UTC, which is how they always ran.
- **Schedule preview** in the task dialog: the schedule in words, the next three run times, an error straight away
  when the cron expression is wrong, and a warning when a task would run more than once an hour.
- **Devices that can't run the script are skipped.** A script task only goes to devices whose OS has its shell
  (PowerShell and cmd on Windows; zsh, bash and sh on macOS and Linux). The dialog says how many devices in the
  target will be skipped, and Run now reports it.
- **Last run results** in the table: succeeded, failed, waiting and skipped devices. Commands now record the task
  that sent them.
- **Filter and count in "Specific devices":** search by name, employee, group or OS, "N of M selected", Select all
  and Clear, an OS icon on each device.

### Changed
- The Schedule, Cron and Time zone boxes line up.
- Run now, Edit and Delete have hover labels; Delete turns red on hover.
- The delete confirmation explains that past commands and audit entries are kept.

## 2026.12.0 (2026-12-04): Scripts: see where a script is used; search and shell filter

Server and console; agents stay on 2026.11.51.

### Added
- **Where each script is used.** A "Used by" column shows how many scheduled tasks and compliance rules run the
  script (hover for their names). Opening a script in use lists them above the editor, and Delete lists them before
  you confirm. Scripts now return `used_by` in the API.
- **Search and shell filter** above the Script library.
- **A starting example in the empty script box** for the chosen shell (PowerShell, cmd, zsh, bash, sh).

### Changed
- **Confirmation dialogs no longer show an empty strip** between their text and buttons (all of them, not only
  Scripts).
- The `script.delete` audit entry records the script's name and how many tasks and rules used it.
- Edit and Delete in the script table have hover labels and a little more space between them.

## 2026.11.55 (2026-11-20): Compliance: see which devices fail a rule, and why

Server and console; agents stay on 2026.11.51.

### Added
- **Click a rule's Violations count to see the failing devices.** A row opens under the rule with each device, the
  account signed in, why it fails (for example `Games: found "Candy Crush Saga"`) and when it was last checked.
  Before, the count opened the Devices list filtered to every non-compliant device, not just this rule's.
  New endpoint `GET /api/compliance/rules/{id}/violations`.

### Changed
- **Unavailable primary buttons are grey.** A faded teal still looked clickable in dark mode (for example Save rule
  with no name).
- **A rule's operating systems start with all three ticked.** All three ticked is saved as "every OS" and the table
  shows "All OS"; with none ticked, Save is disabled.
- The remove (×) button is hidden while a rule has only one condition.
- Edit and Delete in the rules table have hover labels and a little more space between them.

### Fixed
- Releases 2026.11.51 to .54 were dated 2026-11-21 in this file; they were made on 2026-11-20.

## 2026.11.54 (2026-11-20): App search: click through to devices, unused installs, clear button

Server and console; agents stay on 2026.11.51.

### Added
- **Click an app in the Table (By app) to see its devices.** The name opens "By app and user" for that app: every
  device with it, used or not (from the Not used list, the devices where it sat unused).
- **A clear button (×) in the App usage search box**; Esc clears it too.

### Changed
- **While searching, the Not used card counts unused installs.** "Not used" counts apps nobody used, so for an app
  used on some devices it read 0 above rows marked Unused. During a search the card now reads e.g.
  "3 Installs not used today" and opens those devices. Without a search it still counts apps.
- **At 0 the Not used card is no longer a link**, so it can't open an empty list.
- The User column explains that on a Not used row it shows the account signed in on the device.

## 2026.11.53 (2026-11-20): Mark as infrastructure is visible at rest

Console only; agents stay on 2026.11.51.

### Changed
- **In the Not used list, the "mark as infrastructure" icon and Unmark show muted on every row** instead of only
  on hover, and the note above the table says what the icon does (owners and admins). The dashboard's idle
  ranking keeps its hover-only button.

## 2026.11.52 (2026-11-20): Review list clean-up; mark infrastructure from Not used

Server and console; agents stay on 2026.11.51.

### Fixed
- **Three more non-apps left "Not used":** helper names written with underscores (`adobe_licensing_helper`),
  WebKit's plug-in host (`WebKitPluginHost`), and Windows update packages listed as software
  ("Windows Setup Remediations (x64) (KB4023057)"). Helpers join the hidden-helpers count; Windows updates are
  system software.

### Added
- **Mark as infrastructure from the Not used list.** Apps nobody opens (a monitoring agent, server packages) never
  reach the dashboard's idle ranking, so they couldn't be marked. In Not used (By app), owners and admins now
  have the mark button on each row, and **Unmark** on marked ones. Marked apps keep the Infrastructure badge and
  are `yes` in the reclaim export's infrastructure column.

### Changed
- **The Not used card shows when its list is open:** the pill reads "Showing list" with a tick instead of
  "Review list".

## 2026.11.51 (2026-11-20): Safari listed on Macs; App usage switches kept together

Server, console and **agents** (2026.11.51). After installing, click **Update agents** on the Devices page.

### Fixed
- **Safari no longer shows "Not installed" in App usage.** macOS 13 and later keep Safari in a separate system
  folder that `system_profiler` doesn't list, so the Mac agent never reported it. Safari then looked not installed,
  counted as a third-party app and showed "—" for installed on. The Mac agent now also reads that folder, so
  Safari is listed as an Apple app (it appears after each Mac's next inventory, sent when the updated agent starts).
- **App usage toolbar:** "Not used" and "Third-party only" now always sit together on their own row, instead of
  splitting across two rows at some widths and squeezing the search box.

## 2026.11.50 (2026-11-20): Knowledge base

Server and console; agents stay on 2026.11.29.

### Added
- **Knowledge base** (Administration → Knowledge base, owners and admins). Everything needed to run, fix and
  hand over BEACON: what it is and a handover checklist, the architecture and every technology used, the
  production server, network and DNS, releases, backups, enrollment, agent updates, installing from scratch,
  development, an environment settings reference, troubleshooting guides, security notes and an FAQ for each
  part of the console. Search covers titles and full text. Facts that aren't in the code (people, accounts,
  the domain registrar, the router) are marked **To fill in**; no passwords are written down.
- The articles are Markdown files in `docs/kb/`, so they're versioned with the code, readable on GitHub, and
  ship with each release. A test checks every article's header and that links between articles work.
- New permission `kb.read` (owners and admins). `GET /api/kb` and `GET /api/kb/{slug}`.

## 2026.11.49 (2026-11-19): Windows shortcuts out of "Not used"; leaner Not used columns

Server and console; agents stay on 2026.11.29.

### Fixed
- **Parallels shortcuts to Windows apps no longer count as installed software.** A Mac running Windows in Parallels
  lists Mac shortcuts to the Windows apps (Calculator, Command Prompt, Paint, Task Manager…, version "Windows 11").
  They were treated as third-party apps, so about 50 Windows built-ins sat in "Not used". They're now system
  apps, like the Windows originals. Where an app is on a device twice (the Mac's own Calculator and the shortcut),
  the real install decides, so "By app" and "By app and user" always agree on what counts.

### Changed
- **"Not used" hides columns that are always empty:** Open and Users in "By app", Open and Days used in "By app and
  user". Active keeps the "Unused" badge.
- **"By app and user" shows the device's user on Not used rows.** The column becomes "Device user": the account
  signed in on that device, so you know whom to ask before reclaiming.
- **The reclaim CSV has an "infrastructure" column** (yes/no), so apps marked as infrastructure aren't reclaimed
  by mistake.

## 2026.11.48 (2026-11-19): "Not used" sorts by last active

Console only; agents stay on 2026.11.29.

### Changed
- **The "Not used" list opens sorted by Last active, newest first,** in both "By app" and "By app and user". Apps
  people stopped using recently come first, then those never used. Before, the arrow sat on Active, which is empty
  for every row in this list, so the rows simply fell back to A–Z. Turning "Not used" off goes back to sorting by
  Active.

## 2026.11.47 (2026-11-19): Helper components out of "Not used"

Server and console; agents stay on 2026.11.29.

### Changed
- **"Not used" lists apps, not their helpers.** Updaters, notifiers, crash reporters, installers and uninstallers,
  runtimes and redistributables, licensing helpers and background services or agents (Adobe's AAM, ACR and AASI
  items, Acrobat Update Helper, GoogleUpdater, Microsoft AutoUpdate and the like) can never be used with keyboard
  or mouse, so they sat in the list for good. They're now left out of the list, the "Not used" card and the reclaim
  export. A note above the list says how many are hidden. Real apps such as Acrobat, Creative Cloud and 7-Zip stay.
- **"Third-party only" reads as on while "Not used" is shown:** full colour instead of faded, with "always on for
  Not used" next to it. Your own choice comes back when "Not used" is turned off.
- More space between the Active and Open columns on phones.

## 2026.11.46 (2026-11-19): The Table counts real use

Server and console; agents stay on 2026.11.29. The server adds a column to app usage on start-up.

### Changed
- **"Used" means used with keyboard or mouse, in the Table as on the dashboard.** Users, "Used on" and
  "Days used" count only people and devices with active time. An app that only ran in the background no longer
  fills the Table with 0m rows; it stays on the dashboard's Background card. On Linux, which reports no keyboard
  or mouse activity, open time still counts as use.
- **"Not used" includes apps that only ran in the background.** It lists installed third-party apps with no active
  use in the period, so every third-party app is either used or not used. The dashboard's "Not used" card and the
  reclaim export follow the same rule.
- **"Last used" is now "Last active":** when someone last used the app with keyboard or mouse, accurate to about
  5 minutes. Before, it moved whenever the app was seen running. Earlier days take their best available estimate.

### Added
- **"Third-party only" switch in the Table** (off by default): hides apps that come with the operating system and
  hardware drivers. The export follows it. The "Not used" list is always third-party only.
- Hover note on "—" in "Used on / installed on": the app isn't in the installed software list (built into the
  OS, or a helper process).

## 2026.11.45 (2026-11-19): Where the working day ended

Console only; agents stay on 2026.11.29.

### Changed
- **Today's bars mark where the last working day ended:** a thin notch at that point, so it stays visible once
  today passes it. The legend shows it as "where Wed ended". It's left out when it would sit at the very start
  of the bar; the text still gives the figure.
- **Clearer rule for the last working day:** the last day before today with at least 30 minutes of use in total.
  Days nobody worked (usually weekends and holidays) are skipped, but a holiday when people did work counts.
  There is no holiday calendar. This corrects "weekends and holidays are skipped" in 2026.11.44.

## 2026.11.44 (2026-11-19): Today against the last working day

Server and console; agents stay on 2026.11.29.

### Changed
- **Today is shown against the last working day, in full; Yesterday stands alone.** The working day is the last
  day before today with at least 30 minutes of combined use, so Monday is compared with Friday:
  - **Headline figures** read "so far", with the reference under them: "Active so far 1h 52m · Wed 18 Nov, full
    day: 4h 50m".
  - **Top apps and Top users** draw one track per row: the working day's full total in light teal, today so far
    drawn over it in solid teal. The text reads "Wed 18 Nov: 1h 17m", "not used Wed 18 Nov" or "didn't work
    Wed 18 Nov".
  - **No up/down arrows**, since a day in progress would look like a drop every morning.
  - **Yesterday** shows only that calendar day, with no comparison.

## 2026.11.43 (2026-11-19): App usage, Yesterday

Server and console; agents stay on 2026.11.29.

### Added
- **Yesterday** in App usage's period bar, before Today: one full day, with every card (Top apps, Top users,
  Active vs open, background, "Not used yesterday") and the table, exports and review list. Today is still the
  view App usage opens on.
- **Comparison with the working day before.** Yesterday's figures are compared with the last earlier working day
  (at least 30 minutes of combined use, so weekends and holidays are skipped):
  - **Headline figures:** a change line, e.g. "▲ 2h 15m vs Sun 15 Nov".
  - **Top apps and Top users:** a lighter second bar for that day, with "was 17m ▲", "not used" or "didn't work".
  - **API:** the summary takes `?yesterday=true` and returns `compare`.

### Changed
- Period and view buttons never wrap their label; the period bar uses tighter buttons on phones so all six fit.

## 2026.11.42 (2026-11-19): Quiet days on long charts

Console only; agents stay on 2026.11.29.

### Changed
- **Active hours per day keeps quiet days visible at any period** (bars are only ~8px wide at 90 days):
  - **Days nobody used:** "reported, no one used it" days get a fixed 3px gray mark, slightly darker; the legend
    glyph matches.
  - **Days with a few minutes of use:** they get at least a 2px teal bar (3 minutes on a 30-hour scale used to draw
    under a pixel).

## 2026.11.41 (2026-11-19): Active vs open on phones

Console only; agents stay on 2026.11.29.

### Changed
- **Active vs open on phones:** the app name gets its own line, with the bar and "334h 5m idle · 1% active" under
  it, so names like "Visual Studio Code" are no longer cut off.

## 2026.11.40 (2026-11-19): App usage, hours per person

Server and console; agents stay on 2026.11.29.

### Changed
- **Active hours per day talks in hours per person,** so no figure reads as a day longer than 24 hours:
  - **Header:** "On days people worked: about 1h 59m each · Busiest: Fri 13 Nov (6 people, about 4h 32m each)".
    The average is total active time over person-days (one person active on one day), so days nobody worked
    (weekends, holidays) and short days don't skew it.
  - **Bar tooltip:** "6 people · about 4h 32m each", with "27h 14m combined" underneath, so the bars still add up
    to the Active total at the top.
  - **Subtitle:** "Bars add up everyone's time, so a busy day can pass 24 hours."
  - **Device page:** unchanged ("Average … a day"); a single device can't pass 24 hours.
- The usage summary reports `users` per day: accounts with any active time that day.

## 2026.11.39 (2026-11-19): App usage, 7 days

Server and console; agents stay on 2026.11.29.

### Changed
- **Hardware drivers count as system software:** Windows packages named "driver(s)" and Realtek packages (audio,
  card reader, Bluetooth, network). They drop out of "Third-party only", the "Not used" review list and a device's
  third-party software.
- **One system/third-party rule across App usage:** an app is third-party if any install of it is. Microsoft Edge
  (built into Windows, installed by hand on Macs) now ranks in Active vs open like it does in Top apps.
- **Active hours per day** shows "Average 6h 38m a day · Busiest: Fri 13 Nov (27h 14m)", over full days with
  reports (today is left out until it ends).
- **Chart tooltips** appear at the hovered bar instead of sliding in from the left edge.

## 2026.11.38 (2026-11-19): App usage

Server and console; agents stay on 2026.11.29.

### Changed
- **Active vs open has a "Third-party only" switch,** on by default, like the background card. OS built-ins left
  open (Terminal, System Settings) are hidden from the idle ranking, with a "Hiding N system apps" note; switch it
  off to see them. Tiny shares read "<0.1% active" instead of "0.0%".
- **Top users** shows the device's group after the app count ("6 apps · Admin") instead of the device name, which
  repeated the employee name. Device names are still in the hover text.
- **Running in the background, never used** lists every entry, and its counts add up: "49 apps (38 third-party,
  11 system)", "Hiding the 11 system apps", "Show all 54 rows" (an app has one row per device).
- **The "not used" card names the period:** "Not used today", "Not used in 7 days", and so on.
- **Phones:** in Top apps, Top users and Active vs open, the bar sits under the app name, so names aren't cut
  off. Background rows show the device and account on a line under the app.

## 2026.11.37 (2026-11-15): Groups on phones

Console only; agents stay on 2026.11.29.

### Changed
- **Blocked apps on phones and small tablets.** A group that blocks apps shows them under its description
  ("Blocked: utorrent steam") where the Blocked apps column is hidden. Groups without a blocklist stay compact.
- **Clear** sits at the right end of the Devices selection bar on phones when the bar wraps.

## 2026.11.36 (2026-11-15): Groups

Console only; agents stay on 2026.11.29.

### Added
- **Move to group** on the Devices list. Select devices, then pick a group or "No group". Each device is updated
  like a single change: audit-logged, and the new group's blocklist is pushed straight away. The window warns that
  devices with an employee name are renamed to match the group (e.g. "VStudios | Arnold Nacario").

### Changed
- **Group device counts** are teal links to Devices filtered by that group; groups with no devices show a gray 0.
- **Delete group** icon is red, like other destructive actions.
- **Blocked applications** hint explains to use the process name (`chrome`), not the app name (Google Chrome);
  matching ignores case and ".exe".
- **Name** is marked "Required." in New/Edit group (Save was already disabled without one, and the server already
  refused blank names).
- **Bulk selection bar** wraps on phones instead of pushing Clear off the edge.

## 2026.11.35 (2026-11-15): Enrollment polish, Devices on phones

Server and console; agents stay on 2026.11.29.

### Changed
- **Token buttons only on Active tokens.** Expired and used-up tokens no longer offer Revoke. They can't enroll
  anything, so they now match revoked tokens.
- **Every token needs a description.** Create token stays disabled until one is typed, and the server refuses a
  blank one too ("description is required").
- **Token details on phones.** Each token shows one line with when it expires, when it was last used and its
  group, e.g. "Expires in 30 days · Never used · Group: Admin".
- **Devices list on phones.** "Last seen" uses the short form ("8 h ago") with the exact time on hover. Long OS ·
  IP lines end in "…" inside the card instead of being cut off at its edge. Device icons no longer shrink on
  rows with long text.

## 2026.11.34 (2026-11-15): Enrollment tokens

Server and console; agents stay on 2026.11.29. The server adds a database migration (00012).

### Added
- **Devices remember their enrollment token.** New enrollments record the token used. Devices enrolled earlier
  are linked where the organization has only ever had one token (all 10 current devices).
- **Devices enrolled** (was "Uses") shows `10 · no limit` or `3 / 25`. The count links to Devices filtered to that
  token, with a removable "Enrolled with: …" chip.
- **Last used** (newest enrollment) and **Created** (date and creator) columns on wide screens.
- **Active / All** filter; Active is the default, so revoked, expired and used-up tokens stay out of the way.
  Tokens can't be deleted, because each one is the record behind its audit entries and devices.

### Changed
- **Revoke** is red, like other destructive actions; the confirmation was already red.
- **How enrollment works**: the three-step guide folds away once tokens exist. Open it with one click; the
  browser remembers the choice.
- **Phones**: each token's status, device count and buttons sit under its name, instead of the buttons being
  pushed off the right edge.

## 2026.11.33 (2026-11-14): Dashboard on phones

Console only; agents stay on 2026.11.29.

### Changed
- **KPI tiles.** On phones Open alerts spans the full width with its trend beside the number, instead of sitting
  alone next to an empty half; on tablets the five tiles fill two rows (3 + 2). Desktop is unchanged. Trend text
  in the half-width phone tiles now wraps instead of sticking out (the page no longer scrolls sideways at 390px).
- **Security posture on phones.** Each check shows its value on the same line as its name, the bar under them,
  and the note and trend on one line, about 265px shorter overall.
- **Live indicator on phones.** The green dot now shows on small screens too (the word "Live" from tablet width).
- **Times on the Dashboard** use the short form ("2 h ago", "4 d ago") with the exact time on hover, like the
  device tabs.

## 2026.11.32 (2026-11-14): Usage chart strip, continuous

Console only; agents stay on 2026.11.29.

### Changed
- **Reported / No data strip** is one continuous bar: each stretch starts under its first day's bar and the one before
  it runs up to a thin seam, so there's no blank hole between gray and green on short ranges.
- **The strip is always shown** once any day has reported, including ranges where every day reported (all green),
  so the chart looks the same on every range.

## 2026.11.31 (2026-11-14): Usage chart strip aligned to the bars

Console only; agents stay on 2026.11.29.

### Changed
- **Reported / No data strip** under "Active hours per day" now starts and ends exactly at the edges of the first and
  last bar of each stretch, instead of half a day early.
- **Days that reported but had no active use** (apps open, nobody typing or using the mouse, e.g. weekends on
  always-on machines) show a small gray stub on the baseline, the tooltip says "No active use", and the legend
  explains it. They stay green in the strip because the devices did report.

## 2026.11.30 (2026-11-14): Usage chart as daily bars

Server and console; agents stay on 2026.11.29.

### Changed
- **Active hours per day** (device Usage tab, fleet App usage, and the App usage card on a device's Overview) is now
  one bar per day instead of a smoothed curve. Today's bar is hatched and its tooltip says "Today, so far", so a
  partial day doesn't look like a drop. Days without data have no bar, and a strip under the chart shows which days
  reported (green) and which didn't (gray), like the Telemetry tab, instead of gray blocks that stopped half a day
  short of the first report.
- **Tooltip** shows active time and the number of apps used that day (devices reported, on the fleet page). The
  "Open" total is gone: it added every app's open time together, so one day could show 105 hours.
- **"of open time active"** explains on hover that each app's open time counts separately.

## 2026.11.29 (2026-11-14): Device actions menu and Windows messages

Agent and console. Agents update to 2026.11.29 (Windows message box); Macs and Linux get the same agent with no
behaviour change.

### Changed
- **Send message on Windows (agent).** The message now appears in a standard Windows message box whose title bar is
  your Title and whose text is only your message, shown in every signed-in session (WTSSendMessage). Before, Windows'
  msg.exe titled it "Message from <user> <date time>" (cut off) and put the title in front of the text. If the new
  call fails, the agent falls back to msg.exe. A blank title becomes "Message from IT" on every OS.
- **Device ⋯ menu.** Every action has an icon, so all labels line up; the menu is wide enough for "Edit name, group &
  tags" on one line.
- **Send message dialog.** Send stays disabled until the message has text; the Title field says it's the window's
  title.
- **Offline targets.** Command dialogs say when the device is offline ("It will run when the device reconnects"), or
  how many of the selected devices are, instead of leaving you to wonder why nothing happened.

## 2026.11.28 (2026-11-14): Clearer ad-hoc script hint

Console only; agents stay on 2026.11.21.

### Changed
- **Run script, ad-hoc.** The example in the empty Script box is now written as a comment ("# Type your PowerShell
  script, e.g. …"; "REM …" for cmd) so it can't be mistaken for code already typed in, and a hint under the box
  says Run is enabled once the script has content.

## 2026.11.27 (2026-11-14): Commands tab

Console only; agents stay on 2026.11.21.

### Changed
- **Device page Commands tab.** Search plus filters with counts: All, Failed, Scripts, Actions and Agent updates
  (the one-time update for old agents counts as an agent update). Rows have fixed columns so operator, time and
  status line up, with short times ("7 h ago") and the exact time on hover; on phones the time sits under the name.
  The duplicate Run script button in the card is gone (the one in the device header stays).
- **Expanded command.** Copy buttons on the script, output and error, and **Run again** for finished scripts,
  lock, messages and inventory refreshes (not for agent updates: use Update agent).
- **Run script dialog follows the target's OS.** The library lists only scripts that run there (Windows:
  PowerShell and cmd; Mac: zsh, bash, sh; Linux: bash, sh, zsh), with "N scripts for other platforms hidden ·
  Show all". Ad-hoc scripts default to PowerShell on Windows, zsh on Macs, bash on Linux. From the Devices list
  this applies when all selected devices share an OS. **Run** stays disabled until a script is chosen or typed.

## 2026.11.26 (2026-11-14): Telemetry hover, simplified

Console only; agents stay on 2026.11.21.

### Changed
- **Telemetry hover over a gap shows nothing.** The "No samples · off 8m" box from 2026.11.25 is gone (it read as
  jargon to non-technical viewers). Over a stretch with no samples neither the hover line nor a box appears; the
  strip under the chart already shows the device was off. Over data the hover is unchanged.

## 2026.11.25 (2026-11-14): Telemetry hover in gaps

Console only; agents stay on 2026.11.21.

### Fixed
- **Telemetry hover over a gap.** Hovering where the device sent no samples showed the hover line with no box.
  The box now says "No samples · off 8m (23:52 – 00:00)", matching the gray segment of the strip. Over data it
  lists only the visible series.

## 2026.11.24 (2026-11-14): Telemetry availability strip

Console only; agents stay on 2026.11.21.

### Changed
- **Telemetry tab: no more gray blocks.** Instead of shading the chart where a device sent no samples, the lines
  just stop, and a slim strip under the time axis shows when the device was online (green) and off, asleep or
  offline (gray), lined up with the chart. Hover a segment for its times and length.

## 2026.11.23 (2026-11-13): Telemetry tab

Server and console only; agents stay on 2026.11.21.

### Changed
- **Device page Telemetry tab.** The chart now spans the whole selected window (1h is a full hour, 7d is seven
  days with one label per day). Lines break where the device sent no samples (off, asleep or offline) and those
  stretches are shaded, instead of a line drawn straight across the night. Straight lines between samples instead
  of smoothed curves. The Y-axis is fixed at 0-100% with ticks every 25%. Above the chart: average and peak CPU and
  memory for the range, the latest system disk with its change, and the latest battery with its lowest point
  (laptops only). The legend is clickable to hide or show each series.
- **7-day telemetry is averaged into 5-minute points** (about 2,000 instead of 10,000 per device), so the 7d chart
  loads faster.

### Fixed
- **Telemetry over 100%.** Samples stored as 101% (battery readings from agents before 2026.11.9) read back as 100%,
  and new samples are capped on the way in. Devices without a battery keep reporting none.

## 2026.11.22 (2026-11-13): Compliance tab

Server and console only. Agents stay on 2026.11.21 (no agent code changed), so no device shows "Update available".

### Changed
- **Agent version on console-only releases.** The Makefile keeps the version of the agents last built while their
  code matches that release, so tagging a server/console release no longer relabels identical agents.
- **Device page Compliance tab.** A summary strip ("2 of 3 rules failing" in red, or "1 of 1 rule passing" in
  green; last evaluated with the exact time on hover; the per-row Evaluated column is gone because a device's rules
  are always checked together), **Check now** (asks the device for a fresh report and updates the results when it lands; disabled while
  the device is offline) and **Manage rules**. Each rule shows its scope ("All devices", "Group: HR", "Windows only")
  and what happens on failure (alert, tag, webhook, command). Failing rows link to the Software tab (opened on
  Flagged) or the Security tab. Sortable headers, failing rules first. Rules that don't apply to the device are
  listed with the reason, and the empty state explains why no rule applies. On phones the details show under the
  rule name.

### Fixed
- **False game flags.** Parallels shortcuts to apps inside a Windows VM (version "Windows 11") and Unreal Engine
  tools published by Epic Games (e.g. UE4EditorServices) are no longer flagged as games. The Epic Games Launcher
  and Epic's games still are.
- **Anti-cheat findings.** Anti-cheat drivers (Riot Vanguard, Easy Anti-Cheat, BattlEye, FACEIT) still count as
  game components, but the details now say "(anti-cheat, can remain after the game is uninstalled)".
- **Check now vs Refresh.** Tooltips explain that both ask the device for a fresh report, and that Check now waits
  on the Compliance tab and updates the results when the report arrives.
- **Duplicate names.** An app installed in two versions is named once in compliance details and in the Software
  tab's flagged banner.

## 2026.11.21 (2026-11-13): Security tab polish

### Changed
- **Security tab links.** "View rules" and "Add a rule" use the console's standard teal link colour, so unenforced
  risks stand out.
- **Secure Boot on Apple silicon.** The "Always on" pill now has the line "Apple silicon · Full or Reduced level
  isn't reported", matching the Hardware tab.

## 2026.11.20 (2026-11-13): Security details and a two-card Security tab

### Added
- **Security details (agent).** The agent now also reports antivirus health (real-time protection, definitions up to
  date, and for Microsoft Defender the definitions' age, tamper protection and version; on Macs the XProtect version
  and age), each firewall profile (Windows Domain/Private/Public; macOS Application Firewall and stealth mode; the
  Linux firewall tool), OS integrity (User Account Control; System Integrity Protection and Gatekeeper; SELinux or
  AppArmor), whether the signed-in user is a local administrator, the Windows screen-lock timeout, the volume checked
  for encryption, and pending updates on Macs (`softwareupdate -l`). Windows reads them in one PowerShell call. Older
  agents keep working; their Security tab shows a hint to update.

### Changed
- **Device page Security tab.** Two cards: **Threat & network defense** (antivirus with a status pill, firewall with
  its profiles, OS updates with when they were last checked) and **Device & access hardening** (disk encryption and
  the volume, Secure Boot and the security chip from the Hardware inventory, OS integrity, the signed-in user's admin
  rights, screen lock and its timeout). A line at the top explains that the Compliant badge covers only the compliance
  rules that apply to the device, naming them, and a failing control that no rule checks says so with a link to add
  one.
- **Network tab addresses.** Each adapter lists at most two addresses (IPv4 first, then global IPv6, then
  unique-local), with "+N more" to show the rest, so dual-stack adapters with several IPv6 privacy addresses keep a
  short row.
- **Bonded network links.** Linux bond/team adapters (e.g. a server's bond0 combining two cables) and Windows NIC
  teams show as **Bonded** instead of Virtual.

## 2026.11.19 (2026-11-13): Mac Wi-Fi details

### Added
- **Wi-Fi details on Macs (agent).** Recent macOS hides the Wi-Fi network's name from programs without Location
  access, BEACON's agent included. The agent now reads the connection itself from system_profiler: signal strength,
  band (2.4, 5 or 6 GHz), Wi-Fi standard and link rate, and still the name on older macOS.

### Fixed
- **"Not connected" on Macs that are on Wi-Fi.** When the device's main adapter is Wi-Fi but no network name came
  through, the Network tab now says "Connected, name hidden by macOS" (with the signal, band and standard on the line
  below once the agent is updated). IPv4 DNS servers are listed before IPv6 ones.

## 2026.11.18 (2026-11-13): Network details and a clearer Network tab

### Added
- **Network details (agent).** The agent now also reports the default gateway, DNS servers, whether each adapter
  got its address by DHCP or is static, each adapter's type (Ethernet, Wi-Fi, VPN, Virtual, Bluetooth), description
  and link speed, the Windows domain or workgroup, and the Wi-Fi link's signal, band and radio type. Windows reads
  them in one PowerShell call (Get-NetAdapter, Get-NetRoute, Get-DnsClientServerAddress, Get-NetIPInterface) plus
  `netsh wlan`; macOS from route, scutil, networksetup, ifconfig and ipconfig; Linux from ip, resolvectl or
  resolv.conf and sysfs. Older agents keep working; their Network tab shows a hint to update.
- **Where a device connects from.** The server records the address each agent connects from. The Network tab shows
  "Office network" for devices in the office (they arrive through the office firewall) and the public IP for devices
  elsewhere.

### Changed
- **Device page Network tab.** The summary shows hostname, primary IP (and the adapter it uses), MAC, DHCP or static,
  Wi-Fi, default gateway, DNS servers, domain or workgroup, and where the device connects from, with copy buttons.
  The adapter list puts the primary adapter first with a **Primary** badge, then the others in use; adapters that are
  down or have no usable address (Wi-Fi Direct, Bluetooth, disconnected VPNs) are hidden behind
  **Show inactive (N)**. Each adapter shows its type and speed. Automatic 169.254.x.x and fe80:: addresses are no
  longer listed (an adapter with only those reads "Link-local only"), an adapter that's up without a usable address
  (such as a VPN that isn't connected) reads "No address", and an address Windows keeps on a disconnected adapter is
  marked "Not in use". The list scrolls with the page with pinned column headers.
- **Device page Software tab.** The list scrolls with the page (no inner scroll box), with the column headers pinned
  under the device's tab row; each app's publisher sits under its name so the table fits without sideways scrolling,
  dates stay on one line ("9 Dec 2024", "7 min ago"), and sources read Microsoft Store, Registry, APT (dpkg),
  Mac App Store and so on. Apps marked as infrastructure in App usage show an **Infrastructure** badge (also in the
  CSV export). Each row has a menu to copy the name, version or both, and to jump to the device's usage. Long lists
  show the first 500 with **Show all** (a 1,931-package server renders all in about 0.2 s).
  The **Name**, **Installed** and **Last used** headers sort (dates newest first; apps with no date go last), and
  the games/gambling warning names at most 3 apps, with "+N more" opening the **Flagged** filter.
- **App usage (fleet page and the device Usage tab).** The tables scroll with the page with pinned column headers
  (no inner scroll box), every column sorts, and times stay on one line ("19h 24m", "14 min ago"). The headline
  figures stay visible in Table view too. Clickable rows in Top apps and Active vs open show a faint "›". The chart's
  "First report" label moves to the left of its line when the line is near the right edge, so it isn't cut off.
  App names and their badges ("Not installed", "Infrastructure") stay on one line, with a long name cut with "…"
  (full name on hover); on the fleet page the Device and User columns stay on one line too.
- **Sortable column headers** (Devices list and Software tab) show a faint up/down arrow on every sortable column, not
  only on hover.

## 2026.11.17 (2026-11-12): One agent version across the fleet

### Changed
- **Agent versions only change when the agent does.** Builds now stamp the agents with the last release's version
  while nothing the agent is built from has changed since that release, so console-only updates no longer hand out
  agents labelled like `2026.11.16-2-gc5b074e`. This release brings every device back to one version; the agent
  itself is unchanged from 2026.11.16.

## 2026.11.16 (2026-11-12): Graphics list without virtual display adapters

### Fixed
- **Hardware tab graphics.** Windows agents no longer list the virtual display adapters that remote-desktop and
  screen-sharing tools install (Parsec, Remote Desktop, Citrix, Splashtop, spacedesk and similar) as graphics
  hardware. "Microsoft Basic Display Adapter" still shows, since it means a real GPU without its driver.

## 2026.11.15 (2026-11-12): Hardware inventory v2, Teams notifications, Devices list and device page redesign

### Added
- **Hardware inventory v2 (agent).** The agent now also reports firmware (BIOS/UEFI vendor, version and date),
  Secure Boot, the security chip (TPM version and whether it's enabled, or Apple Secure Enclave), graphics, the memory
  layout (type, speed, slots used of total, soldered or not, each module), physical drives (model, NVMe/SATA/USB,
  SSD/HDD, size, SMART health) and battery charge cycles and capacity. Windows reads them in one PowerShell call,
  macOS from system_profiler, Linux from sysfs, lspci, dmidecode, lsblk and smartctl (when installed). Older agents
  keep working; their devices show a hint to update.
- **Device page Hardware tab, rebuilt.** Processor & graphics, Memory (with upgrade room), System & firmware (with
  Secure Boot and TPM, serial copy button), Battery only when there is one, and Storage with physical drives and
  their SMART health plus volumes; the system volume shows BitLocker/FileVault/LUKS or "Not encrypted". Cards close
  up so desktops without a battery have no gap. Device-page usage bars use the same soft blue as the Devices list,
  amber and red at the Dashboard's limits.
- **Device page Overview.** The System disk card shows capacity ("272 GB of 475 GB used"); the Battery card shows
  battery health, and whether it's charging when the last report is under an hour old; devices without a battery
  (desktops, Mac minis, servers) get an **Uptime** card instead. Hostname, serial number, IP and MAC address have a
  copy button on hover. The tab row stays under the top bar while you scroll, with the device's name and status
  dot once the header is out of view, and the browser tab is named after the device.
- **Devices list fits the page.** The Group and Employee columns are gone (device names already read
  "Department | Employee"; the Group filter, search and CSV export still cover them). CPU/Mem/Disk and Agent appear
  according to the table's own width, so there is no sideways scrolling at 1366–1920 px screens; Last seen is compact
  ("17 min ago", exact time on hover) with room at the right edge. Resource bars are a soft blue when normal, amber
  near and red at the Dashboard's health limits. Any table that does scroll sideways shows a fade on the hidden side.
- **Devices list sorting and sticky headers.** Click Device, Status, Compliance, CPU, Mem, Disk or Last seen to
  sort; the first click puts problems on top (offline, non-compliant, highest usage, longest unseen) and the order
  is kept in the address. Column headers stay in view while you scroll. Reboot, shut down, lock, run script or
  uninstall on more than 10 devices now asks you to type the device count, and the button names it
  ("Reboot 40 devices").
- **Compliance tags come off automatically.** A tag a compliance rule puts on a device is now removed when the
  device passes that rule again (or the rule stops applying, is deleted, or its tag is renamed), just as the rule's
  alert closes. BEACON remembers which tags a rule added, so tags people add by hand are never removed, and a tag
  shared by two rules stays until both pass. Each automatic add or remove is in the audit log, and on the device page
  a rule-added tag shows a shield icon naming the rule. Tags already on devices that currently fail the rule are
  treated as rule-added.
- **Microsoft Teams notifications.** A webhook can now be sent as **Microsoft Teams** instead of generic JSON:
  BEACON posts a readable card (title, device, department, severity, time) with an **Open in BEACON** button to a
  channel's Teams Workflows webhook ("Send webhook alerts to a channel"). Works for every event, including the
  **Send test** button. Existing webhooks keep the generic format.
- **Dashboard trends.** The server records the Dashboard's figures every hour (one snapshot per day, for all
  departments and for each one, kept for 400 days). Each headline tile and Security posture meter shows a 30-day
  sparkline and the change against a week ago, green when it's good news and red when it isn't. History starts on
  the day this release is installed.
- **Dashboard redesign.** Headline tiles that turn amber or red when there's a problem; a **Department** filter
  that narrows the whole page; **Needs attention** combines failing compliance rules and open alerts, shows each
  finding in full (no more "…") and lets you **Resolve** an alert or **Re-check compliance** from the card;
  **Device health** lists disks 85% full or more, CPU or memory at 90% or more and devices offline for over a day;
  **Security posture** shows how many devices have disk encryption, the firewall, antivirus, an up-to-date OS and
  the latest agent, each linking to the devices missing it; repeated commands (such as an agent update on 8 devices)
  are grouped into one expandable line with an All / Failed / Pending filter; the operating-system mix is a pie
  chart with the total in the middle. The Devices list accepts the new
  `status` and `posture` links.
- **Two-step sign-in for the console (optional per user).** Under your name → **Account security**, scan a QR code
  with an authenticator app; from then on sign-in asks for the 6-digit code after the password, with 10 one-time
  recovery codes for a lost phone. "Remember this browser for 30 days" skips the code on a trusted browser. Owners and
  admins can reset it for someone from **Users**, and `uem-server reset-mfa <email>` does it on the server as a last
  resort. Users shows a **2-step** badge for people who have it on. Every change is in the audit log.
- **Nightly database backup on the office Mac Mini.** A new `com.beacon.backup` launchd job saves the whole
  database at 02:30 every night (and once after each deploy) to `~/Library/Application Support/BEACON/backups`,
  keeping 14 days. The README explains how to restore.

### Changed
- **Device page tabs use the same selected colour** as the pickers and sidebar: the current tab (Overview, Hardware,
  Usage…) has accent-coloured bold text and an accent underline.
- **App usage opens on Today** (fleet and per-device), instead of 30 days.
- **The selected option in pill pickers is now easy to see.** App usage's Today / 7 days / 30 days / 90 days / 1 year
  (and the other pill pickers on device, alert, compliance and task pages) mark the chosen option like the sidebar's
  current page: accent-coloured bold text on an accent tint with a thin outline, in light and dark mode.
- **Tests use their own database.** `make test` now runs against `uem_test` instead of the live `uem` database,
  and the integration tests refuse to start unless the database name ends in `_test`. Test runs no longer add
  organisations to production or apply new database changes to it before a deploy.

## 2026.11.14 (2026-11-11): Service accounts out of App usage

### Fixed
- **Service accounts no longer show up in App usage.** On Windows the agent skips processes in session 0, where
  services run and no one signs in, so accounts such as Reckon's `QBDataServiceUser28` stop appearing as users
  (with Reckon open around the clock). Every real sign-in, Remote Desktop included, has its own session and still
  counts. On Linux, shells and the per-user service manager (`bash`, `systemd`, `sudo`, `tmux` and similar) are
  no longer listed as apps; they run for every login or SSH session.

## 2026.11.13 (2026-11-11): Fallback server addresses for agents

### Added
- **Fallback server addresses for agents** (`UEM_FALLBACK_URLS`, comma-separated). The server sends them in
  each device's policy and agents save them. If the main address fails 3 times in a row (about a minute), for
  example because its DNS name stops resolving, the agent connects through the first fallback that answers its
  health check, re-checks the main address every 5 minutes, and goes back to it as soon as it answers. The main
  address is never replaced.

## 2026.11.12 (2026-11-11): Linux agents back within seconds after an update

### Fixed
- **Linux devices showed "offline" for about 2 minutes after a console agent update** (and after any agent
  crash). The systemd unit written by the service library hard-codes `RestartSec=120`. The agent now keeps a
  drop-in, `/etc/systemd/system/uem-agent.service.d/10-beacon-restart.conf`, with `RestartSec=5`, written on
  install and on every start (so existing devices get it with this update) and removed on uninstall. The update
  to this version still takes 2 minutes on Linux; later ones come back in seconds.

## 2026.11.11 (2026-11-11): App usage Today and 7 days, Chrome usage on Windows

### Added
- **"Today" and "7 days" periods in App usage**, on the fleet page and each device's Usage tab, so Top users
  and every other card can show today's or this week's activity. The per-day chart is hidden for Today, and a
  device's weekday chart needs 30 days or more.
- **Employee name on devices.** The "Edit name, group & tags" dialog has a required Employee name field. The
  display name is now generated as `<group> | <employee name>`, or just the employee name without a group, and
  it follows the group: renaming a group renames its devices. Existing devices took their employee name from the
  part after " | " in their old names, and their names were regenerated from their current groups.
- **The Devices list shows the employee** in place of the signed-in account (hover to see that account). The
  device page shows both, device search matches employee names, and the devices CSV has an `employee_name`
  column.
- **App usage summary on a device's Overview:** active hours per day and the top 5 apps for the last 30
  days, with a link to the Usage tab. It's hidden when tracking is off, the device has no recorded use, or it
  runs Linux.
- **A device's Usage dashboard shows active hours by weekday** in place of Top users, which mostly repeated the
  employee's name: the average active time for each day of the week, from the device's first report in the
  period. The App usage page keeps Top users.
- **App usage "Top users" shows employee names** instead of signed-in accounts: each account is shown as the
  employee of the device it was most active on, with the account on hover. Accounts without an employee name
  show as before.

### Fixed
- **Google Chrome usage on Windows wasn't counted when Chrome was installed with Google's enterprise MSI.** That
  installer leaves Chrome's uninstall entry without an install folder, so its running programs couldn't be matched.
  The agent now takes a missing folder from the Windows "App Paths" registry when the registered program's product
  name equals the app's name. Usage is counted from the agent update on.

## 2026.11.10 (2026-11-10): Per-device App usage, Windows Store and Office apps

### Added
- **Each device's Usage tab has the full App usage features,** for that device only: the dashboard (headline
  figures, active hours per day, top apps and users, active vs open, background-only processes), app search,
  the "Not used" list with its reclaim export, and the Infrastructure badges and marking. Marking an app as
  infrastructure from a device page still applies to every device. The App usage endpoints accept
  `device_id=` for this.
- **Windows: app usage and installed software now include Microsoft Store apps, apps installed for one user,
  and each Office program.** Usage used to count only apps in Windows' machine-wide installed list, matched
  by folder. Store apps (the new Teams, WhatsApp, Spotify) and per-user installs were never counted, and Word,
  Excel, PowerPoint and Outlook all counted as "Microsoft 365 Apps for enterprise". Each now has its own name.
  Store apps keep matching after they update themselves. They show "Microsoft Store" as their source, and
  Microsoft's own Store apps (Calculator, Photos) count as part of Windows. Needs the agent update.

### Changed
- **Games that come with Windows aren't flagged.** Microsoft's own Store apps, such as Solitaire & Casual
  Games, Minesweeper, Mahjong, the Xbox app and Game Bar, are exempt from the "No gambling apps or games" check,
  like the built-in Mac apps. Games people install themselves are still flagged, from the Store or otherwise.

## 2026.11.9 (2026-11-10): Phone layout, battery display, Windows install TLS

### Fixed
- **The console fits phone screens.** Card rows on most pages (Dashboard, device page, App usage, Enrollment,
  Settings, Users, Scheduled tasks, Compliance, Scripts) could grow to fit one long line, such as an alert
  listing several games. That made the page wider than the screen, and the phone shrank the whole page. Long
  lines now end in "…". `npm run lint` checks that new layouts keep this rule.
- **Devices list on phones:** status, compliance and last seen appear under each device's name instead of in
  columns cut off at the screen edge. On a device's page, the system and last-seen line wraps instead of running
  off the screen.
- **Battery shows at most 100%,** and its bar reads like a charge: green when full, amber at 40% or below, red at
  20% or below. It used to be red when full, like a usage bar. Windows agents also cap a reading above 100%.
- **The Windows install command works on older Windows.** Built-in PowerShell on older Windows 10 and Windows
  Server doesn't offer TLS 1.2, so the command failed with "Could not create SSL/TLS secure channel" before
  anything installed. The command on the Enrollment page now enables TLS 1.2 first. The installer adds TLS 1.2
  to the allowed protocols instead of replacing them, so TLS 1.3 stays available.

## 2026.11.8 (2026-11-10): Agent update fixes

### Fixed
- **The one-time agent update now restarts laptops that are on battery.** Windows scheduled tasks start only on
  mains power by default, so a laptop on battery got the new agent file but kept running the old agent until it
  was plugged in. The restart task is now allowed to run on battery.
- **Retrying an agent update after a missed restart works.** If the new agent is already in place, the script
  just restarts the service. On Windows, an older copy that is still running is moved aside under another name
  instead of failing with "Cannot create a file when that file already exists". The agent removes these copies
  when it starts.

## 2026.11.7 (2026-11-10): Update agents from the console

### Added
- **Update agents from the console.** No more rerunning the install command on each device.
  - Devices on an older agent show **Update available** on their page, and an **Update** marker in the new
    Agent column of the Devices list.
  - Update one device with **⋯ → Update agent**, a selection with **Actions → Update agent**, or every outdated
    device with **Update agents (N)**.
  - **How the agent updates itself:** it downloads the new build from BEACON, checks its size and sha256 against
    `dist/manifest.json` (now written by `make build-agents`), runs it once to confirm it works, swaps it in and
    restarts. A failed check leaves the current agent untouched.
  - **The audit log** records each version change as `agent.updated`.
  - **Agents older than this release** are replaced once by a script sent through Run script, and keep their
    enrollment.
  - **Settings** shows the latest agent on the server.

### Fixed
- **Browser tabs left open through an update keep working.** Before, the update removed the old console's
  script files, so a tab opened earlier could end up with sidebar links that did nothing until it was closed
  and reopened. The deploy now also serves the previous versions' static files for 14 days
  (`KEEP_OLD_STATIC_DAYS` in `deploy/macos/install.sh`).

## 2026.11.6 (2026-11-10): New logo, link previews, MacBook battery

### Added
- **Link previews.** Sharing https://beacon.itsthev.net in a chat or email app shows a card with the BEACON
  logo, the name and "Endpoint oversight". It shows no device or company data. The address comes from
  `BEACON_PUBLIC_URL` at build time (default https://beacon.itsthev.net).

### Fixed
- **MacBooks report their battery again.** The agent read the Mac battery through a library that depends on
  registry fields newer macOS versions no longer provide, so MacBooks showed no battery at all. The agent now
  reads the battery itself: the charge, plus health as full-charge capacity against design capacity. When the
  registry has no capacities in mAh, it falls back to macOS's own "Maximum Capacity" from System Information.
  It handles both Apple Silicon and Intel. On Windows and Linux, a partial battery reading now still reports
  the charge instead of no battery. MacBooks need the 2026.11.6 agent.

### Changed
- **BEACON has its own logo:** a teal ribbon folded into a shield, a nod to The V's folded-ribbon logo, with
  the signal light in the middle. It's used in the sidebar, the login page, the browser tab and the phone
  home-screen icon. It's a flat vector in the company teals, and the dot follows the theme (dark green on light,
  neon on dark). The artwork is in `web/public/logo.svg` and `logo-dark.svg`.

## 2026.11.5 (2026-11-09): Display polish

### Changed
- **Offline devices stand out on the Dashboard.** In "Devices by operating system", the offline part of each bar
  and its legend dot are now amber (the same color as the Offline headline number) instead of grey, and a
  non-zero offline count is shown in bold.
- **Devices list: CPU, Mem and Disk each have their own header label**, lined up over their columns, instead of
  one "CPU / Mem / Disk" title that didn't line up with the numbers.
- **Sidebar:**
  - Fleet is ordered Dashboard, Devices, Enrollment, Groups, App usage, following the order you work in.
  - Audit log has a history icon, so it no longer looks like Scripts.
  - In the collapsed sidebar, the lines between Fleet, Policy and Administration are easier to see, and each
    icon's tooltip shows its section above the page name.
  - The green marker for the current page sits 4px left of the highlighted item, in both collapsed and expanded
    mode, instead of on the screen edge.
  - **Light mode has a light sidebar.** The sidebar and the frame around the page are a soft grey-blue with dark
    slate text, instead of the dark teal slab. The current page is a white highlight with dark green text and a
    dark green marker (neon is unreadable on light colors). Dark mode is unchanged, and the login page stays dark.
  - The section headings and the "Endpoint oversight" line are brighter in both themes, so they meet the 4.5:1
    contrast minimum.

## 2026.11.4 (2026-11-09): App usage dashboard

### Added
- **A Dashboard view on App usage**, next to the existing table. It opens first and remembers your last choice.
  - **Headline numbers:**
    - active time;
    - share of open time actually used;
    - apps used;
    - active users;
    - **Installed, not used**, with a "Review list" action.
  - **Active hours per day:** days with no data are shaded, and a "First report" marker shows where reporting began.
  - **Top apps and top users** by active time. Users show which machine they used; there's no percentage score next to people. Clicking an app opens the table filtered to it.
  - **Active vs open:** apps people used, sorted by idle hours.
  - **Running in the background, never used:** processes nobody touched (daemons, helpers, remote-access hosts, service accounts), with a "Third-party only" switch.
- **Background-only processes are kept out of usage numbers.** A (device, app, user) with no active time in the period is listed separately instead of inflating open time. This applies to bash and systemd on Linux, Adobe helpers, drivers, and apps under service accounts.
- **Mark as infrastructure:** admins can mark apps that are open by design, such as Parsec, so their open time isn't ranked as idle. Restore puts them back.
- **License reclaim export** (`/api/usage/reclaim.csv`): one row per unused third-party app per device, with publisher, version, device user and last use.
- **Group filter on App usage:** it narrows the dashboard, the table and every export to one device group, e.g. a single department.
- An **Infrastructure** badge marks those apps in the App usage table.
- API: `/api/usage/summary` and `/api/usage/infrastructure`. Migration `00004` adds the infrastructure list.

### Fixed
- **Deploying no longer breaks the running console.** The new console is staged beside the live one and swapped in at the restart. Before, the pages lost their styling until the restart.

## 2026.11.3 (2026-11-09): Commands survive a network switch

### Fixed
- **A command sent while a device was switching networks stayed "Sent" forever.**
  - If the device reconnected before the server noticed its old connection was gone, a command sent on the old connection was never delivered again. Seen with a Refresh sent while the iMac moved from Wi-Fi to cable.
  - The server now re-sends any command still marked sent whenever an agent connects.
  - The agent recognises commands it already has, so nothing runs twice.
  - Server-only fix: agents don't need reinstalling.

## 2026.11.2 (2026-11-09): Starts at boot; agents recover quickly after switching networks

### Added
- **BEACON starts at boot on the office Mac Mini** (`deploy/macos`, `make deploy-mac`). Postgres, the API server, the console and Caddy run as launchd daemons that start without a login and restart if they crash. This also keeps the IP certificate renewing.

### Fixed
- **Agents reconnect within about 40 seconds after a device changes networks** (cable to Wi-Fi, office to home).
  - The agent now pings the server every 30 seconds and drops a connection that doesn't answer within 10 seconds.
  - Before, a connection that died silently was only noticed when the operating system gave up on it, which takes minutes. The device showed Offline until then.
  - Only agents installed from this release have the fix.

### Deployment (office FortiGate, not in the repo)
- **Office Wi-Fi (192.168.131.x) can reach `https://122.49.212.51`.**
  - It needs a Wi-Fi → port1 policy with destination VIP `UEM-HTTPS-ALL` and NAT, like the wired LAN's policy 39.
  - Without it, devices on Wi-Fi could open `https://192.168.130.7` but their agents couldn't connect, so they showed Offline.

## 2026.11.1 (2026-11-07): BEACON rebrand

The console is renamed **BEACON** (Business Endpoint Authorization, Configuration and Oversight Network) and
restyled in the company colors.

### Changed
- **New look:**
  - the company logo and teal palette;
  - Neon Jade (#83FD80) used as a signal color;
  - the Plus Jakarta Sans font;
  - a dark icon rail with a collapse control at the bottom;
  - a rounded frame with a top bar, user menu and live indicator;
  - outlined cards, with a 1px #2A3B43 border in dark mode;
  - small transitions between pages.
- **Dashboard:**
  - headline numbers beside a device search box;
  - devices per OS shown as horizontal online/offline bars, each linking to the filtered device list;
  - a "Failing compliance checks" list replaces the compliance donut.
- **Tables** are about 20% denser across the console.
- The devices page accepts `?q=` and `?os=` in the URL.

### Added
- `/api/dashboard` returns `by_os[].online` and `failing_rules` (see `docs/API.md`).

## 2026.11.0 (2026-11-06): Monitoring devices outside the office

Devices now report to Sentinel from anywhere, not just the office network.

### Added
- **Agents move to a new server address on their own** (`60f25a5`).
  - The server announces **Settings → Public server URL** in the agent policy.
  - The agent checks the new address (health check, then a real connection with its credentials) and only
    saves it once that connection works.
  - If the address is wrong or unreachable, the agent keeps its current one and retries after 10 minutes.
  - Future moves, such as to a DNS name or a cloud server, are a Settings change; no reinstall is needed.
- **Calendar versioning** for agent builds (this release), with `make version` and `make release`.

### Changed
- `deploy/Caddyfile` upstreams are configurable (`UEM_SERVER_UPSTREAM`, `UEM_WEB_UPSTREAM`), so Caddy can run
  directly on a host instead of in Docker.

### Deployment (office Mac Mini, not in the repo)
- **Public address `https://122.49.212.51`**, with a FortiGate port forward of 122.49.212.51:443 to the Mac
  Mini (192.168.130.7:443).
  - It uses a separate public IP from the office block because 122.49.212.50 is fully forwarded to the
    media server.
  - **Hairpin NAT** lets office devices use the same address, through one VIP on interface "any" and a
    port1 → port1 policy with NAT.
- **Caddy** serves HTTPS with a short-lived Let's Encrypt certificate for the IP address, renewed
  automatically and validated over port 443 (port 80 is not forwarded).
  - This is temporary: a permanent or cloud setup should use a DNS name.
- The server runs with sign-up disabled, secure cookies, and trusted proxy headers.
- The console runs as a production build behind Caddy.
- **All 4 devices were reinstalled** and connect through the public address.
  - The iMac was tested on a phone hotspot, including a remote lock.

### Known open items
- Windows PowerShell 5.1 needs TLS 1.2 enabled for the HTTPS install command. The generated command doesn't
  do this yet.
- If an agent can't reach its current address, it doesn't try the announced one. This matters only for
  laptops, if the hairpin NAT ever breaks.

## 2026.10.2 (2026-10-29): Application usage tracking

Answers the IT audit question "is a subscribed product actually being used, and by whom?"

### Added
- **Application usage tracking** (`3d7697c`). Opt-in per organization in **Settings**, off by default, and
  audit-logged when changed.
  - Agents record which installed apps each user runs (**open time**), sampled once a minute.
  - New **Usage** tab on the device page, a **Last used** column in the Software tab, and a fleet-wide
    **App usage** page.
  - The **Not used in [period]** filter finds installed third-party apps nobody has used, i.e. licenses
    that could be reclaimed.
  - CSV exports for device and fleet usage. Data is kept for 400 days.
- **Active usage time** (`1221b80`): time an app is in front *and* the user is typing or using the mouse.
  - It is measured by a small helper the agent starts in each user session (the macOS console user;
    Windows console and Remote Desktop sessions). The helper reads only the front app and the input idle
    timer: never keystrokes, window titles or screen contents.
  - The idle threshold is configurable in Settings, from 1 to 15 minutes (default 2). Video playback
    without input stops counting once the threshold passes.
  - A **By app / By app and user** view on both usage pages shows total active hours per app across users,
    and how many devices each app is used on versus installed on.
  - Open time is still shown next to active time.
- **In-place agent upgrades**: re-running the install command on an enrolled device now upgrades the agent
  and keeps its device record. Before, it enrolled a duplicate device and then failed.

### Fixed
- Active usage on **macOS 13 (Ventura)** (`7819c0c`). Its `lsappinfo` prints the front app as
  `"LSBundlePath"="…"`, which wasn't recognised, so no active time was recorded. Found by running the
  probe on the ITSD iMac. The agent now also logs a warning when the probe can't see the front app,
  instead of silently recording zero.

### Changed
- The Export CSV buttons share one `ExportLink` component, and list pages share the `useDebounced` hook.
- README and `docs/API.md` cover the new endpoints, settings and limitations, as well as the
  2026-10-28 features below.

### Verified
- macOS: active time is recording on ITSD iMac (macOS 13, agent `7819c0c`) and ITSD Mac Mini M4 (macOS 27).
- New unit tests cover the macOS probe output (both formats), the idle threshold and sleep gaps, and
  process-to-app mapping. API integration tests cover usage on/off, by-app totals across users,
  installed-on counts, CSV columns and the idle-threshold limits.

### Known open items
- **Windows active time has not been confirmed yet.** Sprout Server Office reports open time but no active
  time so far. Either nobody was using it, or the Windows helper doesn't work yet. It also still runs an
  older agent and needs the installer re-run.
- Windows service accounts (e.g. `QBDataServiceUser28`) are counted as users in open time.
- Agents still don't update themselves: re-run the install command to upgrade.

## 2026.10.1 (2026-10-28): Software insights and reports (`b66694a`)

### Added
- Installed apps labelled **System** or **Third-party**, with a filter in the Software tab.
- **Gambling app and game flagging** from a built-in catalog: badges, a warning banner, and
  `software.gambling` / `software.games` compliance fields with a ready-made rule that raises alerts.
- **CSV reports**: the device list (respects filters) and a device's installed software.

## 2026.10.0 (2026-10-27): First version (`70a1923`)

The Go server, the cross-platform agent (Windows, macOS, Linux) and the web console: inventory, compliance
rules and alerts, remote commands and scripts, groups, scheduled tasks, audit log and webhooks.
