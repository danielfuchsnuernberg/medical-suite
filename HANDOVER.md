# HANDOVER — REACH Medical Suite

**MD9 MedFieldNote (iPhone/iPad Medical Dictionary) has its own handover: `docs/md9/HANDOVER.md`.**

## 12 Dec 2026, 11.0 Inventory: Cherry Red
- **Stage:** [Workflow B · Cherry Red — built, 0.3.17, evening pass pending]. Danny chose option B: cherry red `#B3112F` for the accent (tokens.css); danger buttons are an outline with ⚠ and words. Not committed.
- **Tested:** 19 program tests (requests, layout-rules, design-scan) pass; screens looked at (Home, item page).
- **Waiting for Danny:** look at 0.3.17; say if the shade is right (or give the official code); commit yes/no; other items as before. REACH chat: change Medical Suite from pink to cherry red in REACH-WORDS.md.

## 12 Dec 2026, handover from 10.0 Inventory to 11.0 Inventory
- **Stage:** [Workflow B · step 10 — 🟢 for B509–B515]. Latest commit 42a26ff on main, pushed. **0.3.16 installed** on Danny's Mac and in both Latest Version folders. Full pass green: 334 program tests, 2 skipped, 1128 unit tests.
- **Done:** doctor books controlled drugs alone; Delete item / Show deleted / Bring back; clearer wording; tidy rows (D4.4); controlled-drug button (B514); B509 clash notice; B511 restore note. B510 not a bug, B512 accepted. No open bugs, no open Library issues.
- **Waiting for Danny:** try 0.3.16; install on the other Mac (format 3); print one page; make GitHub private (Q58); check I-0347 and I-0348 (glucose monitor, test strip) marked controlled, probably by mistake.
- **Next step:** read his reply and act; midnight pass result in docs/test-runs.md.
- **Never commit** the changed docs/*.png test pictures.

## 11 Dec 2026, 10.0 Inventory
- **12 Dec (0.3.16 installed; full pass green: 334 program tests, 2 skipped, 1128 unit tests):** B509 clash notice, B511 restore note; B510 not a bug, B512 accepted. 0.3.15 is committed and pushed (6a86ac9). Next: Danny tries it; commit when he asks on Danny's yes.
- **Newest (0.3.15, installed on Danny's Mac and both Latest Version folders):** B514 button instead of tick box; B515 tidy rows. Next: Danny tries it; midnight pass; install on the other Mac.
- **Stage:** [Workflow B · step 10 — 🟡] **0.3.14 installed** on Danny's Mac and in both Latest Version folders, **not committed**. The other Mac needs it too (format 3).
- **Next:** Danny tries it; midnight pass; commit on his word; his Library issues.
- **Open:** B509–B512. Hidden test run: MD_TEST_HIDDEN=1 npx playwright test (after npm run build -w apps/desktop).

## Chat handover (11 Dec 2026, end of 9.0 Inventory → 10.0 Inventory)
- **Stage:** [Stage 8 — Testing — 🟡] MD5 Medical Library, plus Workflow B for Danny's new Library issues. Installed on Danny's Mac: **0.3.13** (also in iCloud › 🍍 You & Me › REACH Medical Suite-Trial › Latest Version). Pushed up to 098f00e.
- **Done in 9.0:** Library Stage 8 (5 attack rounds, B449–B478, round 5 clean) · design scan and fixes (B479–B501) · Home Library tile · 1,119 unit tests.
- **Not green:** midnight pass of 10 Dec: 329 passed, 2 failed, 2 skipped (also alone): **B502** (B420/B421, Item list columns stay put) and **B503** (design scan B, long real-like data). Not looked into yet. See BUGS.md and docs/test-runs.md.
- **Uncommitted:** BUGS.md, CHECKLIST.md, docs/test-runs.md and this handover; some docs/*.png rewritten by test runs (never commit those).
- **Waiting for Danny:** his new Library issues (he brings them in 10.0) · print one page and judge sharpness · make GitHub private (Q58).
- **Open points:** Stage 9 audit after Stage 8 (includes the PDF-copy risk noted in SECURITY-LOG.md). The rule book changed on 9–11 Dec (fresh checker signs off, click logic check, reliability check, CONTRACTS.md and SECURITY.md files): read it first.
- **Next step:** read B502/B503, take Danny's Library issues, run Workflow B for all of them together.

## What exists
**Release 1 of REACH Medical Suite (REACH code MD; Inventory is MD1) is built, tested and audited (28 Nov 2026).** It is an installed desktop program (Electron, React, TypeScript) for REACH's medical side: medication and medical supplies in the Store and the MedEvac bags, the controlled-drug register, staff and training. All 15 release-1 features (F1–F15) are in `CHECKLIST.md` › Master Feature Checklist, each line ticked with the test that proves it.

- **F1–F5 foundation:** window, menu and search; sign-in and levels (View / Work / Manage); works without internet (store door); Activity log; Settings (country, base, lists, program name).
- **F6–F13 stock:** overview, Store and bags, item page, restock / dispense / move, counting, stock takes, the controlled-drug register (doctors, witness, PIN, Head Doctor), backup, restore and the Excel check and loading.
- **F14–F15 people:** staff list and profiles, training and certificates.
- **After release 1 (28 Nov, Danny's requests A1–A6):** the Item list (F22), the teal medical look with the program's own drop-down lists, a resizable and foldable menu, Back to where you came from, the Head Doctor shown on profiles. Then: only doctors and nurses change stock (A9), and a separate real-data trial copy (A7). Still waiting: the privacy and legal plan's review (A8).
- **Not in release 1 (planned):** the roster F16 (release 2, after Danny's roster rules), EDP's "used on a case" F17, Patient Archive F18, Calendar, Medical Library and SOPs F19–F21.

It runs with DEMO data (invented people and stock, marked DEMO). The June prototype is archived (iCloud › AI Projects › REACH Inventory › Archive – June 2026 prototype), a reference only. Real source data: iCloud › AI Projects › REACH Inventory › Source data (real) — never in Git.

## How to run it
- **From source (this Mac):** in Terminal, in this folder: `npm start` (builds, then opens the program). First time: `npm_config_cache=<a scratch folder> npm install` (this Mac's `~/.npm` has root-owned files); if Electron doesn't start, `node node_modules/electron/install.js`.
- **Latest Version (Danny, 7 Dec; Q85 = A):** `apps/desktop/release/Latest Version/` holds only the newest installer, one file for every Mac (Apple chip and Intel): `REACH Medical Suite <version>.dmg`. The Mac build fills it by itself, and also the shared iCloud trial folder › `Latest Version` (found from this Mac's sharing setting, real trial › share.json; skipped when sharing isn't set up). `apps/desktop/scripts/latest.cjs`: checks the new installer holds both chips, copies it and checks the copy, then removes the older installers there, listing each by name.
- **Installers:** `DEVELOPER_DIR=/Library/Developer/CommandLineTools npm run dist:mac -w apps/desktop` → `apps/desktop/release/REACH Medical Suite <version>.dmg` (Universal, about 224 MB; its window is titled with the version), copied into Latest Version. DEVELOPER_DIR is needed until the Xcode licence is accepted (Apple's `lipo` joins the two builds). `npm run dist:win -w apps/desktop` → `REACH Medical Suite Setup 0.1.0.exe` (old). Unsigned and with Electron's default icon (see Known limits).
- **Signing in:** any DEMO person with the password **demo**. Cara Demo and Dr Ben Sample are Manage level (Settings › People and access); Anna Example and Dina Test are Work level; Finn Former is archived. Dr Ben is the DEMO doctor and Head Doctor: PIN **1234** until he sets his own, medical code DEMO-MD-0001.
- **A new, empty computer:** the first Management person sets it up (name, office, own password); everyone else gets a one-time password from Settings › People and access.

- **The real-data trial (this Mac only):** `npm run trial` in this folder, or open ~/Applications › REACH Medical Suite – real trial (it runs the last build). Its own data folder: ~/Library/Application Support/REACH Medical Suite – real trial (delete that folder to throw the trial away). First start: set yourself up as Management; then Settings › Backup and import › Check a stock list (the two files in iCloud › REACH Inventory › Source data (real)) and Load people from the June app (iCloud › REACH Inventory › Archive – June 2026 prototype › 1 Final app › medical-suite.html). Give each person a one-time password; set Professions (only doctors and nurses change stock).

- **The two trial Macs (noted 7 Dec 2026):** Danny's Mac: Apple M4 Pro. **Dr L.'s Mac: MacBook Neo, Apple A18 Pro chip, 8 GB memory, macOS Tahoe 26.6.2** (Danny's screenshot). Both have an Apple chip. From 0.3.4 on there is one installer for every Mac (Q85 = A); 0.3.3 and older came as two, and on these Macs only the `-arm64` one was right. Her installer is also in the shared iCloud trial folder › `Latest Version` (the Mac build updates it) (the program reads only its own `mac-….changes` files there, so other files don't disturb sharing); each Mac build replaces it by itself.
- **The trial on two Macs (A10, version 0.2.0):** install `apps/desktop/release/REACH Medical Suite-0.2.0-arm64.dmg` (Apple chip) or `-0.2.0.dmg` (Intel), “Open Anyway” once, then “Use real data…” on the sign-in screen. Settings › Sharing with other computers: pick the shared folder (one per Mac, the same folder). Guide: https://claude.ai/artifact/KmxewCatv5nryVCoFRzmdp. The DEMO side of the built app keeps its data in ~/Library/Application Support/@md/desktop (the same as `npm start`).

## How to test it
- **Unit tests:** `npx vitest run` → 968 tests in 119 files (7 Dec 2026: 968 pass) (rules, stores, the three permanent random testers hostile5-chaos, chaos2, chaos3), 3 Dec 2026.
- **Program tests, in the real program:** `npm run test:app` → 321 tests (8 Dec 2026: 319 pass, 2 skipped without the 143d8e6 fixture; the last one, zzz-handles, fails if a test leaves a program open) (every Master Checklist line, the Stage 7 and 8 bugs, Danny's requests A1–A10, the hostile pass B81–B115, and the installed Mac app when one is built). They run in test mode (MD_TEST=1: a stand-in server and a second "computer") with their own data folder (MD_USER_DATA), so they run even while the program is open. Never set test mode by hand.
- **Real Excel files:** Settings › Backup and import › Check a stock list. The check lists every problem; loading is refused while a row must be fixed.
- How the tests were proven able to fail (each rule broken on purpose): `CHECKLIST.md` › Stage 6–8 and `AUDIT.md`.

## 9.0 Inventory (9 Dec 2026) — Stage 8, testing the Library
- **Stage:** [Stage 8 — Testing — 🟡] five attack rounds (Opus 5.5), B449–B478 all fixed, round 5 found nothing. **Not committed.** Midnight full pass pending.
- **Tests:** 1,119 of 1,119 unit; program tests for what changed 26 of 26 on the last change.
- **Next step:** read the midnight result; then Stage 9 audit (includes the one risk noted in SECURITY-LOG.md).

## 9.0 Inventory (9 Dec 2026) — MD5 Medical Library built
- **Stage:** [Stage 7 — Execution — 🟡 IN PROGRESS] built, 49 of 51 lines proven, evening pass pending. Not installed (installed version is 0.3.11).
- **Open:** iPad (no iPad version); Windows not run. PDF copies proven with the real apps (B448, B447 fixed). Not yet proven in an installed build: the macOS permission prompt.
- **Waiting for Danny:** (1) print one page and judge sharpness (after installing); (2) make GitHub private (Q58).
- **Tell Danny:** office “Management” can only look in the Library (Q114 = A), and the first set-up person gets that office unless changed.
- **Known limits:** a PDF copy gives up after about 2 minutes if Pages, Numbers or Keynote is showing a box of its own (seen once, a spelling bubble); the file is still added and tried again at the next start; the apps stay open afterwards; a file's owner is whoever added it (it can't be handed to someone else); preview shows the first 30 pages, print at most 300; some scanned PDFs may not show; HEIC photos have no preview; the patient-file check only reads the file name; a backup restore leaves the Library as is; with many pinned files the menu scrolls in a small window; narrow layout under 1000 px.
- **Both computers need the new version** (record format 1 → 2): an older one waits for all newer changes.
- **Tests:** `npx vitest run` (997); `npx playwright test tests/app/md5-library.spec.mjs` (7).
- **Next step:** Danny's answers, then Stage 8 (Opus 5.5 invents attacks).

## Chat handover (9 Dec 2026, end of 8.0 Inventory — MD5 Medical Library)
- **Stage:** [MD5 Medical Library — Stage 6 UI/architecture — 🟢 signed off 9 Dec, GO given] → next **Stage 7, build**, on **Sonnet 5.5** (model table). Stages 1–6 all 🟢 (8–9 Dec).
- **Done in 8.0:** brief (PLAN.md › MD5), Q102–Q115 + Q120 answered, research (RESEARCH.md), explain-back, demo of the ten parts F20.1–F20.10 (all approved), **Master Checklist 51 lines** (CHECKLIST.md › “MD5 Medical Library — Master Checklist”), architecture approved (ARCHITECTURE.md › “MD5 Medical Library — APPROVED”), Library sizes (docs/design/LAYOUT-RULES.md › Library). Pages in docs/md5/ (stage2–stage6). Stage 6 page checked: 54 view × width × state combos, 0 broken labels, 0 overflow; answers read back 4 of 4. No program code touched.
- **Still missing:** everything of Stage 7–10 for MD5. Carried: Q114 (Management = View on the Library) goes to the REACH chat for reach/ACCESS.md; guideline editions and owners of protocols/forms are asked when the folders are set up.
- **Waiting for Danny:** commit the MD5 documents (RESEARCH.md, docs/md5/, PLAN/CHECKLIST/ARCHITECTURE/DECISIONS/LAYOUT-RULES edits) — yes/no; make GitHub private (Q58).
- **Decisions made (DECISIONS.md, 8–9 Dec):** Q102–Q115 (Q104 = B, rest A); built inside the app, no Microsoft/Google; files travel beside the records in `<share>/library/<sha256>`; PDF copies on a Mac by Pages/Numbers/Keynote for Apple and Office files; pdfjs-dist 6.5.438 + pdf-lib 1.17.1; Q120 = A (one tick for photos/videos + name check); Stage 6 GO.
- **Next step:** Stage 7, F20.1 (Library screen and views) first: menu entry in core/shell/menu.ts, new record types in incoming.ts (FORMAT +1), libraryStore, Library.jsx; each Master Checklist line proven by a test that can fail, in the real program.
- **Start prompt:**
  > Medical Suite, MD5 Medical Library, Stage 7 (build), GO given 9 Dec. Read HANDOVER.md (this block), CHECKLIST.md › MD5 Master Checklist (51 lines) and ARCHITECTURE.md › “MD5 Medical Library — APPROVED”.
  > Build F20.1 → F20.10 in order, touching only the files the architecture names; tests per line; day rule: only the changed tests + screen check.
  > Name this chat with the next free “N.0 Inventory” number.

## Chat handover (8 Dec 2026, end of 7.0 Inventory)
- **Stage:** [Workflow B — 🟡 B443–B446 built in 0.3.10, evening pass pending] · [MD5 Medical Library — Stage 1, brief — 🔴 open] · next chat: **8.0 Inventory**
- **Done in 7.0:** Danny's design flaws written as bugs B443–B446; page https://claude.ai/artifact/NZYnAG8i4eSJhivQsQYqXj (Q99 B, Q100 B, Q101 A). 0.3.10: even 16 px gaps; Settings and Activity full width; any doctor adds a doctor from her own line, nobody removes the Head Doctor; a doctor with no PIN sets it in the box she is in, Home reminds her. Tests (day): unit 972/972; program tests for the changed screens 97 passed, 5 updated to the new buttons and passing; new b444-b445 test passes; screen check 3/3 with two new measures. 0.3.10 built; installs when Danny quits the program.
- **Still missing:** evening full pass for 0.3.10. Nothing of 7.0 is committed (6.0's handover edits included). Known gap: an older program on the other Mac could still remove the Head Doctor's right (update both Macs together).
- **After the handover (still 7.0):** Danny: “Yes, Home should fill the window too” → 0.3.11 (Home full width; its notice no longer doubles the gap above the tiles). Screen check 3/3.
- **Waiting for Danny:** 0.3.11 installed on both Macs (8 Dec, Danny confirmed Dr L.'s) · still waiting: make GitHub private (Q58) · the Library brief (8.0).
- **Decisions made:** 8 Dec Q99 = B with a limit, Q100 = B, Q101 = A (DECISIONS.md).
- **Next step:** 8.0 starts MD5 Medical Library at Stage 1: Danny's words into PLAN.md verbatim, then what REACH already says about MD5.
- **Start prompt:** “8.0 Inventory. Read HANDOVER.md › Chat handover (8 Dec, end of 7.0) and CHECKLIST.md. Start MD5 Medical Library at Stage 1.”

## Chat handover (8 Dec 2026, end of 6.0 Inventory)
- **Stage:** [Workflow B — 🟢 B441, B426, B429 closed; 0.3.9 installed and pushed] · next chat: **7.0 Inventory**
- **Done in 6.0:** B441 question page (https://claude.ai/artifact/PmdFNFJKnmukmzwJNErmvs, Q97 A, Q98 A) → 0.3.9: one search box per screen, it empties on a screen change (4991184). B426: a test left a program open; fixed, new end-of-run check zzz-handles (e801fc5). B429 closed, not reproducible. Full pass: unit 968/968, program 319 passed 0 failed, no teardown timeout. Evening test task set up (63166ae).
- **Rule files changed (global, ~/.claude):** HOW-I-WORK.md: new **Stage 3 — Research** (10 stages now; projects past Stage 2 on 8 Dec keep old numbers), §0.11 test by day / full pass at midnight, design rules tied into Stage 6, Stage 8 and Workflow B step 7. CLAUDE.md: model table renumbered + "keep it current" rule. DESIGN-RULES.md: stage references.
- **Still missing:** cosmetic: "Staff" as tile label and list heading.
- **Waiting for Danny:** his design flaws (start of 7.0) · install 0.3.9 on Dr L.'s Mac · make GitHub private (Q58).
- **Decisions made:** 8 Dec Q97 A (top box searches the list), Q98 A (clears on screen change) — DECISIONS.md.
- **Next step:** Danny lists the design flaws; write each as a bug (Workflow B step 1–3) before fixing. During the day run only the tests for what changed (§0.11).
- **Keep the Mac on, plugged in, lid open, Claude app open at midnight** for the evening test pass.
## Current state
- **8 Dec 2026, 0.3.10 (built, installs when Danny quits the program; not committed):** B443 even 16 px gaps on every screen; B446 Settings and Activity fill the window; B444 any doctor adds a doctor from her own line, nobody removes the Head Doctor (Q99 = B, Q100 = B); B445 a doctor with no PIN sets it in the box she is in, Home reminds her (Q101 = A). Page: https://claude.ai/artifact/NZYnAG8i4eSJhivQsQYqXj. Evening pass pending. Open: Home width (asked).
- **8 Dec 2026, 0.3.9 (installed, pushed 4991184):** B441: on Item list and Count a bag the top-bar box searches the list; the lists' own boxes are gone; the top box empties when you change screen, Back to a list keeps its words (Q97 = A, Q98 = A). Rule R13.4, measured by the screen check.
- **8 Dec 2026, 0.3.8 (installed, not committed):** Q92–Q96 built: the top bar names the screen and never moves (B436); the stock rule is said once, on Home, closable (B437); builder notes and empty boxes gone (B438); no heading repeats the title, an item's movements say "this item" (B439); messages clear on sign-out (B442). New rules D12–D14 + walkthrough D11.4 (~/.claude/DESIGN-RULES.md; R12–R14 here). Open: B441 two search boxes (question for Danny). Keep the Mac awake (lid open or plugged in) during full test passes: asleep, a pass took 2.4 h with false failures.
- **7 Dec 2026, 0.3.7:** design rules part 2 built (Q89 = GO): six text sizes, every gap on the 4-px grid, buttons 32/26 px, targets ≥ 24 px; the program measures exactly as the After photos on https://claude.ai/artifact/D5HKX2vMNdspkoMurrkHp8. The screen check (tests/app/layout-rules.spec.mjs) now also checks sizes, grid, button heights, targets and that nothing covers a button. Fixed on the way: B432 (item page buttons under the next box, an old 600 px rule), B433 (REAL DATA tag band). Danny's thoughts of 7 Dec built: the menu folds by dragging its edge left, no fold button (Q90 = A, B434); the profile row "Comes from" removed (Q91 = A, B435).
- **7 Dec 2026, 0.3.6:** design rules part 1 built (short labels stay on one line; narrow tables give way: Category, Place, Required). Rule book docs/design/LAYOUT-RULES.md; kept by tests/app/layout-rules.spec.mjs. Part 2 (sizes, spacing, buttons) waits for Danny's GO on https://claude.ai/artifact/D5HKX2vMNdspkoMurrkHp8. 0.3.6 installs itself when Danny quits the open copy.
**Every Mac build installs itself on Danny's Mac (7 Dec 2026):** `npm run dist:mac` fills both Latest Version folders, then puts the program into Applications (at once if it is closed; otherwise as soon as Danny quits it; old copy to the Trash; log in ~/Library/Logs/REACH Medical Suite install.log). Dr L.'s Mac still installs from the shared folder by hand. **7 Dec 2026: version 0.3.5 built: B427 (a doctor not on the doctors' list is told so, and who adds her), B428 (✕ on the three information notices on Home, this computer only; Q86 = A, Q87 = A). Full run: 968 unit; 313 program passed, 2 skipped, 1 cold-start failure (B429, open).** **Earlier 7 Dec: version 0.3.4 built: one installer for every Mac (B424, B425, Q85 = A); 0.3.3 had been slow only because its Intel installer was used on an Apple-chip Mac. Full run: 968 unit, 311 program passed, 2 skipped (B426 open: a slow close at the end of the run).** **5 Dec 2026: version 0.3.3 built (B420–B423: search box ring, columns that moved or squeezed in a narrow window; Q84 = B). Last full run 5 Dec: 968 unit + 306 program tests pass; 23 on the installed 0.3.3. 3 Dec 2026: version 0.3.2 built (Q82, Q83: edit items, put items in categories, doctors rename controlled drugs). 1 Dec: 0.3.1 installed for the trial (0.3.0 first, then 0.3.1 with Q80).** Updating: quit, drag the new version into Applications (Replace), Open Anyway if asked; data stays; update both Macs the same day. Seven final normal-use rounds (Q76 = B) after nine hostile rounds; every normal-use bug found is fixed except the known limits below. Last full run: 962 unit + 303 program tests pass; the 23 tests against the installed program pass. Q77–Q79 answered (all A) and built. Final report: see CHANGELOG 2026-12-01.

**Stages 1–9 signed off, 28 Nov 2026** (Danny: nothing missing from the brief). Latest commits: Stage 7 fixes db312d3, Stage 8 audit and fixes 72a9c13. Every decision is in `DECISIONS.md`, every answer of Danny's in `PLAN.md` › Q&A (Q1–Q32), every bug in `BUGS.md` (none open from the new app), every change in `CHANGELOG.md`. Question pages and demos are linked from `PLAN.md` and `CHECKLIST.md`. What touches the REACH ecosystem is written up for the REACH chat in `docs/reach-notes.md`.

## Known limits
- **Found in the final rounds (1 Dec 2026), written down, not bugs in normal use:** forged lines in the shared folder (B348, B349, B351: Q76 = B, until the server signs changes); B391/B392 (after a restore that waited, work done on that Mac meanwhile can be refused or re-ordered, shown as refused, not listed in the take-over box: question for Danny); B408 (a lot archived on the other Mac while apart can take a bag's required amount with it); B409 (rare wrong line in the restore box, harmless to follow); B93 (PIN only as strong as FileVault); Q62 = B (Management can give anyone a one-time password).
- **B410** (with B392): in a rare 3-Mac case a register move stays while the move it built on is refused.
- **Real side rules (Q46 = A):** on the real side every change is checked against the rules when the records are worked out; a change that breaks one is left out and listed in Settings › Sharing. If a normal action ever shows up there, that is a bug (the conformance test runs every trial action).
- **PINs (B93, Q63):** new PINs have 6–8 digits; older 4-digit PINs keep working until the doctor changes them (a notice asks her to). A PIN protects only while the data folder stays on an encrypted Mac: real data opens only with FileVault on (Q57).
- **No restore while sharing (Q48 = A):** Stop sharing first, agree with the other Mac's user.
- **Stock rights follow the profession (A9):** someone at Work or Manage level whose Profession isn't Doctor or Nurse (or not set) can't change stock. Copies started before 28 Nov have every Profession “Not set”: set them in Settings › People and access first.
- **Sharing through a folder (A10):** until the server, a shared (iCloud) folder carries the changes between computers; it is as fast as iCloud syncs. Passwords and PINs stay per computer, so each person sets a password on each Mac they use.
- **No shared server yet (REACH SD2).** Each computer has its own copy and its own passwords and PINs; computers share changes only through a shared (iCloud) folder (A10). Changes in that folder aren't signed (Q54 = A: accepted for the trial; signing comes with the server). Sync, EDP entries in Activity, requests reaching a doctor's own computer and backups off this computer are built and tested with a stand-in server, and get tested again when REACH decides the server. Release 1 can't go to the nurses before that.
- **Installers:** not signed. Macs warn "unidentified developer" until Danny makes a Developer ID certificate; Windows warns "unknown publisher" without a paid certificate. The Windows installer has not been run yet. Both use Electron's default icon until REACH has one.
- **Two computers offline:** stock dispensed on both can go below zero; it is shown in red until counted (Q27). If both leave nobody at Manage level, the program gives Manage back automatically and says so on Home (B48).
- **PINs and passwords:** 5 wrong PINs pause PIN approval for that doctor, and 5 wrong passwords pause signing in as that person, for 15 minutes on that computer (B46, gate 3); every wrong try is recorded and shown to the person. Management can lift a pause. Passwords and PINs are per computer. Management can still give any person, a doctor too, a one-time password (Q62 = B: a known limit).
- **A restore** sets records back with new changes (Q32 = B): nothing is deleted, every log entry stays; register lines and stock takes made after the backup stay (they can never be removed), so the register may then differ from the shelves until a doctor corrects it.
- **The real Excel lists** load only once the medics fix the must-fix rows: 24 in the Store file, 53 in the bags file. Most of the new ones since Stage 7 are counts written with a unit, like "2 pkt" (52 in the bags); the check doesn't guess (Danny may prefer reading "2 pkt" as 2: to ask).
- **Store versions:** messages from a computer still running an older version are not reshaped; until the server exists, update every computer together.
- **Activity:** people from other apps show by their ID until the people lists are joined (REACH R2).
- **Your own older copy** (used before F5–F15): it keeps its data; base settings, departments, courses, professions and the doctors' list have to be set in Settings once; new DEMO lines appear only in a new, empty program. The expiry box follows the Mac's date order (the date is written out under it).
- **Git history** still contains the June app with the real stock list and staff names (Q1: Danny chose to leave it). `imports/` (company SOPs from the REACH chat) and installers are git-ignored.

## Next steps
1. **Danny:** make a "Developer ID Application" certificate (Apple Developer portal › Certificates, Identifiers & Profiles); try `REACH Medical Suite Setup 0.1.0.exe` once on a Windows computer.
2. **REACH chat:** decide where the shared server runs (SD2 / EDP Q44), and read `docs/reach-notes.md` (Core People fields, countries, readable numbers, restore rule). Release 1 goes to the nurses after the server.
3. **Medics:** fix the must-fix rows in the two Excel files; then Manage level loads them (Settings › Backup and import) and the Head Doctor confirms the controlled drugs.
4. **Later parts**, each through its own stages: the roster F16 (release 2), EDP's "used on a case" F17 (needs EDP F79 and the server), Patient Archive, Calendar, Library, SOPs.

## Machine notes
- The Xcode licence must be accepted (`sudo xcodebuild -license`, Danny's password) before plain `git` and `python3` work on this Mac; until then use `DEVELOPER_DIR=/Library/Developer/CommandLineTools git …`.
- The Claude app's preview server can't read `~/Documents`: serve a copy from the scratchpad.
- Commit only when Danny asks; then push (SSH key in `~/.ssh/config`). Never commit `imports/`, `data/`, spreadsheets or backups.

## Incident plan (gate 20, written 29 Nov 2026)
Who acts: Danny (Management) and the Head Doctor together. Who must be told: REACH management; the medics who use the program; for anything touching the controlled-drug register, the Head Doctor writes it in the paper register too.

1. **A Mac is lost or stolen.** On a remaining Mac: Settings › Sharing › Stop sharing. In Finder, move the shared folder's file of the lost Mac (named mac-… .changes; Settings › Sharing shows which Mac is whose) out of the shared folder into a dated folder (don't delete it: it is evidence). In iCloud, stop sharing the folder with the lost Mac's Apple account and change that Apple account's password (appleid.apple.com). Archive anyone whose only computer it was, give them a one-time password on a remaining Mac. FileVault (Q57) keeps the data on the lost Mac unreadable without its login.
2. **Someone may know a password or PIN.** Management gives that person a one-time password on every Mac they use (Settings › People and access); a doctor sets a new PIN (Controlled drugs › Your PIN, asks the old one; a forgotten PIN is reset by another doctor or Management, and the doctor sees a red notice). There are no keys or tokens to rotate: passwords and PINs are the only secrets, and each lives only on its own Mac.
3. **Everyone must sign in again.** Each Mac signs out by itself after 15 minutes without use (Q56). To force it at once: on each Mac, press Sign out; “Stay signed in” is then forgotten.
4. **Something wrong arrived through the shared folder** (a refused change, a forged line, “another computer is using this Mac's name”). Home shows it; Settings › Sharing lists it with the file it came from. Stop sharing on every Mac, keep the folder as it is, and compare the two Macs before sharing again.
5. **Data damaged or lost on one Mac.** The program shows “This computer's data couldn't be read” and offers this Mac's own nightly backups (kept 30 nights) or taking the data back from the shared folder. Never “Set up this computer” on a Mac that was set up.
6. **Turning a feature off / going back.** Stop sharing (Settings › Sharing) turns off all exchange between Macs. The installed program can be replaced by the previous installer; an older program never deletes newer data (B240 offers to carry the old program's work back over).
7. **Updates.** Both Macs must run the same version: a Mac seeing a newer version's changes shows “Another computer runs a newer version: update both” and holds those changes until updated. There is no remote way to force an update before the server.
