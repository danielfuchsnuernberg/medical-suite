# ARCHITECTURE — REACH Medical Suite

**Target design: APPROVED by Danny, 27 Nov 2026 (Stage 5 GO).** What was actually built is in **“As built”** below (28 Nov 2026); where the two differ (folder grouping, record names), “As built” is right. Shown visually on https://claude.ai/artifact/CDkrByh9ypq4YXu4sN7vBj (source `docs/stage5/medical-suite-blueprint.html`; answers in its `stage5` collection). Follows the REACH Core data rules (`../reach/CORE-DATA.md`, R1–R13). The June prototype as found is described further down, as a reference.

## Layers
```
Screens       apps/desktop      React (.jsx), the June screens; draw only what the rules return; plain text only (B4)
   ↓ ask / ↑ answer
Rules         packages/core     TypeScript, no screen code; one small function per Master Checklist rule, each with a unit test
   ↓ save / read
Store door    packages/store    the only way to stored data (R7): every change is a message with its own ID (R8),
                                writes the records + the log entry (R9), shows a failed save (B22), migrates, never re-seeds (B3)
   ↓
This computer IndexedDB         full copy per computer; opens offline (F3); offline changes wait in the outbox
Shared server later             REACH SD2 / EDP Q44, not decided; added behind the same door
```

## Folders
```
medical-suite/
├── PLAN.md CHECKLIST.md ARCHITECTURE.md DECISIONS.md BUGS.md AUDIT.md CHANGELOG.md HANDOVER.md CLAUDE.md
├── package.json                 npm workspaces (same set-up as EDP)
├── packages/core/src/
│   ├── reachCore/   ids (crypto.randomUUID), stamps, change message, dates (Moment in UTC / CalendarDate), backup shape
│   ├── access/      levels View / Work / Manage (Q20), doctor approval rights (Q16, ✕ removal), 24-hour delete (Q38)
│   ├── inventory/   items (catalogue keeper, R2), locations, lines, restock / dispense / move, readiness (B1, B25, B10), filters, CSV
│   ├── counts/      drafts, save summary, two-count rule (F3.5)
│   ├── stockTakes/  freeze, then vs now
│   ├── register/    balance, take out (PIN / request / emergency), approve, refuse, correction, receive
│   ├── people/      people list in the Core shape, training, month-safe expiry (B26)
│   ├── settings/    country settings (R12), in-use checks (B21), rename rules (B24 part)
│   ├── log/         activity log entries in the REACH shape (R9)
│   └── importExport/ backup in the REACH shape (R10), refuse rules (B15), Excel check (B6)
├── packages/store/src/          door, localDb (IndexedDB via idb), outbox, migrate, sync (server adapter, later)
├── apps/desktop/
│   ├── electron/                main.js (window, menu, single instance), preload.js (no Node access for the screens)
│   └── src/  styles/tokens.css (June tokens), components/ (building blocks), screens/, state/
├── tests/unit/                  Vitest, one file per core module
├── tests/app/                   Playwright driving the Electron program, one test per Master Checklist line
├── docs/                        stage pages
└── data/                        real data on this Mac only, git-ignored (R11)
```

## Data (every record carries the Core stamps, R4)
Stamps: `id` (hidden random) · `createdAt` / `createdBy` · `changedAt` / `changedBy` · `country` · `state` (Active | Archived). Moments in UTC, calendar dates as plain `YYYY-MM-DD` (R6, B13). Records point by ID (R5); stock takes freeze names as on the day.

| Record | Fields |
|---|---|
| Item | itemNo (readable), name, category, unit, controlled |
| Location | name, kind (store / bag) |
| StockLine | itemId, locationId, qty (whole), required (or reorder level, or null), lot, expiry (CalendarDate) |
| Movement | lineId, kind (restock / dispense / move / edit), change or from → to, at, by, messageId |
| Count | lineId, counted, was, at, by; flagged when two counts disagree |
| StockTake | label, at, by, lines [lineId, frozen item and location names, qty]; never changed |
| RegisterLine | itemId, kind (in / out / correction), qty, reason, by, witnessId, doctorId, how (pin / remote / self / after), status (waiting / booked / emergency / refused), corrects |
| ApprovalRight | personId, givenBy, removedBy |
| Person | staffNo, name, job, email, office (REACH six), level (View / Work / Manage), department |
| Course, Training | course: name, validMonths · training: personId, courseId, status, done, expires (CalendarDates) |
| Settings | baseName, country, timeZone, dateStyle, shiftTimes, departments, categories |
| LogEntry | who, recordType, recordId, what, from, to, at, app = "MD"; never deleted |
| Change (message) | messageId, at, by, app, recordType, recordId, op, data; counted once |

