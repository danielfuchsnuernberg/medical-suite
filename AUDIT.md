# AUDIT — REACH Inventory

## 2026-12-08 — 0.3.11: Home width (B446), Home notice gap (B443)
- **Diff checked:** app.css (Home fills the window; `.home .home-alert` no margin), layout-rules.spec.mjs (Home no longer left out), apps/desktop/package.json (0.3.11). Nothing else.

## 2026-12-08 — 0.3.10: B443–B446
- **Diff checked:** program: App.jsx, MyPin.jsx, Home.jsx, Register.jsx, app.css, registerStore.ts, apps/desktop/package.json (0.3.10). Tests: layout-rules (2 measures), hostile/hostile5-people (5 store tests to B444), f12-head-doctor, f12-register, hostile5-program (old buttons), new b444-b445 unit and program tests. Files: BUGS, PLAN, DECISIONS, CHECKLIST, CHANGELOG, HANDOVER, AUDIT; question page docs/design/b443-b445-question.html. No other program file touched.
- **Proven able to fail:** the gap measure found 126 findings on 0.3.9 and 0 after; the store rule failed 5 old tests that removed the Head Doctor; the old program tests failed on the new screen (5) until changed.
- **Not yet:** the full pass (midnight); the width measure was added with its fix, so it has not been seen failing.

