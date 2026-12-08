# Weekly Productivity Tracker

A personal weekly task tracker that installs on your phone. Plan tasks for each day, mark them complete, carry unfinished work forward, review weekly progress, and compare your last four weeks.

> **Build one small milestone at a time.** Keep the app runnable and test each milestone before moving on.

## Project goal

This is a single-person app. It does not need accounts, an admin area, a backend server, or a hosted database. The app saves tasks on the device using browser storage; task data is not sent to a server by the app.

The app supports a Monday–Saturday planning week:

- Show a clear "Today" screen with what to do today.
- Add, edit, complete, and delete daily tasks.
- Carry unfinished tasks forward from Monday through Friday. Keep the original day's task for history and mark each copy with its source and carry-over count.
- Do not automatically carry unfinished Saturday tasks into Sunday.
- On Sunday, show the weekly report: statistics, improvements, what was done, and what is still pending.
- On Monday, choose which pending tasks from the previous week to bring into the new week.
- Keep the last four weekly reports in a "Previous reports" screen so weeks can be compared.
- Review past days.
- Switch between light and dark with the top-right toggle; the preference is saved on this device.
- Generate constructive weekly feedback using local, rule-based logic.
- Install on Android and iPhone without the App Store or Play Store (see [Installing on your phone](#installing-on-your-phone)).

### Why there is no database or backend

A shared app (for example, students, teachers, and an admin exchanging uploads) needs a central server and a database such as MongoDB, because several people on different devices must see the same data. This app has one user on one device, so nothing needs to be shared. The device stores the data itself, and there is no REST API to build.

The app still uses built-in browser APIs:

| Browser API | Used for |
|---|---|
| `localStorage` | Saving tasks, report snapshots, and settings on the device |
| `Date` | Working out today, week boundaries, and carry-over days |
| Service worker | Opening offline and installing like an app (PWA) |
| Web app manifest | App name, icon, and full-screen launch from the home screen |
| Notification API (later, optional) | Reminders; limited on iPhone and needs extra work |

### Browser storage trade-offs

`localStorage` is simple and sufficient for a small personal tracker. It stores JSON on the current device, so data does not sync to another browser or device. Clearing the browser's site data, deleting the app, or losing the phone can erase it. The app must offer a JSON export/import backup, and it should be built early.

Storage space is not a concern: `localStorage` allows roughly 5 MB per site, and a task is a few hundred bytes, so years of history fit.

Platform notes:

- On iPhone, Safari may clear storage for websites that are not used for a while. Data for a web app opened from its home-screen icon is kept more reliably, so always open the installed icon rather than a Safari tab.
- Inside a Capacitor app, iOS can clear `localStorage` when the phone is low on space. If the Capacitor route is used, switch the storage helper to `@capacitor/preferences`. Because all storage goes through `taskStorage.js`, only that file changes.

Browser storage is not encrypted. Anyone with access to the device or browser profile may be able to view the saved tasks. Do not store passwords or highly sensitive information here. If the app later needs sync, accounts, or access from multiple devices, revisit the architecture then.

## Technology

| Area | Technology | Purpose |
|---|---|---|
| UI | React | Build the interactive app |
| Language | JavaScript (with JSDoc comments) | Write the app logic; optional `// @ts-check` lets the editor flag mistakes in key files |
| Development/build | Vite | Run the app locally and create static browser files |
| Installable app | `vite-plugin-pwa` | Add the manifest and service worker so the app installs from the home screen and works offline |
| Persistence | Browser `localStorage` (or `@capacitor/preferences` in the Capacitor build) | Save this user's tasks, report snapshots, and settings on this device |
| Tests | Vitest and Testing Library | Test task interactions and date/report rules |
| Static hosting | GitHub Pages or another static host | Serve the built app so the phone can install it; no application server required |
| Optional native wrapper | Capacitor (with Xcode for iOS, Android Studio for Android) | Build a native iPhone app or an Android APK from the same code |

There is no PostgreSQL, MongoDB, Flask backend, REST API, login system, or server-side cron job in this version.

Use Node.js 20.19+, 22.12+, or 24+ (prefer a current LTS version) and pin dependencies in the frontend package manifest and lockfile.

### Working in JavaScript

The app is written in plain JavaScript (`.js` for logic, `.jsx` for React components). JavaScript does not check data shapes before the app runs, so this project relies on three habits instead:

- **JSDoc comments** describe each data shape (for example, a task's fields) so the editor can show hints.
- **`// @ts-check`** at the top of the trickiest files (dates, carry-over, reports, snapshots, storage) lets VS Code flag many mistakes, such as a misspelled field name, without using TypeScript.
- **Runtime validation and tests**: data loaded from storage or a backup is validated, and Vitest covers the date and report rules.

The project can be converted to TypeScript later by renaming files and adding types gradually.

## Application flow

```mermaid
flowchart TD
    U[You use the app on your phone] --> UI[React screens]
    UI --> S[Task and report logic<br/>JavaScript]
    S --> R[Storage helper]
    R <--> LS[(Device storage)]
    LS --> R
    R --> S
    S --> UI
    UI --> U

    OPEN[App opens] --> CATCH[Check date and catch up<br/>eligible weekday carry-overs]
    CATCH --> SNAP[Save a snapshot for any<br/>finished week without one]
    SNAP --> R
    REPORT[Open weekly report] --> CALC[Calculate report<br/>from saved task history]
    CALC --> S
    PREV[Open previous reports] --> LAST4[Load last 4 week snapshots]
    LAST4 --> R
```

### The weekly cycle

```mermaid
flowchart LR
    W[Mon to Fri<br/>undone tasks move to next day] --> SAT[Saturday<br/>undone tasks stay]
    SAT --> SUN[Sunday<br/>weekly report]
    SUN --> MON[Next Monday<br/>choose leftovers to bring]
    MON --> W
```

In plain language:

1. You add or update a task on the Today screen.
2. JavaScript task logic validates the change and updates the saved task list through one storage helper.
3. The storage helper reads or writes device storage; the UI does not access storage directly.
4. When you reopen the app, it checks for any weekday carry-overs that should have happened while the app was closed. It avoids creating duplicate copies.
5. When you reopen the app after a week has ended, it saves a frozen snapshot of that week's report if one does not exist yet.
6. On Sunday the app opens to the weekly report, calculated from your saved task history. No server job needs to run.
7. The Previous reports screen loads the last four snapshots so you can compare weeks.

**Important:** an app like this cannot run at midnight while it is closed. Carry-over and snapshots therefore catch up the next time you open the app. Reports are generated when requested. This keeps the app server-free, but it is not a background scheduler.

## Screens

| Screen | When | Shows |
|---|---|---|
| Today | Monday–Saturday (default) | Date with previous/next arrows, progress bar ("2 of 5 done"), task list with tick circles, a "From Mon ×2" tag on carried-over tasks, and an add-task field |
| Weekly report | Sunday (default), or any time from the bottom bar | Done, pending, and completion %; a Monday–Saturday bar chart; change vs last week; best day; pending tasks with carry-over counts; rule-based feedback |
| Plan your week | First open on Monday when last week has pending tasks | Checklist of last week's pending tasks and a button such as "Add 3 to Monday" (or "Start fresh" when none are chosen) |
| Previous reports | From the report screen | The last four weeks side by side: completion % chart per week, done/pending counts, and a line such as "Up 8% vs your 4-week average" |
| Settings | From the bottom bar | Export backup, import backup, and storage status |

Navigation is a bottom bar with Today and Report. Settings is reached from an icon in the header.

## Suggested project structure

```text
productivity-tracker/
├── src/
│   ├── app/                 # App setup and routing, if needed
│   ├── components/          # Shared UI components
│   ├── features/
│   │   ├── tasks/           # Today screen and task forms
│   │   ├── planning/        # Monday "plan your week" screen
│   │   ├── reports/         # Weekly report and previous reports UI
│   │   └── settings/        # Export/import backup
│   ├── services/
│   │   ├── dates.js         # Local-date and week-boundary helpers
│   │   ├── carryOver.js     # Weekday carry-over rules
│   │   ├── reports.js       # Weekly calculations and feedback
│   │   └── snapshots.js     # Saving and pruning weekly report snapshots
│   ├── storage/
│   │   └── taskStorage.js   # The only module that reads/writes storage
│   ├── models/              # JSDoc shapes, defaults, and validators for tasks, reports, snapshots
│   └── main.jsx
├── public/
│   └── icons/               # App icons for the home screen
├── ios/                     # Created only if the Capacitor iOS route is used
├── android/                 # Created only if the Capacitor Android route is used
├── tests/
├── capacitor.config.json    # Only for the Capacitor route
├── package.json
├── vite.config.js
└── README.md
```

Keep date and task rules in small functions separate from React components. This makes the rules testable without clicking through the UI.

## Data kept on the device

All data is saved as one versioned JSON object, for example `{ "version": 1, "tasks": [...], "snapshots": [...], "meta": {...} }`, so future changes can upgrade older saved data deliberately.

A task record can contain:

- `id`: unique task identifier.
- `title` and optional `category`.
- `taskDate`: local calendar date in `YYYY-MM-DD` form.
- `isDone` and optional `completedAt`.
- `carriedOverCount`.
- `carriedFromTaskId`: the prior task's ID when this task is a carry-over copy.
- `createdAt` and `updatedAt`.

A weekly report snapshot can contain:

- `weekStart`: the week's Monday in `YYYY-MM-DD` form (one snapshot per week).
- `planned`, `completed`, `pending`, and `completionPercent`.
- `dailyResults`: per-day planned and completed counts.
- `bestDay` and `worstDay`.
- `topCategory`, when category data exists.
- `feedback`: the rule-based feedback text.
- `createdAt`.

App metadata (`meta`) can contain:

- `lastProcessedDate`: the last date carry-over was run for, so it is never repeated.
- `lastPlannedWeekStart`: the last week the Monday selection was shown for.

### Current vs previous reports

- The **current week's report** is calculated live from saved tasks. Editing a task updates it.
- A **previous week's report** is a frozen snapshot saved the first time the app opens after that week ends, so it stays an honest record of how the week finished. Editing an old task later does not change its snapshot.
- Keep the newest **four** snapshots and delete older ones. Old tasks are kept, so any week can still be recalculated if needed.

Use local calendar dates for task days; do not convert a date-only value through UTC, which can shift it to a different day. Keep date calculations in tested helper functions.

## Save changes to GitHub

The project is stored in the GitHub repository `IshaK-24/Productivity-Tracker`. Git does not upload every edit automatically: after making a set of changes, stage, commit, and push them from the project folder:

```bash
git status
git add .
git commit -m "Describe the changes"
git push
```

The `.gitignore` keeps dependencies, build output, local environment files, and machine-specific tooling out of Git. Never commit passwords, tokens, or `.env` files.

The `render.yaml` file configures a free Render Static Site. After the first push, create it once from the Render dashboard; Render then rebuilds and publishes the app automatically whenever a commit is pushed to `main`.

## Installing on your phone

An APK file only works on Android. iPhone has no equivalent file that can be downloaded and installed outside the App Store in most countries. Three routes are available.

### Option A (recommended): installable web app (PWA)

Works on Android and iPhone from the same code, with no App Store, Play Store, developer account, or Mac. Render publishes the app over HTTPS.

1. In Render, choose **New → Blueprint**, connect `IshaK-24/Productivity-Tracker`, and apply the `render.yaml` configuration. Confirm the service is a **Static Site** on the free plan.
2. Wait for the first deployment to finish, then copy the `onrender.com` URL from the Render dashboard.
3. **iPhone:** open that URL in Safari, tap **Share**, scroll down and tap **Add to Home Screen**, then tap **Add**.
4. Open Daylight from its new home-screen icon. Future pushes to `main` update the hosted app; they do not sync task data between devices.
5. **Android:** open the URL in Chrome, tap the menu, then **Install app** (or **Add to Home screen**).

The app gets its own icon, opens full screen, and works offline after its first load. Task data stays on the device where it was entered; it is not uploaded to GitHub or shared between your phone and computer.

### Option B: native iPhone app with Capacitor and Xcode

Capacitor wraps the built web app in a native iPhone app. Xcode signs it and installs it over USB.

**Needs:** a Mac (Xcode only runs on macOS), Xcode from the Mac App Store, a free Apple ID, the iPhone, and a cable.

1. Add Capacitor and the iOS project:

   ```bash
   npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/preferences
   npx cap init          # app name and an ID like com.yourname.tracker; web folder: dist
   npm run build
   npx cap add ios
   npx cap sync
   npx cap open ios
   ```

2. In Xcode, open Settings → Accounts and add the Apple ID. In the project's Signing & Capabilities tab, choose the Personal Team.
3. Plug in the iPhone and tap Trust This Computer. On iOS 16 and later, turn on Settings → Privacy & Security → Developer Mode and let the phone restart.
4. Choose the iPhone at the top of Xcode and press Run.
5. On first launch, trust the developer in Settings → General → VPN & Device Management.

After code changes: `npm run build`, `npx cap sync`, then Run in Xcode again.

**Limits of a free Apple ID:**

- The app's signature expires after 7 days and the app stops opening. Plug in and press Run again; data is kept as long as the app is installed over, not deleted first.
- Only a small number of apps (about three) can be installed this way at once.
- A paid Apple Developer account (about $99/year) makes signatures last a year and enables TestFlight.

In this build, the storage helper must use `@capacitor/preferences` instead of `localStorage` (see [Browser storage trade-offs](#browser-storage-trade-offs)).

### Option C: Android APK with Capacitor

1. `npm install @capacitor/android`, then `npx cap add android` and `npx cap sync`.
2. `npx cap open android` to open the project in Android Studio.
3. Build an APK (Build → Build APK), copy it to the phone, and allow installs from that source when prompted.

## Run the app locally

From the project directory, use Node.js 20.19+, 22.12+, or 24+:

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. Run `npm test` for the focused logic and UI tests, or `npm run build` to create the installable PWA in `dist/`. To install it on a phone, publish `dist/` to an HTTPS static host first; the local development server is for development only.

## Implementation plan

### 1. Set up the frontend

1. Scaffold a React app with Vite using the JavaScript template (`npm create vite@latest` → React → JavaScript).
2. Optionally add a `jsconfig.json` so the editor understands imports, and add `// @ts-check` at the top of the date, carry-over, report, snapshot, and storage files.
3. Confirm it runs locally and builds.
4. Add Vitest and Testing Library for focused UI and logic tests.
5. Add `.gitignore` entries for `node_modules`, build output, and local environment files.

**Check:** run the development server and build the app.

### 2. Add data shapes and storage

1. Describe the shapes of tasks, weekly reports, snapshots, and app metadata with JSDoc `@typedef` comments in `src/models/`, and write small validator functions for them. Without compile-time types, validate data when it is loaded from storage or imported from a backup file, and reject or repair anything malformed.
2. Implement `taskStorage.js` to load, save, and update the versioned JSON data. It is the only module that touches storage.
3. Handle malformed saved JSON and storage write failures explicitly; do not silently pretend a save succeeded.
4. Add JSON export/import so the user can back up and restore tasks, snapshots, and metadata.

**Check:** test saving and reloading, invalid saved data, a failed storage write, and an export/import round trip.

### 3. Build the Today screen

Create a page that lets the user:

1. See tasks for the selected date, with a progress bar.
2. Add, edit, complete/reopen, and delete tasks.
3. Navigate between dates.
4. See clear empty and error states.

Keep persistence behind the storage helper. Refreshing the page should not lose saved tasks.

**Check:** add and update tasks, refresh, and verify the saved state is restored.

### 4. Implement carry-over

1. On app startup, use `lastProcessedDate` to find dates that have not yet been processed.
2. For eligible weekdays, create next-day copies of unfinished tasks while retaining the original task for history.
3. Do not carry Saturday tasks forward automatically.
4. Link each copy to its source, increment its carry-over count, and show the "From …" tag on the Today screen.
5. Make the operation idempotent: reopening or refreshing the app must not create duplicate copies.

**Check:** cover Monday–Friday carry-over, Saturday exclusion, completed tasks, reopening the app, and multiple missed days.

### 5. Generate weekly reports

Calculate reports for Monday–Saturday, including:

- Planned, completed, and pending counts and completion percentage.
- Daily results, including days with no tasks.
- Best and worst day, with a documented tie rule.
- Pending tasks and their carry-over counts.
- Most productive category when category data is available.
- Comparison with the previous week, including empty weeks.
- Constructive rule-based feedback (for example, suggest splitting a task that moved three or more times).

Open the app on the weekly report on Sundays.

On Monday, show the Plan your week screen so the user can choose which pending tasks from the previous week to copy into the new week. Show it once per week using `lastPlannedWeekStart`. Keep the old records so history remains intact.

**Check:** test week boundaries, empty weeks, ties, percentages, previous-week comparison, Sunday default screen, and Monday task selection.

### 6. Keep and compare the last four weeks

1. On startup, for each finished week without a snapshot, calculate its report and save a snapshot keyed by `weekStart`.
2. Keep the newest four snapshots and delete older ones.
3. Build the Previous reports screen: a completion % chart across the four weeks, each week's done/pending counts, and a comparison with the four-week average.
4. Include snapshots in export/import.

**Check:** test snapshot creation after a week ends, no duplicate snapshots on reopening, pruning to four, weeks with no tasks, a missed week (app not opened), and that editing an old task does not change its snapshot.

### 7. Make it installable (PWA)

1. Add `vite-plugin-pwa` with the app name, icons, theme color, and standalone display.
2. Make sure the app opens offline after the first visit.
3. Publish the build to GitHub Pages or another static host.
4. Install on Android and iPhone as described in [Option A](#option-a-recommended-installable-web-app-pwa).

**Check:** install on both phones, open offline, and confirm saved tasks remain after closing and reopening.

### 8. Polish

1. Add the bottom bar (Today, Report) and the Settings screen with backup buttons.
2. Add accessible labels, keyboard support, and responsive styling.
3. Run tests and the production build.

**Check:** run the full testing checklist below.

### 9. Optional: native builds with Capacitor

Only if a native iPhone app or an Android APK is wanted.

1. Add Capacitor as described in [Option B](#option-b-native-iphone-app-with-capacitor-and-xcode) and [Option C](#option-c-android-apk-with-capacitor).
2. Switch `taskStorage.js` to `@capacitor/preferences` for the native builds.
3. Install on the iPhone via Xcode and/or build the Android APK.

**Check:** data survives closing the app and reinstalling over it; the 7-day free-signature reinstall keeps data.

Publishing or wrapping the app does not add a backend or sync data. Each device still has its own local saved data.

## Testing checklist

- [ ] App loads and the production build succeeds.
- [ ] Task create, edit, completion, and delete work.
- [ ] Tasks remain after refresh and after closing the installed app.
- [ ] Storage errors are shown rather than hidden.
- [ ] Export and import preserve tasks, snapshots, and metadata.
- [ ] Carry-over handles weekday rules, Saturday exclusion, and duplicate prevention.
- [ ] Reports calculate correctly for empty and populated weeks.
- [ ] The app opens on the weekly report on Sunday and on Plan your week on the first Monday open.
- [ ] Snapshots are created once per finished week, pruned to four, and not changed by later edits.
- [ ] Previous reports shows and compares the last four weeks, including empty or missed weeks.
- [ ] Date navigation and week boundaries work across month/year changes.
- [ ] The app installs from the home screen on Android and iPhone and opens offline.

## Later enhancements

Only add these if they become useful:

- Categories, priorities, more charts, and streaks.
- Reminders using notifications (limited on iPhone; needs care).
- Optional AI feedback. Sending task data to an external AI service would mean data leaves the device; explain that clearly and get the user's choice. Do not put an API secret in frontend code.
- Sync between devices. This requires a backend or a separate sync service and a deliberate privacy/authentication design; it is outside the current single-device scope.
- Publishing to the App Store or Play Store (requires paid developer accounts and review).

## Reusable project prompt

> I am building a personal, single-user productivity tracker as an installable web app (PWA). Use React, JavaScript, and Vite, with `vite-plugin-pwa`, and localStorage for persistence. There is no backend, hosted database, REST API, authentication, or scheduled server job. An optional Capacitor build may wrap the app for iPhone (via Xcode) or Android (APK); in that build, storage uses `@capacitor/preferences`.
>
> The app supports a Monday–Saturday week, a Today screen, daily task CRUD, weekday carry-over of unfinished tasks while preserving history, a Sunday weekly report, Monday selection of pending tasks from the previous week, and a Previous reports screen comparing frozen snapshots of the last four weeks. Since the app may be closed at midnight, catch up eligible carry-overs and missing snapshots safely when it next opens. Make carry-over and snapshot creation idempotent and test date boundaries.
>
> Write plain JavaScript with JSDoc comments and `// @ts-check` in logic files. Keep storage access in one helper module, keep data in a versioned JSON shape, validate loaded and imported data, handle errors explicitly, and include JSON export/import for backup. First inspect the relevant files, then implement only this milestone: [one small milestone]. Add focused tests and run the smallest relevant checks. Explain files changed, decisions, validation results, and the next small milestone.

## Notes

- This README is the project contract; update it if the architecture or behavior changes.
- Keep personal task data on the device unless the user explicitly chooses a sync feature.
- Use local calendar dates consistently and test date boundaries.
- Favor small changes with focused tests.