## When two computers change the same thing
| Change | Rule |
|---|---|
| Restock, dispense, move | both count (deltas are added) |
| Count | later count used, both kept, flagged (F3.5) |
| Register | append-only lines; balance worked out from the lines |
| Edit of the same field | later edit used; the earlier one stays in the log, old → new |

## The program
Electron (one Chromium engine on Mac and Windows: what is tested is what runs; opens offline). electron-builder makes the Mac and Windows installers. Rejected: Tauri (Safari engine on Mac, Edge engine on Windows, so screens can differ; needs Rust on this Mac); an installable web page (Q4: "a real app, not a web page"; REACH SD8). Mac signing needs an Apple "Developer ID Application" certificate (Danny, Stage 9); Windows shows an "unknown publisher" warning without a paid certificate.

## Dependencies (pinned to EDP's versions where EDP has them; checked 27 Nov 2026)
| Tool | Version | Note |
|---|---|---|
| React / react-dom | 18.3.1 | same as EDP |
| Vite | 5.4.21 | same as EDP |
| @vitejs/plugin-react | 4.7.0 | same as EDP |
| TypeScript | 5.9.3 | same as EDP |
| Vitest | 3.2.4 | same as EDP |
| @playwright/test | 1.65 | same as EDP; drives Electron |
| electron | 45.5.0 | newest on 27 Nov; pinned exactly at install |
| electron-builder | 26.18.0 | installers |
| idb | 8.0.4 | IndexedDB access |

## Depends on (not decided in this project)
1. **Server location** (REACH SD2 / EDP Q44): release 1 can't go to the nurses before it. To raise in the REACH chat.
2. **Shared REACH Core code**: written here in `packages/core/src/reachCore/`, kept separate to move into a shared package later (R13).
3. **Accounts** (REACH SD1 / EDP F61): until the server, sign-in uses this app's people list with a password per person on each computer, behind the same door.

---

# As built — release 1 (Stage 9, 28 Nov 2026)

What the code really is after Stages 6–8. Where it differs from the target above, this section is right. The layers, the store door, the two-computer rules and the dependencies above are as built (plus electron-builder now set up, B60).