## 2026-12-08 — B426, B429 (tests only)
- **Diff checked:** tests/app/final-fix7.spec.mjs (B395 ends with empty boxes; afterEach stops a copy that hasn't closed in 8 s), new tests/app/zzz-handles.spec.mjs; project files. No program file changed. Diagnostic files used during the search (aaa-track, the B429 probe) were removed.
- **Proven able to fail:** zzz-handles with the old final-fix7 file: fails naming the open program, run ends with the teardown timeout (42.7 s); with the fix: passes, 5.0 s, no timeout.
- **Full pass:** unit 968 of 968; program 319 passed, 0 failed, 2 skipped; no teardown timeout (the first full run without it since 5 Dec).

## 2026-12-08 — 0.3.9: B441 (Q97 = A, Q98 = A)
- **Diff checked** (git diff --stat, 12 files + 1 new): program: apps/desktop/src/App.jsx (list search, menu clears Count's search), components/SearchBox.jsx (list mode), screens/ItemList.jsx and Count.jsx (own boxes removed), package.json (0.3.9). Tests: layout-rules.spec.mjs (one-box measure, B441 test), b420-layout.spec.mjs (ring now on the top box). Project files; new docs/design/b441-search-question.html (the question page). Nothing else touched.
- **Proven able to fail:** with the 0.3.8 program code the one-box measure reports 18 screens with 2 boxes (Item list and Count a bag, 3 people, 3 widths) and the B441 test fails; with the fix both pass.
- **Walkthrough (D11.4), photographed in the real program:** Cara types "gauze" in the top box on the Item list: 1 of 8 items, no drop-down; Staff opens with an empty box. Anna types "saline" on Count a bag: 1 line; at 900 px the box sits on its own row as on every screen at that width (steady-frame check passes).
- **Full pass:** unit 968 of 968; program 318 passed, 0 failed, 2 skipped; after the build the built-program tests 29 of 29.
- **Installed:** 0.3.9 in Applications on Danny's Mac (CFBundleShortVersionString 0.3.9, Apple chip and Intel); both Latest Version folders hold 0.3.9; 0.3.8 in the Trash. Built with DEVELOPER_DIR=/Library/Developer/CommandLineTools (Xcode licence still not accepted).

## 2026-12-08 — 0.3.8: Q92–Q96, B436–B442
- **Diff checked** (git diff --stat, 32 changed files + 2 new): program: apps/desktop/src/App.jsx (title and crumb, Home note, B442), screens/Home, ItemList, ItemPage, StockList, Activity, Staff, StockTakes, Placeholder, Settings, Register, styles/app.css (✕ colour and padding), package.json (0.3.8). Tests: f1, f7, f8, f9, f14, hostile2-ui, layout-rules, requests. Docs: BUGS, CHANGELOG, CHECKLIST, DECISIONS, PLAN, HANDOVER, AUDIT, docs/design/LAYOUT-RULES.md; new docs/requests/calm-review.html and calm-img/ (DEMO data photo). docs/stage6/*.png and docs/stage8/packaged-mac.png are rewritten by the tests that take them (DEMO data). Nothing else touched.
- **Proven able to fail:** the D12, D13 and D14 measures fail on the old screens (each one) and pass now; the B442 test fails on the old code (the message still there) and passes with the fix; its first version passed on both and was tightened to 1 s.
- **Walkthrough (D11.4)**, with the Mac awake, 15 steps, 0 failed: Cara looks up gauze and reads Staff; Anna dispenses 2 gauze from Bag 1 and reads the item's movements; Dr Ben counts Bag 1 and reads Activity. Found B441 (2, open: question) and B442 (3, fixed). A first run on 7 Dec doesn't count: the Mac slept with the lid closed (16:30–19:07) and a full pass took 2.4 h with 11 timeouts.
- **Full pass:** unit 968 of 968; program 315 passed, 0 failed, 4 skipped; after the build the installed-program tests 17 of 17.
- **Installed:** 0.3.8 in Applications on Danny's Mac (x86_64 arm64, codesign --verify --deep --strict OK); both Latest Version folders hold 0.3.8 alone; 0.3.7 in the Trash.

## 2026-12-07 — 0.3.7: design rules part 2, B432–B435
- **Diff checked** (git diff --stat, 21 files): program: apps/desktop/src/styles/app.css (part 2 values + rules, B432, B433, .foldbtn removed), App.jsx and components/Sidebar.jsx (B434), screens/Staff.jsx (B435), package.json (0.3.7). Tests: layout-rules, requests (B71 + Q90), f14-staff. Docs: BUGS, CHANGELOG, CHECKLIST, DECISIONS, HANDOVER, PLAN, LAYOUT-RULES; new: docs/design/sizes-trial.css, docs/design/checks/part2-photos.spec.mjs, docs/requests/screen-check-part2.html, docs/requests/questions-q90-q91.html. Seven photos in docs/stage6–8 are rewritten by their tests on every run (they now show the part 2 look). Nothing else touched.
- **Proven able to fail:** the new "nothing covers a button" check fails with the old B432 rule (12 covered buttons) and passes with the fix; the B71 + Q90 test failed once on a real fault (the folded menu remembered 180 px, not the width it had) and passes after the fix.
- **Full pass:** unit 968 of 968; program 316 passed, 2 skipped, 0 failed (B426 teardown notice only).
- **Installed:** 0.3.7 in Applications on Danny's Mac (Apple chip and Intel, signature checked); both Latest Version folders hold 0.3.7; 0.3.6 in the Trash. The build needed DEVELOPER_DIR=/Library/Developer/CommandLineTools (the Xcode licence is still not accepted).

## 2026-11-26 — Stock-take (no build)

**What was checked:** all 1,641 lines of `index.html` read; app run from a scratch copy in the built-in browser at desktop and phone width (375 px); every Inventory action used once on that copy; built-in data measured with a Node script.

**Result:**
- Runs with **0 console errors** on desktop.
- Measured: 784 item types, 902 stock lines (Store 378; bags: 127 / 143 / 34 / 40 / 8 / 46 / 108 / 18), 10,766 units in total. As of 26 Nov 2026: 208 lines out of stock, 201 expired and 21 expiring within 60 days.
- Working actions: dispense (1000 → 998), restock (→ 1001), stock take frozen (902 lines), CSV export button, persistence after reload.
- 12 bugs written into `BUGS.md` (B1–B12); 4 of them confirmed by reproducing them (B1, B2, B3, B4) and 2 by measuring (B5, B8).
- Live page = repo `index.html` = iCloud file: same md5 `b065284d73c5f392cbb3195fee655e42`.

**Files changed in this session:** new only: `.gitignore`, `CLAUDE.md`, `PLAN.md`, `CHECKLIST.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `BUGS.md`, `AUDIT.md`, `CHANGELOG.md`, `HANDOVER.md`, `docs/foundation/*` (4 files). `index.html` **not touched**.

## 2026-11-26 — Archive of the June prototype

- Danny's OK in chat. Dry run printed before any move.
- 26 files moved into iCloud › AI Projects › REACH Inventory (2 source spreadsheets + 24 archive files). **0 failures; md5 of all 26 identical before and after.**
- To Trash (recoverable): the emptied "Medical Suite" iCloud folder (only .DS_Store files and an empty sub-folder), and `~/Applications/Medical Suite.app`.
- Repo: `index.html` removed (identical to the archived final app, md5 b065284d…). History not rewritten (Q1).
- No real staff names in any tracked file (checked with grep before commit).

## 2026-11-28 — Stage 7 fixes (Workflow B step 9)

- **Diff:** 41 tracked files changed (360 lines added, 88 removed), plus 6 new: `apps/desktop/src/state/saveGuard.js`, `packages/store/test/stage7.test.ts`, `tests/app/stage7.spec.mjs`, `docs/stage7/bugs-and-fixes.html`, `docs/stage7/b51-register-phone.png`, and `imports/` (not ours to commit, untouched). Every changed source file is named in a B29–B57 row of `BUGS.md`, except `apps/desktop/src/screens/Activity.jsx` (“The program” as the name of automatic changes, B48) and `Home.jsx` (the B31/B48 notes), both part of the shown fixes.
- **Tests changed to match the fixes, not weakened:** 7 expected messages (the new amount and PIN wording), 2 password calls (the proof is now needed), the F13.6 duplicate rows (same lot now), the old F13 Excel unit test (another lot is no duplicate), F13.4/F13.5 run without a server (Q30).
- **Each fix proven:** undone one at a time, its test failed: 35 of 35 (B53 and B56 only after the undo step was corrected; B56 has two guards, each enough alone).
- **Full pass:** 172 of 172 unit, 98 of 98 program, 28 Nov.
- **Real data:** the Excel check run on the real files printed counts only (no names, no values, nothing stored).
- Result: ✅ only the intended files changed; the fixes match the page Danny gave GO on, except one consequence found while testing and parked as Q30.

## 2026-11-28 — Stage 8: release 1 (ALL, F1–F15) against the code

- **How:** every Master Checklist line read against the code, not the ticks: two independent auditors (ALL and F1–F7 · F8–F15), each line with file:line, and my own checks of the nine ALL rules; a script matched every line to the tests that name it.
- **Tests per line:** 89 feature lines (F1.1–F15.x), every one named by at least one test; 270 tests in all; 172 unit + 98 program pass (Stage 7, 28 Nov).
- **Lines:** 98 in all. **71 met, 26 partly, 1 not met.** Of the 27: 12 wait for the shared server as planned (F2.1, F2.6, F3.1–F3.5, F4.1, F11.4, F13.1, F12.3 ×2), 1 is a placeholder by plan (F14.5), **12 are gaps: B58–B69** in BUGS.md (2 need Danny's answer: Q31, Q32).
- **Real data (ALL.1):** 574 real item names (16+ letters) from the medics' files compared with every tracked file (counts only printed): 3 found, all in BUGS.md › B6 → B58. History still holds the June list (Danny's Q1 choice).
- **Country (ALL.2):** every new record is stamped "PG" whatever the base's country → B59.
- **Installer (ALL.7):** none; electron-builder chosen in Stage 5 but never set up → B60.
- **Files:** everything tracked sits in the planned top-level places. Inside `packages/core` the code is grouped differently from the plan in ARCHITECTURE.md (register and stock takes in `inventory/`, staff and training in `access/`, unit tests in `packages/*/test`), and its “Folder layout (today)” still describes the June single file → ARCHITECTURE.md is brought up to date in Stage 9.
- **Decisions:** Q27 and Q28 were missing from DECISIONS.md → added the same day.
- Result: ⚠️ audit done; release 1 is **not** ready until B58–B69 are fixed (Workflow B, after Danny's GO).

## 2026-11-28 — Stage 8 gap fixes (Workflow B step 9)

- **Diff:** 35 tracked files changed plus 6 new (`apps/desktop/src/state/appName.js`, `packages/core/src/reachCore/numbers.ts`, `packages/store/test/stage8.test.ts`, `tests/app/stage8.spec.mjs`, `tests/app/b60-packaged.spec.mjs`, `docs/stage8/`). Every changed source file is named in a B58–B69 row, plus `Activity.jsx` (the restore's sentence) and `package-lock.json` (electron-builder 26.18.0, chosen in Stage 5). `imports/` untouched and now ignored; installers in `apps/desktop/release/`, ignored.
- **Removed:** the store door's old “replace everything” restore (no longer used: Q32 = B); its one test now goes through the real restore.
- **Tests changed to match the fixes, never weakened:** F12.13 and B45 (Q31), F13.4 and B29 (Q32: restore sets back), F13.5 (the entry stays), F4.3 (office and staff number on new people).
- **Each fix proven:** 17 of 17 undo checks failed their test; 4 of them only after the test was made stronger (B59 both save paths, B61 a name not contained in the old one, B63 the old-right case, B66 no ignored changes).
- **Installed program:** the packaged Mac app (Apple chip) opened, signed in and showed every main screen, 0 page errors. Intel Mac and Windows builds made, not run here.
- **Real data:** 0 of 574 real item names in tracked files after B58.
- **Full pass:** 181 of 181 unit, 105 of 105 program, 28 Nov.
- Result: ✅ release 1 matches the Master Checklist except ALL.7's two steps that are Danny's (signing, a Windows try).

## 2026-11-28 — Stage 9: the handover followed as a stranger would

- A fresh copy of the repo (`git clone` of 72a9c13) into a scratch folder: no `data/`, no `imports/`, no real data.
- Followed `HANDOVER.md` › How to run it / How to test it, word for word: `npm install` (cache in a scratch folder) → Electron missing, so the documented `node node_modules/electron/install.js` → present.
- `npx vitest run`: **181 of 181** pass. `npm run test:app`: **104 passed, 1 skipped** (the installed-app test skips itself when no installer was built: as designed).
- Result: ✅ the files alone are enough to install, run and test the program.

## 2026-11-28 — Requests A1–A6 (Workflow B step 9)

**Checked:** `git status` against the planned files in BUGS.md (B70–B75).
- Code changed: App.jsx, main.jsx, Icon.jsx, Sidebar.jsx, SelectPopup.jsx (new), ItemList.jsx (new), ItemPage.jsx (back label), Overview.jsx (Item types → Item list), Staff.jsx (Head Doctor mark, back label), StockList.jsx (AddItem exported, nothing else), tokens.css, app.css; core: menu.ts, itemList.ts (new), index.ts. All planned.
- Tests changed or added: requests.spec.mjs (new), itemList.test.ts (new), f1-shell, f14-staff, f15-training, stage8 (wording of the new behaviour only).
- Not planned but expected: 6 screenshots in docs/stage6 and docs/stage7 are written by the existing program tests; they now show the new look (DEMO data only).
- Docs: BUGS, CHANGELOG, CHECKLIST, DECISIONS, PLAN, HANDOVER, docs/reach-notes.md, docs/requests/ (three question and plan pages).
- **Result:** 188 of 188 unit tests, 113 of 113 program tests. 10 of 10 fixes, undone one at a time, made their test fail. Program looked at in five screenshots (Home, Settings with an open drop-down, Item list, an item with its Back, Staff with the menu folded).
- Real data: the new pages and files were checked against the 781 real item names from the two spreadsheets: only generic words matched (“fluids”, “splint”, “trauma kit”, already in the DEMO data); nothing real added.

## 2026-11-28 — A9 restock rights and A7 real-data trial (Workflow B step 9)
- Changed, all planned: core access/stock.ts (new), importExport/stockList.ts (trial reading), loadPlan.ts (left-out rows, “to check”), juneStaff.ts (new), index.ts; store inventoryStore.ts (A9 rule, trial-only guesses, markChecked); desktop main.cjs, preload.cjs (trial mode), useDoor.js, appName.js, main.jsx (stripe), BackupImport.jsx (June people), Count, ItemList, ItemPage, StockList, Settings (A9 buttons and notes, To check), app.css; package.json (`npm run trial`).
- Tests: new trialImport, juneStaff, store A9/B76, program B78 and B76 ×2; older tests that changed stock as Cara now act as Dr Ben (inventory, stage8, f8, f9, f11, f13, stage7). One screenshot redrawn by the tests (docs/stage7, DEMO).
- Outside the project (Danny's Mac, approved Q34 = A): the launcher app ~/Applications/REACH Medical Suite – real trial.app; the empty trial folder ~/Library/Application Support/REACH Medical Suite – real trial (created by one start, nothing set up).
- **Result:** 197 of 197 unit, 116 of 116 program; 6 of 6 rules undone made their tests fail; 789 real item and people names checked against every changed file: no real name (only generic words already in DEMO data).

## 2026-11-28 — A10 the trial on two Macs (Workflow B step 9)
- Changed, all planned: store folderTransport.ts (new), door.ts (setTransport, B80), index.ts; desktop main.cjs (switch, shared folder, test-only throwaway folder), preload.cjs, useDoor.js, SignIn.jsx (join, switch), Settings.jsx, ModeSwitch.jsx and SharePanel.jsx (new), App.jsx, app.css; package.json 0.2.0; docs/requests two-mac-trial.html and trial-guide.html.
- On this Mac, outside the project: the built app was started twice against its normal folders to try the restart: it created ~/Library/Application Support/@md/desktop/mode.json (now “demo”, as before) and opened the empty real-trial folder (nothing set up). Two stray test copies from the first switch test were found and closed; the program no longer restarts itself in test mode.
- **Result:** 201 of 201 unit, 118 of 118 program; B80 test fails without its fix; 789 real names checked: one real first name found in 6 new files and replaced (“Dr L.”); it was never pushed (only the June app's old commits contain it, Q1).

## 2026-11-28 — Hostile pass fixes B81–B115 (Workflow B step 9)
- Changed, all for the listed bugs: store incoming.ts (new: shape, arrival and rule checks), fold.ts (rules on the real side), door.ts (real side, set-aside, refusals, later, one sync, whole history, nextAt, text limit, rights not restored), folderTransport.ts (BOM, size), backup.ts / backupStore.ts (side mark, no restore while sharing), accounts.ts (own profession, archive clears Head, Store on set-up), registerStore.ts (booker, first doctor not self, headAt, revoke clears), inventoryStore.ts (amounts, same place, clean row, B101, B107); core doctors.ts, stock.ts, levels.ts, lines.ts, lists.ts, itemList.ts, xlsx.ts (date formats), stockList.ts, loadPlan.ts, juneStaff.ts; desktop main.cjs (links, newline, no devtools, menu, test switch), useDoor.js (real), App.jsx, Home.jsx, SelectPopup.jsx, SharePanel.jsx, BackupImport.jsx, ItemList.jsx, Register.jsx, Settings.jsx, tokens.css, app.css; docs/requests hostile-pass.html, trial-guide.html.
- Tests: new hostile.test.ts, hostileImport.test.ts, hostile.spec.mjs; older tests changed only where the rules changed on Danny's answers (register messages B95, restore while sharing B89, backup shape, own profession B94, “Dr”, B98 code first, duplicate amounts B102).
- **Result:** 249 of 249 unit, 126 of 126 program (packaged app included); 35 of 35 undo checks failed their tests; testers' copies removed from the project; no test copies left running.

## 2026-12-01 — Final normal-use rounds 3–7 (Workflow B step 9)
- **Bugs:** every row of BUGS.md › "Final normal-use round 3" to "round 7" carries a status: fixed with a test that failed with the fix undone (fix reports final-fix3 … final-fix8 in the session scratchpad), or a known limit / question for Danny.
- **Full runs:** 930 of 930 unit; 299 of 299 program (after re-running 5 that timed out while the Mac was loaded, and one test changed on purpose for B404); 23 of 23 on the installed 0.3.0 program.
- **Changed files since 8f21704:** packages/core, packages/store, apps/desktop/src, tests (64 tracked files changed plus new test files); no file outside the project; no real names or data (name scan before commit).
- **Not checked:** the Windows installer; signing (B189).

## 2026-12-01 — Q78 and Q79 built (Workflow B step 9)
- Danny's GO after answering Q77–Q79 on the questions page (all A). Changed: packages/store inventoryStore, door, backupStore, index; apps/desktop AdjustDialog, Home, BackupImport, Activity, App, words. Tests: answers-q78 (5), answers-q79 (5), answers-q78-q79 program spec (2); each failed with its change undone. Two existing specs changed on purpose (amount box found by label).
- Full run: 957 of 957 unit, 301 of 301 program; 23 of 23 on the installed 0.3.0.

## 2026-12-01 — 0.3.1: Q80 and layout fixes B413, B414
- Q80 built after Danny's GO (his own words plus "any doctor"). Changed: packages/store incoming, registerStore, inventoryStore (words), fold (one message), core names (words); apps/desktop ItemPage, Register, Home, App, Activity, BackupImport, words, archiveWords; app.css (B413/B414). New tests answers-q80 (5 unit, 2 program); existing tests changed to the new rule as listed in the build report. Each new rule failed its tests when put back.
- Full run: 962 of 962 unit, 303 of 303 program; 23 of 23 on the installed 0.3.1. B413/B414 checked by screenshot.

## 2026-12-03 — 0.3.2: Q82, Q83 (B415–B419)
- Files changed for this work: packages/store/src/inventoryStore.ts (itemEditData, editItem, setCategory, B418), registerStore.ts (editControlled, earlierNames), incoming.ts (any doctor changes a controlled drug's name, unit, category); apps/desktop/src/screens/ItemPage.jsx (Edit item), ItemList.jsx (tick boxes, Put in category), Register.jsx and state/registerPrint.js (Earlier name), styles/app.css; apps/desktop/package.json (0.3.2); tests answers-q82-q83 (unit and program), hostile5-rules, hostile5-program; docs.
- The rule was checked both ways: a nurse's rename and a non-Head doctor's archive of a controlled drug sent straight to the rules are refused; a doctor's rename passes (unit test).
- Screens checked by screenshot: Item list wide and narrow with ticks, the Edit box, Activity.
- Full run: 968 of 968 unit, 305 of 305 program; 23 of 23 on the installed 0.3.2.

## 2026-12-05 — 0.3.3: B420–B423 (Danny's findings on 0.3.2)
- Files changed for this work: apps/desktop/src/styles/app.css (search box ring; table widths, badges, sideways scroll), screens/ItemList.jsx, StockList.jsx, Settings.jsx, Staff.jsx (column classes; a scroll wrapper round three tables); apps/desktop/package.json (0.3.3); tests/app/b420-layout.spec.mjs (new); docs (BUGS, CHANGELOG, HANDOVER, CHECKLIST, PLAN Q84, trial guide).
- B423 test proven: it failed on the 3 Dec layout (badges spilling out of their cells; the Item column 65 px wide for a nurse at 800 px) and passes now.
- Screens checked by screenshot as a nurse and a manager at 800, 915 and 1100 px: Store and bags, Item list, People and access, Staff.
- Full run: 968 of 968 unit, 306 of 306 program; 23 of 23 on the installed 0.3.3 (built 5 Dec 08:48; its CSS checked to hold the new rules).

## 2026-12-07 — 0.3.4: one installer for every Mac (B424, B425, Q85 = A)
- **Diff:** only planned files: apps/desktop/electron/main.cjs (translated flag), electron/preload.cjs (passes it on), src/main.jsx (red band), src/styles/app.css (band layout), apps/desktop/package.json (0.3.4, Universal, artifact name, window title, dist:mac runs scripts/latest.cjs), new apps/desktop/scripts/latest.cjs, new tests/app/b424-one-installer.spec.mjs, four tests pointed from release/mac-arm64 to release/mac-universal (b60-packaged, b122-fuses, answers-packaged, hostile3-program), docs/requests/questions-q85.html, and the project files.
- **Tests can fail:** before the fix the band test failed (no band); the chip tests failed on the old arm64-only build (["arm64"]) and on the old Intel build in place of Applications (["x86_64"]).
- **Full run:** 968 of 968 unit; 311 program tests passed, 2 skipped (they need the 143d8e6 fixture), run twice; both runs end with a worker teardown timeout after the last test, which the 5 Dec 0.3.3 run had too (B426, open).
- **The real thing:** the Universal 0.3.4 runs natively on this Mac (arm64, not translated, no band; a plain loop 16 ms, as from source); its Intel half forced through Rosetta reports translated and shows the band (loop 103 ms). Installer: 224 MB, both chips in the program and its helper, window “REACH Medical Suite 0.3.4”; the Latest Version copy is identical.

## 2026-12-07 — B427, B428 (Workflow B step 9)
- Diff checked (git status): only the planned files changed: apps/desktop/src/screens/ItemPage.jsx, screens/Home.jsx, App.jsx, styles/app.css, apps/desktop/package.json (version 0.3.5); new tests/app/b427-b428.spec.mjs and docs/requests/questions-q86-q87.html; project files PLAN, CHECKLIST, BUGS, CHANGELOG, DECISIONS, AUDIT, HANDOVER.
- The controlled-drug rule (packages/core doctors.ts, registerStore) is not touched: only the words on the item page. The test proves the not-listed doctor is still refused behind the screen.
- The ✕ choice is stored only in this computer's own storage (localStorage, one list per person, at most 200 keys); the test proves it never reaches the shared records. Red notices and jobs have no ✕ (Q86 = A).
- No real names in the changed files (grep for the test doctor's name and password: 0 matches).
- Tests: 968 unit; program 313 passed, 2 skipped, 1 failed (B429, cold start; passes alone 3/3).

## 2026-12-07 — 0.3.6: design rules part 1 (B430) and auto-install (Workflow B step 9)
- Diff checked (git status): apps/desktop/src/screens/StockList.jsx, ItemList.jsx, Overview.jsx, Settings.jsx, styles/app.css, apps/desktop/package.json (0.3.6), apps/desktop/scripts/latest.cjs (calls the installer), new apps/desktop/scripts/install-local.cjs, new tests/app/layout-rules.spec.mjs, new docs/design/ and docs/requests/screen-check-q88.html, project files. Six screenshots under docs/stage6 and docs/stage7 were rewritten by test runs; they are not part of this change.
- Layout only: no data, rule or permission code touched; colours unchanged.
- Tests: 968 unit; program 316 passed, 2 skipped (B426 teardown timeout at the end). B423 (Item column) still passes at 800, 920, 1100, 1400 px.
- Build: 0.3.6 Universal in both Latest Version folders (0.3.5 removed from each, named in the log); 0.3.4 is open on this Mac, so the waiter installs 0.3.6 when Danny quits it.

## 2026-12-07 — B431 (auto-install)
- Diff: apps/desktop/scripts/install-local.cjs only (plus BUGS, CHANGELOG, AUDIT). Program code untouched; 0.3.6 not rebuilt.
- Installed /Applications copy checked: 0.3.6, x86_64 + arm64, codesign --verify --deep OK. Scratch test folder deleted after the test; the real install log has no test lines (the test used its own HOME).

## 2026-12-11 — Inventory reports B502–B508
- Fresh read-only check by a separate Opus 5.5 agent (code and throwaway tests, not the running app); findings fixed except B509, B510. Its fixes were not re-checked by a second fresh agent.
- Changed: apps/desktop (screens, DeleteItems.jsx, styles, main.cjs test switch), packages/core lines.ts, packages/store (rules, stores, door), tests, docs. docs/*.png rewritten by test runs: not to be committed.
- Same day: click logic and reliability checks in the running program (hidden) by a fresh agent; B513 fixed after it and covered by the full test run, not re-checked by a fresh agent. Installed copy: 0.3.14, signature verified.