## Folders
```
medical-suite/
├── PLAN.md CHECKLIST.md ARCHITECTURE.md DECISIONS.md BUGS.md AUDIT.md CHANGELOG.md HANDOVER.md CLAUDE.md
├── package.json            npm workspaces; vitest.config.mjs, playwright.config.js
├── packages/core/src/      rules only, TypeScript, no screens, no storage
│   ├── reachCore/          ids (random UUID), stamps, change messages, dates (Moment / CalendarDate), readable numbers (B62)
│   ├── access/             levels.ts (View/Work/Manage), password.ts, doctors.ts (profession, medical code, doctors' list,
│   │                       Head Doctor), staff.ts (offices, email, counts), training.ts (status, month-safe expiry)
│   ├── inventory/          readiness.ts (stock status, verdicts, filters, CSV), lines.ts (amounts, names, move),
│   │                       stockTake.ts (then vs now), register.ts (ledger, balance, witness, PIN rules)
│   ├── settings/lists.ts   departments, categories, courses, bags, countries, base settings, program name
│   ├── importExport/       xlsx.ts (reads .xlsx, no library), stockList.ts (the check), loadPlan.ts (what loads where)
│   ├── search/, shell/     search across staff and stock; the menu
│   └── demo/seed.ts        DEMO data (R11), the first-run data only
├── packages/store/src/     the store door and the stores that check every rule where it is saved
│   ├── door.ts             one way in and out (R7): messages, outbox, sync, migrations, restore by setting back (Q32 = B)
│   ├── fold.ts, log.ts     records and the activity log worked out from the messages; frozen records (F11.1, F12.8)
│   ├── backend.ts, idbBackend.ts, transport.ts   memory / IndexedDB storage; the stand-in server for tests
│   └── accounts.ts settingsStore.ts inventoryStore.ts registerStore.ts trainingStore.ts backup.ts backupStore.ts
├── packages/*/test/        unit tests (Vitest), one file per area, plus stage7/stage8 for the fixed bugs
├── apps/desktop/
│   ├── electron/           main.cjs (window, backups folder, downloads), preload.cjs (only backups list/save/read)
│   ├── src/screens/        Home, Overview, StockList, ItemPage, Count, StockTakes, Register, Staff, Activity,
│   │                       Settings (+ BackupImport), SignIn (sign-in, set-up, own password, medical code), Placeholder
│   ├── src/components/     Dialog, AdjustDialog, Sidebar, SearchBox, SyncLight, Banners, Toasts, ExpiryBadge, Icon
│   ├── src/state/          useDoor (opens the door; test controls), useToday, saveGuard (one click saves once, B37),
│   │                       appName (the name from Settings, B61)
│   ├── src/styles/         tokens.css (June tokens), app.css
│   └── package.json        installers: electron-builder settings; output in release/ (git-ignored)
├── tests/app/              Playwright driving the real program: one or more tests per Master Checklist line
└── docs/                   stage pages (stage3–stage8), reach-notes.md (for the REACH chat), foundation/, stocktake/
```

## Records (as stored; every one with the Core stamps, R4)
| recordType | Fields | Notes |
|---|---|---|
| settings (id "base") | programName, baseName, country, timeZone, dateStyle, dayShift, nightShift | F5; B61 |
| country | code, name, timeZone | added by Management (B59); two are built in |
| department, category, course, location | name (course: validMonths; location: kind store / bag) | F5 lists; bags are locations of kind bag |
| item | itemNo, name, categoryId, unit, controlled, controlledNote | catalogue keeper (R2) |
| line | itemId, locationId, qty, required, lot, expiry, lastCountAt, lastCountBy | stock in one place |
| person | staffNo, name, job, level, departmentId, office, email, profession, medicalCode, cdRight, headDoctor | cdRight and headDoctor are this app's rights (reach-notes) |
| training | personId, courseId, status (required / in progress / done), completedOn, expires | F15 |
| stocktake | name, lines [lineId, frozen names, qty, …] | frozen: never changed |
| cdline | itemId, kind (opening / in / out / moved / correction), qty, lineId, witness, reason, how, doctor, askedDoctor, ref | frozen; the register |
| cddecision | cdlineId, decision (approve / refuse / query), note | frozen |
| importwait | the Excel row waiting for the Head Doctor | F13.6 |
| event | what, personId, … | log-only facts (set-up, one-time password, imports, restores, PIN pauses, lockout repair) |

Message ops: create, set, delta (movements add up), count (later count used, disagreements flagged), archive, restore, delete (only a mistake within 24 hours; never for frozen types or events).

## How to build, run and test
| What | Command (from the repo folder) |
|---|---|
| Unit tests | `npx vitest run` |
| Program tests | `npm run test:app` (builds, then Playwright drives Electron in test mode) |
| Run the program from source | `npm start` |
| Mac installer | `npm run dist:mac -w apps/desktop` → `apps/desktop/release/REACH Medical Suite-0.1.0(-arm64).dmg` |
| Windows installer | `npm run dist:win -w apps/desktop` → `apps/desktop/release/REACH Medical Suite Setup 0.1.0.exe` |

Installers are unsigned until Danny makes a Developer ID certificate; both use Electron's default icon.

---

# MD5 Medical Library — APPROVED (Stage 6 GO, 9 Dec 2026; Q120 = A)

**As built (Stage 7, 9 Dec):** as below, except printing: page pictures with the footer from a hidden window, no pdf-lib (awaiting Danny, DECISIONS.md). New: `state/useLibrary.js`, `components/library/pdf.js`, `textWorker.js`.

Built into the program as it is today (0.3.11), on its existing layers. Shown on the Stage 6 page (source `docs/md5/stage6-ui-architecture.html`). Every line of the MD5 Master Checklist (CHECKLIST.md, 50 lines) maps to a place below.

## Layers (what is new)
```
Screens      apps/desktop/src/screens/Library.jsx + components/library/*   list · columns · tiles · pane · dialogs
   ↓ ask / ↑ answer
Rules        packages/core/src/library/          folders, editions, check-by, rights, kinds, patient check, search text
   ↓ save / read                                   ↓ file bytes
Store door   packages/store/src/libraryStore.ts   File shelf  electron/library.cjs (main process, the only file access)
   ↓ records as change messages (as today)          ↓ the files themselves, named by their fingerprint (SHA-256)
This computer IndexedDB (records)                   userData/library/files/<sha256>  (read-only copies)
Shared folder <share>/mac-….changes (as today)      <share>/library/<sha256>         (written once, checked on every read)
```
File bytes never go into change messages (those stay small, under the 1,000,000-character limit). A record only names the file by its fingerprint, so the same file is never stored twice and a damaged copy is noticed.

## Records (new types, added to incoming.ts TYPES; FORMAT goes up by one so older versions wait)
| recordType | Fields | Rules |
|---|---|---|
| libfolder | name, parentId (none = top) | any depth; a folder can't move into itself; archive / bring back |
| libitem | folderId, name, kind (file / link), url (links: https only), ownerId, checkBy (CalendarDate or none), source, licence, pinned, pinOrder | Work changes own (ownerId), Manage anyone's; pin = Manage; checkBy suggested 3 years out when added, and moved 3 years on by a new edition |
| libedition | itemId, basedOn (edition id), hash, size, ext, mime, note (what changed), at, by | **frozen** (never changed); current = newest; “bring back” = a new edition with the old file's hash |
| libextra | editionId, pdfHash (PDF copy), textHash (words for search) | **frozen**; first one wins, so two Macs making a copy at once is harmless |
| libstar | personId, itemId | a person's own; un-star = archive |

**Two computers at once:** folders and items as today (later edit wins, the log keeps both). Two new editions made on the same edition (same basedOn): both kept, ordered by time, the newest is current, and Manage gets a Home note; never a second file. The edition number follows that order, so only in this rare case can a number move up by one (the note says so).

## The file shelf (main process, `electron/library.cjs`; the screens still have no file access)
| Call (preload `window.md.library`) | Does |
|---|---|
| add(from picker or drop) | checks the kind by its first bytes (not the name), refuses programs and scripts, hashes, copies into the shelf (read-only) and into `<share>/library/` (temp name, then rename) |
| has / fetch(hash) | fetch copies from the shared folder into the shelf and checks the fingerprint; iCloud placeholders are downloaded first (`brctl download`, as for the change files) |
| open(hash, name) | copies to a private temp folder under its real name, then opens it in its own app; allowed kinds only |
| saveCopy(hash, name) | Save dialog |
| print(hash, footer, superseded) | stamps “Uncontrolled when printed · printed <date> · Edition N” (and “Superseded”) on every page with pdf-lib, then prints from a hidden window with scripts off (the register's print path) |
| makePdf(hash, ext) | Mac only: Pages, Numbers or Keynote export a PDF copy (they open Word, Excel and PowerPoint files too); macOS asks once to allow it |
| `libfile://<hash>` | read-only protocol so the screen can show photos, videos and PDFs from the shelf (CSP gains `libfile:` for img, media and the PDF reader) |

**Which files are kept where:** every computer keeps every current file, except videos over 200 MB, which are fetched when first opened (or with “Keep on this computer”, a per-computer setting, not shared). Fetching runs after each sync, two files at a time. Signing out removes nothing. Each computer also puts back any file the shared folder lost (self-repair), so the files are in at least three places. The weekly backup holds the records (small); the files live on every computer and in the shared folder. The shared folder's size counts against the iCloud storage of whoever owns it; Settings shows the Library's size.

## PDF copies and the words inside files (search)
- **PDF copy:** made on a Mac for Pages, Keynote, Numbers, Word, Excel and PowerPoint files (by Pages / Numbers / Keynote, free on every Mac). A file added on Windows waits until the next Mac syncs and makes it. With a PDF copy every computer can preview, search and print it with the footer. If no copy can be made, the file is still added; the pane says “No preview: open it in its own app” and Print says why it is greyed.
- **Words for search:** read in the screen's own sandbox (a Web Worker, no file or network access), with limits (time, 200 MB unpacked, 2 MB of words): PDFs with pdf.js; Word, Excel and PowerPoint from their XML; Apple files from their PDF copy; photos and videos by name only. The words are saved once as a small shared file (textHash), so no other computer reads the file again.
- **Search:** `core/search` gains a Library source (name, kind, date, words inside, with the line found). On the Library screen the top-bar box searches the Library (Q97: one box); elsewhere its drop-down gets a Library group. Scope: whole Library or this folder; recent searches kept per computer.

## Rights (packages/core/src/access/levels.ts + library rules)
New actions: `libraryView` (View), `libraryAdd` (Work), `libraryChangeOwn` (Work, own files), `libraryChangeAny`, `libraryPin`, `librarySeeArchived`, `libraryBringBack` (Manage); delete for good = the existing 24-hour mistake rule (Manage). The menu entry shows for medical departments and Management only. Every greyed button gets its reason next to it (`.lockm`, as today).

## Screens and parts (apps/desktop/src)
`screens/Library.jsx` · `components/library/`: `LibraryToolbar` (path, view switch, sort, Add files, New folder), `ListView`, `ColumnsView`, `TilesView` (size slider), `FilePane` (preview, facts, editions), `AddDialog`, `EditionDialog`, `CheckByDialog`, `ArchiveDialog`, `PinnedShelf` (in the menu), `KindIcon`. Home gains two notices for Manage (“N files due for a check”, yellow, stays; “Two new editions at once”, blue, closable). Menu (`core/shell/menu.ts`): “Library” (F20) right after Patient Archive and Roster.

## Security (SECURITY.md gates touched)
Gate 4 input: kind by first bytes; an allow-list of kinds; programs, scripts, disk images and installers refused; zip limits; PDFs read with pdf.js scripting off (`isEvalSupported:false`), in the sandbox. Gate 1: rights checked in the store, not only on screen. Gate 7: two new borrowed parts, pinned exactly. Gate 8: a file whose fingerprint doesn't match is refused and fetched again. Gate 15: three places per file, self-repair. Gate 19: patient files are stopped (Q120).

## Dependencies (new)
| Part | Version | Why | Rejected |
|---|---|---|---|
| pdfjs-dist (Mozilla, Firefox's own PDF reader) | 6.5.438 (1 Nov 2026) | shows PDFs inside the pane with the Superseded stamp; reads their words | Chromium's built-in PDF viewer: needs plugins turned on and can't take the stamp or give the words |
| pdf-lib | 1.17.1 | stamps the print footer on every page, keeps the text sharp | printing page pictures from pdf.js: blurry and large |
| (none) Office files | — | Word/Excel/PowerPoint words read with the program's own zip reader (as xlsx.ts) | LibreOffice for conversion: about 300 MB, not on the Macs; online converters: no internet, and files would leave REACH |

## Tests to add (Stage 7)
Unit (Vitest): `core/test/library.test.ts` (folders, editions incl. two-at-once, check-by, rights, kinds, patient check, search words), `store/test/libraryStore.test.ts` (fold, frozen types, refusals). Program (Playwright): one test per Master Checklist line, with test files made by the test (no real documents); the screen check (`layout-rules.spec.mjs`) gains the Library screen in its three views and the pane, at 1470, 1240 and 900 px.

---

# The June prototype, as found (26 Nov 2026) — reference only

This describes the prototype **as it is**. The target architecture is Stage 5 and comes after the Q&A.

### Tech
- **One file:** `index.html`, 1,641 lines and 368,540 bytes. It holds CSS (lines 7–220), HTML (221–258) and vanilla JavaScript (260–1639).
- **No framework, no build step, no dependencies, no server.** It runs in any modern browser.
- **Hosting:** GitHub Pages from the `main` branch of the public repo `danielfuchsnuernberg/medical-suite`.
- **Not a PWA:** no manifest, no service worker (both return 404 on the live site). It only works offline while the tab is already open.
- **Look:** design tokens in `:root` (indigo accent `#4F46E5`, Inter or system font). Mirror of `docs/foundation/tokens.css`. Light mode only.

### Folder layout (June, gone since 26 Nov)
```
medical-suite/
├── index.html            the whole app (incl. built-in real data, see B9)
├── docs/foundation/      prototype design notes: data model, tokens.css, style guide, style demo
├── CLAUDE.md + the 8 rule-book files
└── .gitignore            keeps data/, spreadsheets, CSV, backups, secrets and build output out
```

### Data — where it lives
| Where | What | Size / count |
|---|---|---|
| Inside `index.html` (`seed()`, lines 348–384) | the start data: 5 staff, 6 courses, 8 bags, 14 categories, **784 item types, 902 stock lines** | lines 378–379 are 88 KB and 157 KB |
| Browser `localStorage`, key `medsuite.store` | the live data after first open: everything above plus every change | 251,187 characters right after the first load |
| Each browser and device separately | there is **no sync**: Safari, the Dock web app, Chrome and an iPad each hold their own copy | — |
| Backup file (Settings › Export) | `medical-suite-backup-YYYY-MM-DD.json`, the whole store | — |
| CSV export (Inventory › Export CSV) | `inventory-<location>-<date>.csv` | — |
| Source spreadsheets (iCloud, outside Git) | `Stock Take 2026.xlsx`, `Medevac Bag Check List.xlsx` | — |

### Data model (as built)
```
STORE = {
  schemaVersion: 1, dataVersion: 6,
  personnel[]        { id PR-…, title, firstName, lastName, jobRole, department, accessRole Staff|Manager|Admin,
                       dutyStatus, lifecycle Active|Archived, email, phone, startDate, licenseRef, trainingRecords[] }
  courseTypes[]      { id CT-…, name, category, validityMonths, mandatoryFor[] }
  departments[]      string
  itemTypes[]        { id IT-…, name, category, defaultUnit, lifecycle }               ← "what it is"
  stockLines[]       { id SL-…, itemTypeId, location 'Store'|BG-…, quantity, parLevel, ← "how many, where"
                       lotNumber, expiryDate, compartment, lifecycle }
  bags[]             { id BG-…, name, lifecycle }                                       ← the stock locations
  inventoryCategories[] string
  stockSnapshots[]   { id SS-…, takenAt, takenBy, label, lines[ {stockLineId, name, location, quantity, par, expiry} ] }
  activityLog[]      { id, timestamp, actorId, tool, action, targetType, targetId, detail, summary }
  settings {}
}
```
- One **item type** can have several **stock lines** (one per location, or per lot).
- Derived, not stored: stock status (Out / Low / In), expiry status (Expired / Soon ≤ 60 days / OK), bag readiness.

### Key functions
| Function | Line | Does |
|---|---|---|
| `Persist.load/save` | 294 | localStorage read/write |
| `seed()` / boot | 348 / 387 | builds start data; **re-seeds if `dataVersion` differs (B3)** |
| `migrate(d)` | 305 | fills in missing arrays |
| `can(cap)` / `PERMISSIONS` | 320–330 | role gating (Inventory is flat: every role can do everything) |
| `stockStatus`, `lineExpiry`, `bagReadiness` | 437, 450, 1050 | the derived statuses |
| `adjustStock(lineId, delta)` | 1489 | restock and dispense from the UI |
| `applyDispense({stockLineId, qty, actorId})` | 1501 | the planned Dispatch/EDP entry point (no caller yet) |
| `saveCounts`, `openSnapshotForm` | 1078, 1554 | count stock, freeze a stock take |
| `exportData` / `importData` | 479 / 486 | JSON backup |
| `logActivity` | 468 | appends to the activity log |

### Screens
Home · Personnel (directory → profile) · Inventory (Overview | By location → item page; Stock takes → stock take detail) · Activity Log · Settings · placeholders: Patient Archive, Roster, Calendar, Library, Dispatch.


---

# MD9 MedFieldNote (iPhone and iPad app) — architecture (Stage 6, APPROVED by Danny 12 Dec 2026, chat 1.0 Dictionary (MD9))

Built from PLAN.md → "MD9" (brief, Q1–Q11, D1–D6, F1–F13) and the locked Master Checklist in CHECKLIST.md. Alternatives are in DECISIONS.md (M1–M10); the connections are in CONTRACTS.md.

## Shape
One app, no server, no accounts. Her notes live in a database on the device and are copied between her own devices by her private iCloud.
```
SwiftUI screens  →  Repository (the only door to the data)  →  SwiftData store  ⇄  her private iCloud (CloudKit, Apple's side)
       ↓                    ↓
 Design tokens        FieldNoteCore (Swift package, plain logic, tested on the Mac in seconds):
                      CSV reader/writer · Search (fold case and accents, rank) · Validation (names, limits) · Dedupe
```
- **Device-only settings** (not in iCloud): Appearance, recent searches per category, "notice shown" flag, in UserDefaults.
- **Device-only draft** (F3.7, added 12 Dec 2026): `row-draft.json` in Application Support: category, row and the changed cells of the open row form; protected like the store, excluded from backup.
- **Network use by the app itself: none.** iCloud syncing is done by the system. The privacy policy and the contact address open outside the app (Safari, Mail).

## Folders (new, inside this repo; the repo is public, so no real notes ever)
```
apps/fieldnote/
  MedFieldNote.xcodeproj
  MedFieldNote/                 the app target
    App/                        entry point, ModelContainer, appearance
    Model/                      SwiftData classes: Category, Column, Row, Cell
    Store/                      Repository, Trash (30 days), Dedupe on launch and on remote change
    Features/                   Categories · Category (list, search) · Card · EditRow · EditCategory (columns, preview)
                                · FirstSearch · Settings · Import · Export · RecentlyDeleted · Notice · About
    DesignSystem/               tokens, button styles, row, search bar, states (empty, loading, error)
    Resources/                  Assets (app icon, colours for light and dark), Info.plist, entitlements
  Packages/FieldNoteCore/       Sources/ (CSV, Search, Validation, Dedupe) · Tests/ (unit and attack tests)
  UITests/                      screen check (photographs and measures), click-logic walkthroughs
  Fixtures/                     MADE-UP test data only (a file shaped like her three sheets, no real text)
  init.sh                       builds, runs the unit tests, launches in a simulator, runs the smoke check
```
Bundle id `com.danielfuchs.medfieldnote` (approved 12 Dec 2026), team `AT2R24XRL4`, iCloud container `iCloud.com.danielfuchs.medfieldnote`.

## Data model (built to what iCloud sync allows: every field has a default or is optional, no unique rules, links optional with inverse, no "deny" delete; the live layout can only grow after release, so it is planned once)
| Type | Fields |
|---|---|
| Category | `id: UUID`, `name`, `sortOrder: Int`, `previewColumnID: UUID?`, `deletedAt: Date?`, links: `columns`, `rows` |
| Column | `id`, `name`, `sortOrder`, `isName: Bool` (true for the first column; F2.1), `deletedAt: Date?`, links: `category`, `cells` |
| Row | `id`, `lastEdited: Date`, `deletedAt: Date?`, links: `category`, `cells` |
| Cell | `id`, `text: String`, links: `row`, `column` |
- **One record per cell** so two devices editing different columns of the same row both survive (F10.5).
- **Soft delete:** deleting sets `deletedAt`; nothing is removed. The Recently deleted list shows everything with `deletedAt`; restore clears it; a purge removes items older than 30 days (F7). A deleted column keeps its cells, so a restore brings its text back (F2.4).
- **The name of a row** is its cell in the name column. Lists are built in memory when a category opens (2,000 rows is small) and narrowed by `Search`.
- **No unique rules** (iCloud cannot enforce them): `Dedupe` merges records that share an `id` after a sync, and renames a second category with the same name to "Name (2)" (F1.3, F10.5).
- **Future fields** are added only as optional with a default (additive).

## Key signatures (Swift; names fixed now, bodies in Stage 7)
```swift
// FieldNoteCore
public func parseCSV(_ data: Data) throws -> CSVTable          // BOM, CR/LF, quoted line breaks; throws CSVError
public func writeCSV(_ table: CSVTable) -> Data                // UTF-8, quoted when needed
public func search(_ rows: [SearchRow], text: String, scope: Scope) -> [SearchHit]   // Scope: .names, .allColumns
public func normalize(_ s: String) -> String                    // fold case and accents
public enum ImportLimits { static let maxBytes = 20 * 1024 * 1024 }
// App
protocol Repository {
  func categories() -> [Category]
  func addCategory(name: String) throws -> Category
  func rename(_ c: Category, to: String) throws
  func softDelete(_ item: Trashable); func restore(_ item: Trashable); func purgeExpired(now: Date)
  func importPreview(files: [URL]) throws -> [ImportPreview]; func commit(_ p: [ImportPreview]) throws
  func exportAll() throws -> [URL]
}
```

## Dependencies
**None from outside** (Swift, SwiftUI, SwiftData, CloudKit by system, SF Symbols). Own CSV code (about 100 lines, heavily tested). Xcode 27.2, Swift 6.4, tested on iOS 26.5 simulators. Minimum iOS: **18** (Danny, 12 Dec 2026; the doctor's real iOS version still to be checked).

## Tests (how each criteria tag is proven)
U: `swift test` in FieldNoteCore plus app unit tests (seconds, no simulator). S: XCUITest screen check, five sizes, light and dark, two text sizes. X: attack tests on Import (empty, binary, 25 MB, `=cmd|`, bad encoding, quotes) and on search and names. D: real devices, needs Danny's iPhone and iPad registered on the Apple team (approved 12 Dec 2026). W: walkthrough as the doctor, by a fresh session.

## Where each applicable security gate is handled (SECURITY.md, Stage 2 list)
| Gate | Where |
|---|---|
| 1 Access (partly) | No server. Data is in her private iCloud (private CloudKit database); another Apple ID sees nothing (F10.6) |
| 2 Secrets | No keys in the app at all; secret scan before each commit; `.gitignore` for real data |
| 4 Input | `FieldNoteCore.parseCSV` is the only way in: type, size 20 MB, encoding checked; cell text is data, never run (F8.5–F8.7); name and field length limits in `Validation` |
| 5 Data protection | iOS file protection on the store; iCloud private database; no HTTP at all |
| 6 Safe settings | No sample data, debug switches or test accounts in release; Fixtures are not in the app target |
| 7 Borrowed parts | None to check; nothing added without Danny's yes |
| 8 Failing safely | Every import and sync error becomes a plain message; an import is all-or-nothing |
| 9 Logging (partly) | No analytics; the app never writes note text into any log |
| 10 Burglar test | Attack tests above, kept in the project |
| 11 Traffic limits (partly) | Import size cap; search text length cap; result list is paged by the list view |
| 15 Spare copy | iCloud plus Export; Recently deleted; a restore from both is tested and the counts compared (F9.3, F10.7) |
| 18 Builders' keys | Two-step login on the Apple developer account and GitHub (Danny's accounts); repo has no real notes |
| 19 Privacy | Privacy label "Data not collected"; policy page on Danny's existing site, `/medfieldnote/` (M11); delete all data inside the app (delete categories, then purge Recently deleted) and Export; no patient data (Q11) |
| 20 Fire drill (partly) | No server to shut off; a platform-update schedule; the 60-day TestFlight build refresh (research) |
Gates 3, 12, 13, 14, 16, 17 do not apply (no accounts, sessions, paid calls or AI); Danny confirms at Stage 9.

## Walking skeleton (first thing in Stage 7, before F1)
The thinnest slice through every layer and every outside connection: add one category and one row (SwiftUI → Repository → SwiftData), see it in iCloud on a second device, export it to CSV, import it back (FieldNoteCore), photograph the screen in light and dark, all started by `init.sh`. Danny sees it run before F1 begins.
