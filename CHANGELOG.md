# CHANGELOG — REACH Medical Suite

## 12 Dec 2026 — MD9 F6 Search on the first screen
- The first screen has a search bar ("Search all categories") over every category at once. The Names | All columns switch appears with it and starts on Names each time. Each result shows its category beside the name; a tap opens the card and Back keeps the results. An empty bar shows the categories as before.
- New: `SearchParts.swift` (result line, "nothing matches" view and row reading, now shared with the category search) and `HomeSearchUITests.swift`; changed `CategoriesView.swift`, `RowsView.swift`, `ScopeSwitch.swift`, `SelfTest.swift` (made-up test data).
- Fixed on the way: "All columns" cut off at large text (MD9-B30, also in the category screen); rows of a deleted category staying in the results (B31); gap under the switch and a cut category name (B32).
- Fresh checker (Opus, iPhone 17e simulator, real keys): F6.1 to F6.5 passed; one fault of severity 3 (B31) fixed afterwards, with a screen test, and not re-checked by the checker. Open and small: B33, B34, B35.
- Tests: Smoke check and 25 logic tests passed; full scheme run on the iPhone 17 Pro simulator 69 passed, 0 failed (13 Dec). On the iPhone 17e one older screen test fails (MD9-B36, also on the F5 version).
- Models: Sonnet 5.5 built; Opus checked (1 round).

## 12 Dec 2026 — MD9 F5 Card (committed and pushed)
- A tap on a name now opens the card: the name as heading, every filled column in order with its name in Cherry Red, and "Last edited 3 Nov 2026" style date. Text can be selected and copied, also part of it.
- Edit is at the top right; Delete row is inside Edit. After Delete row the list is shown again. A new row still opens the form directly.
- Back returns to the same place in the list, with the same search text and Names / All columns switch.
- New: `CardView.swift`, `ReadingText.swift`, `FieldNoteCore/DayText.swift`, `CardUITests.swift`; changed `RowsView.swift`; older screen tests now go through the card to the form.
- Fresh checker (Opus, own iPhone Air simulator, real keys): no defect of severity 1 or 2; F5.1 to F5.4, F5.6, F5.7 passed, F5.5 needs her phone. Small findings: MD9-B26 and B27 fixed, B28 and B29 open.
- Tests after the fixes: 25 logic tests; the full scheme run 61 passed, 0 failed (app and screen tests); smoke check passed.
- Models: Sonnet 5.5 built; Opus checked (1 round, no rework of the feature).

## 12 Dec 2026 — MD9 F4 hint words (MD9-B23, committed and pushed)
- With All columns on, the empty search bar now says "Search all columns" (Danny's yes). On Names it still says "Search names".
- Search screen tests: 10 of 10, 0 failures. Seen at normal and largest text. No separate checker (tiny change). The full test pass was not repeated.
- Model: Sonnet 5.5 built.

## 12 Dec 2026 — MD9 F4 Category screen and search (committed and pushed)
- A category now shows the search bar ("Search names"), a Names | All columns switch that starts on Names, and the list A to Z with a one-line preview. A match in another column says "matched in <column>". No match offers "Search all columns". The last 5 searches of each category show when the empty bar is tapped, with Clear.
- Search ignores capitals and accents, treats curly and straight quotes and long and short dashes the same, and treats a line break as a space.
- A search is remembered when she presses Search or opens a result, not at every letter. Recent searches stay on the device (not iCloud).
- The list is read once when the screen opens and after an edit, not at every key press.
- New: `ScopeSwitch.swift`, `RecentSearches.swift`; changed `RowsView.swift`, `Search.swift`, `Theme.swift` (two colour tokens), test seeds.
- Found by the fresh checker and fixed: title gone after closing search (B20), button behind the keyboard at the largest text (B21), long search cut without "…" (B22). Found by the builder while building: the title was missing entirely in the first version.
- Tests: 23 logic, 28 app, 27 screen, 0 failures; smoke check passed. F4.8 and F4.10 need a real device.
- Because a search opens a fresh list, a list scrolled down jumps back to the top when the bar is tapped.
- Models: Sonnet 5.5 built; Opus checked (3 rounds; rework needed twice: title, large text).

| From the Stage 5 demo and criteria | Result |
|---|---|
| Search bar above the list, "Search names" | PORTED |
| Names / All columns switch | PORTED (own two buttons, 44 pt; one under the other at very large text) |
| List A to Z, one-line preview | PORTED |
| Names starting with the text first | PORTED; CHANGED: rows matched only in another column come after both name groups |
| "matched in <column>" | PORTED (on its own line, under the preview) |
| Recent searches with Clear | PORTED; Clear does not ask first (her search words, not her notes) |
| "Nothing matches" and "Search all columns" | PORTED; CHANGED: filled button (outlined means delete in this app); switch hidden with it at very large text |
| Tap a name opens the card | DROPPED here: comes with F5 (a tap still opens the edit form) |

## 12 Dec 2026 — MD9 F3 Rows (committed and pushed)
- **Draft (F3.7, Danny "yes, keep a draft"):** text typed in a row and not saved comes back when the app was closed. On this phone only, not in iCloud or its backup. New `DraftStore.swift`. Found by the checker and fixed: the draft missed the last characters typed (B16); cursor hidden after a paste (B17).
- Add, edit and delete rows: a full-screen form with one growing text field per column; Cancel with changes asks Save / Discard / Keep editing; Delete row asks and keeps the row with a delete date. An empty category shows "No rows yet" with Add row.
- The keyboard changes nothing by itself (no autocorrect, curly quotes or long dashes). No hyphens added to long words (B11, found by the checker).
- New: `RowStore.swift`, `LongTextField.swift`, `EditRowView.swift`; changed `RowsView.swift`, `NameField.swift` (one class shared).
- One F2 screen test now reads the row button instead of loose text (rows became buttons).
- Tests: 19 package, 25 app, 18 screen, 0 failures; smoke check passed.
- Models: Sonnet 5.5 built; Opus checked (3 rounds; rework needed twice: hyphens, short draft).

## 12 Dec 2026 — MD9 F2 Columns: column name field (MD9-B1, B2, B8)
- The column name field is now a small UIKit text view (`NameField.swift`): Return or Done saves, pasted line breaks become spaces, autocorrect off, long names wrap.
- The first version lost typed letters (B8); the checker found it, the screen tests did not. Fixed and re-checked: F2.6 passed.
- Tests: 19 + 3 package, 16 app, 13 screen, 0 failures.
- Models: Sonnet 5.5 built; Opus checked (2 rounds; rework needed once).

## 12 Dec 2026 — B509 and B511 (0.3.16 installed 12 Dec, not committed)
- **B509:** a doctor's delete meeting a booking from another computer is named in red on Home, the register and the item page, in plain words, until it is put right.
- **B511:** the restore box lists controlled drugs the restore leaves as they are now.
- B510 measured: not a bug. B512 left as it is (Danny).
- Model: Sonnet 5.5 built.

## 11 Dec 2026 — tidy rows and the controlled-drug button — 0.3.15 (B514, B515; installed, not committed)
- **Button** (Danny: A, GO): “Make ordinary item” / “Make controlled drug” (nurse: “Ask to make …”) next to Edit item, and on the register. The tick-box strip is gone. Same confirm box (why, PIN).
- **Rows** (D4.4, new rule): cells top-aligned; register shows “entered late” as a short pill with the date under it, one name once, and folds lot, expiry and doctor under Place and By when narrow.
- Tests: program 331 passed, 1 failed (row check), 2 skipped; fixed, then layout, design scan, register and B514 tests 19 passed. Unit 1,124 of 1,124. The full program pass was not repeated after that last style change.
- Model: Sonnet 5.5 built.

## 11 Dec 2026 — 0.3.14: Inventory reports (B502–B508, B513; installed, not committed)
- **A doctor books alone** (Q122, Q123): no witness field or witness needed for any controlled-drug action. Nurses unchanged. This replaces Q15/F12.5 for doctors.
- **Delete item** (Q124, Q125): one button and one confirm, whatever the stock; nothing is erased, “Show deleted” and “Bring back” return it. A controlled drug: doctor only, PIN and reason, stock booked out in the register. Several ticked items can be deleted together.
- **Words** (Q121, Q126): “Take out” instead of “Dispense”; “in stock · in N places” instead of “on hand · lines”; “52 days left”. Take out is greyed when nothing is in stock.
- **Format 3:** an older version waits and asks to be updated instead of refusing a doctor's entries. Install on both Macs.
- **Test mode:** MD_TEST_HIDDEN=1 runs program tests without showing the window (test mode only).
- Fresh check (Opus 5.5, separate agent): 1 high, 2 medium, several low; fixed except B509, B510.
- Tests: unit 1,123 of 1,124 in the last full run (one Library timing test, passed when run alone, 52 of 52); program tests 331 passed, 1 failed (B423), 2 skipped; fixed by one column width, then layout, screen check and design scan files 9 of 9. Then, on Danny's “check, then install”: click logic check (12 actions, about 59 ways) and reliability check by a fresh agent (Opus 5.5); five small defects fixed (B513). Last full run: unit 1,124 of 1,124; program 329 passed, 1 old expected word (fixed, passed alone), 4 skipped, of which the two installer checks passed after the build; the two older-program checks stay skipped. 0.3.14 installed in Applications and put in both Latest Version folders (0.3.13 removed from each).
- Model: Sonnet 5.5 built.

## 9 Dec 2026 — Library, Stage 8 testing (not committed)
- Attacked five times by Opus 5.5, fixed by Sonnet 5.5: B449–B478 (BUGS.md), all fixed; the fifth round found nothing. Model record: Stage 8 needed no rework from Danny.
- “Delete for good” wipes the files 3 days later (Danny: A). Links up to 2,000 letters. Pilots and other non-medical staff no longer see Library lines in Activity.
- What a user notices: patient names are caught in more spellings, germ guides are accepted; “Delete for good” also reaches the other computers; a restored file whose name is taken comes back as “Name (2)”; “Not here yet” replaces “Not on this computer yet” in the lists; the top search says it finds files.

## 2026-12-09 — MD5 Medical Library built (F20.1–F20.10, Stage 7; not yet installed, still version 0.3.11)
- New menu entry “Library”: folders, List / Columns / Tiles, adding files and links, sharing through the shared folder, offline copies, search inside files, preview, print, editions, check-by dates, stars and pins, rights, archive.
- **Differences from the approved plan:** (1) printing draws each page as a picture (about 190 dots per inch) with the footer, instead of pdf-lib; the plan had rejected page pictures as less sharp, so Danny should judge a real print. (2) Mac permission added so the program may ask Pages, Numbers and Keynote for a PDF copy. (3) The record format went from 1 to 2: a computer on an older version waits for ALL newer changes (stock too) until it is updated.
- Files touched beyond those the architecture names: electron/main.cjs, preload.cjs, index.html, entitlements, package.json; store door, fold, log; core xlsx reader; App, useDoor, useLibrary (new), words, Icon, Sidebar, Home, SearchBox, Settings, Activity, app.css.
- Tests changed for the new menu entry (F1.1, B70) and the new format number (the two random stress testers now follow it).
- Tests (day): unit 997 of 997; Library program tests 7 of 7; screen check, menu and request tests 21 of 21. Full pass: midnight.
- Later the same day, run with the real Pages, Numbers and Keynote (made-up files): fixed B448 (no PDF copy was ever made) and B447 (the pane could show another file's pages). 6 of 6 files converted, previewed and searchable; Library tests 7 of 7, screen check 3 of 3.
- Model: Sonnet 5.5 did Stage 7.

## 2026-12-08 — 0.3.11: Home fills the window too (B446, Danny's answer); Home's notice no longer doubles the gap above the tiles (B443)
- Tests (day): screen check 3 of 3 (Home now included in the width measure), Home notices test 2 of 2. Built; installs when Danny quits the program (replaces the waiting 0.3.10).

## 2026-12-08 — 0.3.10: Danny's design flaws B443–B446 (Q99 = B, Q100 = B, Q101 = A)
- Why: Danny's screenshots of 8 Dec: no gap under the Item list's filters; the “Give the right to…” row read as Dr G.'s; a doctor without a PIN was sent to another screen; Settings and Activity narrower than the rest. Question page: https://claude.ai/artifact/NZYnAG8i4eSJhivQsQYqXj.
- B443: the boxes of every screen stand 16 px apart (were 0, 12 or 24 on 7 kinds of screen). B446: Settings and Activity fill the window.
- B444: any doctor adds a doctor from her own line (“Add a doctor…”, a small box); no row under the list; nobody removes the Head Doctor's right (no ✕ on her line; the store refuses it). Management still names the first doctor under the list, once.
- B445: a doctor with no PIN chooses it twice inside the box she is in, saved with the step; “Set my PIN” / “Change my PIN” on her own line; Home reminds her until she has one.
- Screen check: two new measures (gap between boxes, screen width). New tests: packages/store/test/b444-b445.test.ts (4), tests/app/b444-b445.spec.mjs (1). Old tests changed to the new rule: 5 store tests (B260 → B444), 5 program tests (old buttons).
- Tests (day, §0.11): unit 972 of 972; program tests for the changed screens: 97 passed, 5 failed on old buttons, those 5 changed and passing, plus the new one; screen check 3 of 3. Full pass: tonight at midnight.
- Model: Opus 5.5 did Workflow B steps 1–10 for this change.

## 2026-12-08 — tests only: B426 closed, B429 closed (not reproducible)
- Why: every full run ended with "Worker teardown timeout" (B426), and one run on 7 Dec failed its first test (B429). Danny asked to fix both.
- B426: one test (final-fix7 › B395) left a program open: it ended with typed counts, so closing asked "Counts not saved yet" and waited. The test now empties its boxes; that file's close stops a copy that hasn't closed in 8 s. A new last test (zzz-handles) fails and names the program if any test leaves one open. The program itself is unchanged.
- B429: not reproducible (3 of 3 right after a fresh build; every full run since 7 Dec passed it). The suspected sign-out race was measured and ruled out (0 of 24, slowed 20×). No change.
- Tests: unit 968 of 968; program 319 passed, 0 failed, 2 skipped; no teardown timeout.

## 2026-12-08 — 0.3.9: one search box per screen (B441, Q97 = A, Q98 = A)
- Why: in the walkthrough Cara typed "gauze" in the top-bar search on the Item list; a drop-down covered the table and the list did not filter, because the list had a second box of its own. Danny's answers on https://claude.ai/artifact/PmdFNFJKnmukmzwJNErmvs: Q97 A, Q98 A.
- On Item list and Count a bag the top-bar box now searches that list (placeholder "Search items…" / "Find in this list…"), with no drop-down; the lists' own boxes are gone. Everywhere else it finds staff and stock as before. It stays in the same place on every screen.
- Q98: the top box empties on every screen change; Count a bag opened from the menu starts with an empty search (typed counts stay); Back from an item to the Item list brings the words and the filtered list back.
- Count a bag keeps "Find in this list" rather than "Find in this bag" (said in chat): the Store is counted there too.
- Screen check: a new measure, one search box per screen (fails on 0.3.8 in 18 places, passes now), and a B441 test of the whole flow.
- Tests: unit 968 of 968; program 318 passed, 0 failed, 2 skipped (B426 teardown notice only); built-program tests 29 of 29 after the build.

## 2026-12-08 — 0.3.8: a steady top bar, said once, no builder words (Q92–Q96)
- Why: Danny found Sign out dropping to a second row on every item page, and the same explanation two or three times on a screen (7 Dec). His answers on https://claude.ai/artifact/EpoFvnS9JGRXdL42jF6H3c: Q92 A, Q93 A, Q94 A, Q95 B, Q96 GO.
- B436 (Q92): the top bar says "Item" with "Inventory › <list you came from>"; the item's name is the page heading, once. Sign out and the sync light stay in the same place on every screen.
- B437 (Q93): "Only doctors and nurses change stock…" is said once, on Home, as a note with ✕; gone from Item list, Store and bags and the item page. Count a bag keeps its short reason next to the greyed-out boxes.
- B438 (Q94): plan codes, builder notes, the empty "Used on EDP cases" and "This week on the roster" boxes removed; Roster and Patient Archive keep "Later".
- B439: headings no longer repeat the title ("All changes", "All stock takes"); an item's own movements say "this item" and name only the place. B439a: the first try read "from in Bag 1", caught by the full pass and fixed.
- B442 (walkthrough): a message about one person's change ("Dispensed 2 …") showed to the next person who signed in; signing out now clears the messages.
- New rules D12 steady frame, D13 say it once, D14 no builder words, D11.4 walkthrough per kind of user before every version (~/.claude/DESIGN-RULES.md; this app: R12–R14 in docs/design/LAYOUT-RULES.md). The screen check measures D12–D14.
- Tests: unit 968 of 968; program 315 passed, 0 failed, 4 skipped (the two installer checks then run after the build: 17 of 17 installed-program tests passed). The known teardown notice B426 only.
- Open: B441, two search boxes on list screens, a question for Danny.

## 2026-12-07 — 0.3.7: design rules part 2 (Q89 = GO); fold the menu by dragging (Q90 = A); no "Comes from" (Q91 = A)
- Why: Danny's GO after the before/after photos of 40 screens (https://claude.ai/artifact/D5HKX2vMNdspkoMurrkHp8), and two thoughts of his the same day.
- Part 2 (docs/design/LAYOUT-RULES.md R2, R3, R6): every hand-typed text size in app.css now uses one of the six sizes, every gap a step of the 4-px grid (203 values; a tie goes down), buttons 32 / 26 px, tick boxes, search and sync ≥ 24 px. Measured on 40 screens × 3 widths: text sizes 19 → 6, texts under 12 px 813 → 0, gaps off the grid 18,907 → 0, button heights 3 → 2, small targets 36 → 0; the built program measures exactly as the After photos (120 of 120 alike).
- The screen check (tests/app/layout-rules.spec.mjs) now also checks sizes, grid, button heights, targets, and that nothing covers a button.
- Found by the full test pass and fixed: B432 (item page: Edit and Archive under the next box, an old 600 px rule from 0.3.3), B433 (the REAL DATA tag needed a 32 px band).
- B434 (Q90 = A): no "Fold the menu" button; dragging the menu's edge left of 120 px folds it into the icon strip, dragging it right opens it again at the width it had; ⌘\ and the arrow keys still work.
- B435 (Q91 = A): a person's Details no longer show "Comes from" (a builders' note about which list the person is kept in).
- Tests: unit 968 of 968; program 316 passed, 2 skipped, 0 failed (the known teardown notice B426 only). Colours unchanged (F53).

## 2026-12-07 — Auto-install no longer misses a quick quit and reopen (B431)
- Danny quit and reopened 0.3.4 and still had 0.3.4: the waiting installer needed about 20 s after a quit, found the program open again and gave up.
- apps/desktop/scripts/install-local.cjs now copies and checks the new version while the program runs (hidden in Applications), swaps it in about 2 s after a quit, and if it is reopened first, waits for the next quit instead of giving up.
- Tested with a stand-in program in a scratch folder (reopen after 0.4 s and 1.0–2.2 s; then a normal quit: installed in 3–4 s). 0.3.6 is now installed on Danny's Mac; 0.3.4 is in the Trash.

## 2026-12-07 — 0.3.6: design rules part 1, labels stay on one line (B430; Q88 = A)
- Why: Danny found the program "clunky", text breaking onto two lines. The screen check counted 100 broken short labels (35 different) at 1470, 1240 and 900 px.
- New rule book docs/design/LAYOUT-RULES.md (10 areas after Apple's Mac guidelines and WCAG 2.2 AA, each with a measure). Part 1 built: R5 (short labels on one line), R7 (tables), R8 (window sizes).
- Tables keep fixed column widths and, when their own space runs short, give way in Danny's order (Q88 = A): Category, then Place (then shown under the item's name), then Required. Item, On hand, Stock and Expiry stay.
- Heading "Password on this computer" is now "Password here" (the full words as a tooltip). The top bar puts the search on its own row below 1100 px; Overview and Home tiles move to a new row before their words break; summaries break only between parts.
- Files: apps/desktop/src/screens/StockList.jsx, ItemList.jsx, Overview.jsx, Settings.jsx, styles/app.css, package.json (0.3.6); new tests/app/layout-rules.spec.mjs (2 tests); docs/design/.
- Tests: screen check after: 0 broken labels (before 100). 968 unit passed; program 316 passed, 2 skipped; the run ends with the known teardown timeout (B426).
- Not done: part 2 (19 text sizes, 151 texts under 12 px, 1,496 spacings off the grid, 4 button heights, 5 small targets) waits for Danny's GO. Colours unchanged (F53).
- Also: a general design rule book for all of Danny's apps now lives in ~/.claude/DESIGN-RULES.md (outside this repo), loaded in every session.

## 2026-12-07 — Every Mac build installs itself on Danny's Mac (Danny's request)
- Danny: "Please always install the latest Version on my Computer right away as well as save the latest version in the said places." New apps/desktop/scripts/install-local.cjs, called by latest.cjs after both Latest Version folders are filled.
- Program closed: the new version goes into Applications at once. Program open: it is never quit for him; a background helper waits (checks every 15 s, up to 24 h) and installs as soon as he quits it. A newer build replaces an older waiting one.
- The old copy goes to the Trash (recoverable). The new copy is checked (version, both chips) before the old one is moved; anything wrong: the old copy stays. Data is not touched. Log: ~/Library/Logs/REACH Medical Suite install.log.
- Tested in a scratch folder (MD_INSTALL_DIR): fresh install; replace (old to Trash); wrong version refused, old kept; "open" (a stand-in process) → waited, then installed 40 s later once it ended. Test files and test log lines removed afterwards. Then started for real: 0.3.4 is open, so 0.3.5 waits for Danny to quit it.

## 2026-12-07 — Doctor wording and a ✕ on Home notices (B427, B428; Q86 = A, Q87 = A)
- Why: Danny's test doctor read "only a doctor changes this" although she is a doctor; she was refused because she isn't on the doctors' list yet, which the words didn't say. And three information notices stayed on Home for a week with no way to put them away.
- B427: the controlled-drug box on an item page now tells a doctor what is missing and who fixes it. Not on the list: a doctor on the list adds you (Controlled drugs › Who may approve controlled drugs). View level: Management raises it. No code yet: it is typed at sign-in. Everyone else still reads "only a doctor changes this". The rule itself is unchanged.
- B428: a ✕ at the end of "… set up a new computer", "Wrong passwords/PINs typed for you" and "… named Head Doctor without a handover". Closed on this computer, for that person only, and kept after a restart. A new event (another computer set up, another wrong password) shows the notice again. Jobs and red warnings have no ✕.
- Files: apps/desktop/src/screens/ItemPage.jsx, screens/Home.jsx, App.jsx, styles/app.css, package.json (0.3.5); new test tests/app/b427-b428.spec.mjs (2 tests).
- Tests: 968 unit passed; program 313 passed, 2 skipped, 1 failed: the run's first test timed out signing in (passes 3 of 3 alone; B429, open). B426 teardown timeout again. Screens looked at: the ✕ sits at the end of the strip without covering text; the doctor sentence wraps inside the box.

## 2026-12-07 — Both Latest Version folders kept up to date by the build (Danny's request)
- Each Mac build (`npm run dist:mac -w apps/desktop`) now also puts the newest installer into the shared iCloud trial folder › Latest Version, so Dr L.'s Mac always finds it there. The folder is found from this Mac's own sharing setting, not written into the code. It copies first, checks the copy, then removes older installers, naming each.
- Tested: a dummy older installer in each folder was removed, the sharing files left alone; a new program test (b424) fails if the shared Latest Version holds anything but this version's installer.

## 2026-12-07 — 0.3.4: one installer for every Mac (B424, B425, Q85 = A)
- Why: 0.3.3 ran 10–60 times slower on Danny's Mac because the Intel installer had been used on an Apple-chip Mac; the two installers looked the same once opened.
- One installer, `REACH Medical Suite 0.3.4.dmg`, for Apple-chip and Intel Macs; its window says the version. The build puts it alone into release/Latest Version (and refuses if it doesn't hold both chips).
- If the program ever runs translated, a red band above every screen says so and how to fix it.
- A test checks the copy in Applications is made for this Mac's chip.
- The 0.3.4 installer also replaces 0.3.3 in the shared iCloud trial folder › Latest Version.
- Tests: 968 unit; 311 program passed, 2 skipped. B426 (a slow close at the end of every full run, older than this change) written down, open.

## 2026-12-07 — Latest Version folder (Danny's request)
- `apps/desktop/release/Latest Version/`: the Apple-chip 0.3.3 installer, and the Intel one in a subfolder `Only for Intel Macs/`. Byte-for-byte copies (checked with cmp), each opened and checked for its chip. Then, on Danny's word, the 24 old Mac installer files (0.1.0–0.3.3 and their .blockmap files) deleted from release/; kept: Latest Version, the Windows 0.1.0 installer, and the mac, mac-arm64 and win-unpacked build folders the tests use. Not in Git (release/ is ignored).
- Shared iCloud trial folder › `Latest Version`: the Apple-chip 0.3.3 installer for Dr L. (checked identical). Her Mac noted in HANDOVER: MacBook Neo, Apple A18 Pro, 8 GB, macOS 26.6.2.
- Found the same day: 0.3.3 slow because the Intel build was installed (B424, B425, Q85 open).

## 2026-12-05 — 0.3.3: Danny's findings on 0.3.2 (B420–B423; Q84 = B)
- **B420:** the Item list search box shows one ring round the box, no second rectangle round the text.
- **B421, B422:** columns no longer move while typing in a search (Item list, Staff) or when a nurse becomes a doctor (People and access).
- **B423 (Danny's screenshot, 5 Dec):** in a narrower window (about 915 px) the columns no longer squeeze together. Widths are shares of the table; the No. column and the + − buttons keep fixed room; badges wrap inside their cell; when the + − column shows, the other columns give up a little room so the Item column keeps its share; a word too long for its column breaks with a hyphen. In a very narrow window (about 850 px or less with the menu open) Store and bags, the Item list and People and access scroll sideways, with a visible scroll bar, instead of chopping words.
- **Q84 = B:** Management who aren't doctors or nurses don't edit items (nothing changes).
- **Tests:** 968 unit + 306 program pass; installed 0.3.3: see AUDIT. New: b420-layout (3 tests; B423 checks 800/920/1100/1400 px as a manager and as a nurse, and failed on the 3 Dec layout).
- **Installer:** 0.3.3. A 0.3.3 built earlier on 5 Dec (08:28) still had the pixel widths; it was never handed over.

## 2026-12-03 — 0.3.2: edit items, categories, controlled-drug names (Q82 = A, Q83 = A; B415–B419)
- **Q82 = A (B415, B416):** an **Edit item** button on every item's page (name, category, unit). A name another item has, the same name as a controlled drug, mixed alphabets or an empty name are refused and say why. In the Item list a tick box beside each number; tick several, pick a category, **Put N in category** (one save; controlled drugs are left out and counted). Every change shows in Activity.
- **Q83 = A (B417):** any doctor (on the doctors' list) changes a controlled drug's name, unit or category, with her PIN; nurses see no Edit on a controlled drug. Archiving, restoring and the other changes to a controlled drug stay with the Head Doctor. The register shows "Earlier name: …" on screen and when printed.
- **B418 (found while building):** an item that waits for a doctor (a name close to a controlled drug) can't be renamed out of the wait; no Edit on its page until a doctor decides (category still changes in the Item list).
- **B419 (test only):** B237's one-time-password check no longer depends on the date (one-time passwords work for 72 hours).
- **Tests:** 968 unit + 305 program pass; 23 on the installed 0.3.2. New: answers-q82-q83 (6 unit, 2 program). Changed: hostile5-rules (the refusal for Management renaming a controlled drug now reads "only a doctor changes a controlled drug"), hostile5-program B237 (B419).
- **Installer:** 0.3.2. Update both Macs the same day (a 0.3.1 Mac refuses a renamed controlled drug from a doctor who isn't the Head Doctor).

## 2026-12-01 — 0.3.1: Danny's first-install findings (Q80, B413, B414)
- **Q80 (Danny's words):** any doctor on the doctors' list makes a drug controlled or not controlled alone, with her PIN and no witness. A nurse asks ("Ask a doctor to make it controlled"); any doctor approves or declines in Controlled drugs › Asked by a nurse. Import confirmations and same-name answers: any doctor (import confirmations keep the witness, as every register booking). Head handover, naming doctors and the other Head-only rights are unchanged. Both Macs check the same rule; a mark by a non-doctor from the folder is still refused.
- **Q81:** not needed for this box any more (no witness); one-time passwords stay the way for a witness on a new Mac.
- **B413** table lines in People and access; **B414** the Details box on a profile (app.css).
- **Tests:** 962 unit + 303 program pass; 23 on the installed 0.3.1. Existing tests that assumed Head-only marking were changed to the new rule (list in the build report).
- **Installer:** 0.3.1. Update both Macs the same day (the new request notes are unknown to 0.3.0).

## 2026-12-01 — Q77–Q79 answered (all A); Q78 and Q79 built
- **Q77 = A:** a bag with two lots that each have a required amount carries the larger one (already built in B386).
- **Q78 = A:** Restock has optional "Lot (if it's a new lot)" and "Expiry". A different lot or expiry goes onto that lot's line in the same place or a new line there, in one save; Activity shows it. Controlled drugs still use Receive.
- **Q79 = A:** the "Take it over?" box and the restore preview list this Mac's work that will be refused after Yes ("Do it again after taking over").
- **Found while building:** B410 (rare 3-Mac shape of B392: a register move kept on a refused move), written down as a known limit.
- **Tests:** 957 unit + 301 program pass; 23 on the installed program. Installer 0.3.0 rebuilt with these changes. f9-restock and final-b372 now find the amount box by its label (the box has three fields now).

## 2026-12-01 — Final normal-use rounds 3–7 done; version 0.3.0 for the trial
- **Rounds:** final normal-use rounds 1–7 (30 Nov – 1 Dec, Q76 = B) after hostile rounds 1–9. Rounds 3–7 found and fixed B372–B407: readiness per item per place over all lot lines (B386), a bag's required amount kept when a lot is archived (B394), clock tolerance 20 min between two Macs (B383), the restore box names every change it undoes and keeps (B377, B385, B387, B403), controlled-drug count boxes name the lot (B396), two Managers' settings no longer undo each other (B393), a controlled take-out after a waiting restore keeps its register line (B406), stock lists for deliveries go to the Store (B404), and plain words throughout To check and Activity (B376, B388, B397, B398).
- **Known limits written down:** B391, B392, B408, B409 (see HANDOVER). **Questions for Danny:** Q77 (B386), Q78 (B399/B405).
- **Tests:** 930 unit + 299 program tests pass (1 Dec 2026); 23 on the installed program. Every fix has a test that failed with the fix undone. Random testing in rounds 4–7: about 55,000 new seeds on 2 and 3 Macs with crashes mid-write and long absences, plus replays of every earlier failing seed.
- **Installer:** 0.3.0 rebuilt (Apple chip and Intel), unsigned (B189 waits for Danny's Developer ID).
- **Test changed on purpose:** stage7 B31 (below-zero note now names the line, B379); b136-import-names (a sheet without a required column starts on the Store, B404); final-b373, answers-program B353, answers-screens Q67, final-fix4, final-b402 (see the fix reports).

## 2026-11-30 — Q72 = A built: one record for a controlled drug (B250, B251; B299 still open)
- A controlled drug's shelf numbers are now worked out from its register lines, on every Mac, the same way. Nothing else changes them, so the register and the shelves cannot disagree after two Macs act at once.
- Code: `packages/store/src/cdShelves.ts` (new), used by the store. Existing data is converted the same way when it is read; nothing is written.
- Tests: `packages/store/test/answers-q72.test.ts` (7, including B251 and the DEMO side); `tests/app/answers-screens.spec.mjs` Q72 count screen.
- Checked on 30 Nov: unit suite 817 pass; full program suite 276 pass. Two items noted, not caused by this change: a timing test (`hostile2` 20,000 forged events) failed once under load and passed on its own; a temporary test file (`zz-final-dbg`) fails without its seed.

## 2026-11-28 — Hostile round 2: 33 bugs written down (B116–B148), not fixed yet
- Second hostile round on Danny's request: about 180 scenarios (rules engine, the two-Mac guide end to end, the real-data loading, screens, protections). Every finding reproduced.
- Worst: guide step 10 can't be done (B130); a controlled drug of another strength joins the wrong register (B133, from the round-1 name fix); offline work can vanish or be split (B116/B117); the installed program can still be debugged from outside (B122); a second set-up can wipe a shared folder (B118).
- Findings and questions Q51–Q55: https://claude.ai/artifact/JYju8exCaxietGYbGgey28. No code changed.

## 2026-11-28 — Hostile pass before installing: 35 bugs fixed (B81–B115; Q46 = A, Q47 = B, Q48 = A, Q49 = A, Q50 = A)
- **Sharing protections:** on the real side every change, from this Mac or arriving through the folder, is checked against the rules at the moment it was made (who may do what), in time order, so both Macs always agree; refused changes are listed in Settings › Sharing. Broken lines never stop a Mac; frozen stock takes and register lines can't be replaced; a clock far ahead waits; a new folder gets the whole history; one sync at a time; links in the folder never followed; a Mac with its own data can't mix into another's folder.
- **Rights:** nobody changes their own profession or names themselves first doctor; only doctors and nurses book controlled drugs; a doctor at View approves nothing and the only doctor can't be lowered to View; the Head Doctor is the one named last; a doctor needs the medical code before changing stock.
- **Restore:** not while sharing; DEMO and real backups never cross; rights never set back.
- **New computer:** Home shows for a week who set up a new computer.
- **Installed program:** no Developer Tools, no reload.
- **Loading the real files:** batch numbers stay numbers unless Excel formats them as dates; more expiry dates read; only known unit words; duplicates added correctly; guesses and left-out rows shown in the preview; a guessed controlled-drug amount keeps its note; two sheets to one place refused; controlled drugs recognised however written; the first set-up makes the Store (B115). June people read more carefully.
- **Screens:** Escape or a click beside an open drop-down no longer closes the box around it; the list closes with the screen; Back waits while a box is open or you type; the drawer closes when the window widens; Item list count, archived category, below zero, expired; readable colours (4.5 : 1); drop-downs announced to screen readers; menu width by keyboard.
- Guide updated: Danny names Dr L. the first doctor after she joins (https://claude.ai/artifact/KmxewCatv5nryVCoFRzmdp, version 4).
- Tests: 249 unit (+48), 126 program (+8); 35 fixes each undone made a test fail; installers 0.2.0 rebuilt and their own test passes.

## 2026-11-28 — A10: the trial on two Macs (Danny's GO; Q1 = A, Q2 = A, Q3 = B, Q4 = A, Q5 = A) · version 0.2.0
- **Sharing through a shared folder (Q1 = A, Danny's idea):** Settings › Sharing with other computers › Pick the shared folder. Each Mac appends its own change messages to its own file there and reads the others' every 15 seconds; the same messages the future server will carry, so nothing is rebuilt when it comes. Passwords and PINs never go into the folder. A half-synced line waits for the next read. Shows the folder, this Mac's file and when the other Mac's changes last arrived.
- **Joining:** on a new Mac's first-start screen, “Joining another computer? Pick the shared folder…”: the people arrive, the person picks their name and sets their own password (never a second copy of the person).
- **One app with a DEMO / real switch (Q3 = B, Danny's choice):** on the sign-in screen and in Settings: “Use real data…” asks, then restarts into the real side (red stripe, no DEMO); “Use DEMO data…” goes back. Remembered on the computer. `npm run trial` and the ~/Applications launcher still open the real side.
- **Installers 0.2.0:** REACH Medical Suite-0.2.0-arm64.dmg (Apple chip) and -0.2.0.dmg (Intel), unsigned (Q4 = A: “Open Anyway” once).
- **Guide for Danny and Dr L.:** https://claude.ai/artifact/KmxewCatv5nryVCoFRzmdp (FileVault, install, switch, folder, set-up, medical code, first doctor, nurses).
- **B80 fixed (found while testing):** two changes in the same millisecond could be put in the wrong order; now each is at least 1 ms after the last.
- Tests: 201 unit, 118 program (two copies of the program sharing one folder; the switch); the built app tried: it restarts itself into the other side. A real staff member's first name was kept out of every project file (“Dr L.”).

## 2026-11-28 — A9 restock rights and A7 real-data trial (round 2: Q42–Q45, GO in chat)
- **A9 (B78):** only doctors (Head Doctor included) and nurses change stock, at Work or Manage level: restock, take out, move, count, add, edit, archive, delete a mistake. Checked by the store, not only the screen. Cara (Manage, Other) now sees “Only doctors and nurses change stock” instead of the buttons. Freezing a stock take and loading the medics' Excel list stay with Management (Q45 = A); the controlled-drug register keeps its own rules. Settings › People and access marks anyone at Work or Manage who isn't a doctor or nurse. **Older copies (like Danny's) must set each person's Profession, or nobody can change stock.**
- **A7 (B76):** a separate “real trial” copy on this Mac: `npm run trial` or the app ~/Applications › REACH Medical Suite – real trial. Own data folder (~/Library/Application Support/REACH Medical Suite – real trial), no DEMO data, a red stripe and “– real trial” in the window title. Its stock-list check reads the must-fix rows where it is safe (counts with a unit, “Full”, sums, two expiry dates → the earlier one, impossible years → no expiry, a lot that is a date, duplicates added together); every guessed line carries “To check” with the reason, a filter and a Checked button. Rows that can't be read are left out and listed. People: “Load people from the June app…” (trial only): names, jobs, professions from the job; no training records (the June app invented them). The nurses' program keeps the strict rule.
- Measured on the real files with the trial check (counts only): Store 378 rows, all load, 24 marked; bags 527 rows, 522 load, 51 marked, 5 left out; 18 bag rows have no number in any month and come in at 0. June app: 4 people (Physician, Midwife, 2 Nurses); the System Administrator placeholder left out.
- Tests: 197 unit (9 new), 116 program (3 new); 9 older tests now act as Dr Ben (Manage, Doctor) where they changed stock as Cara. Each new rule undone made its test fail (6 of 6).

## 2026-11-28 — Danny's requests A1–A6 built (Workflow B, GO on the page, all answers A)
- **A1 icons (B70):** one icon family (Lucide, ISC licence kept in the built program); Settings is a gear; every menu entry has its own icon (Activity and Stock takes, Item list and Patient Archive no longer share one).
- **A3 look (B72):** teal #0E7490 instead of indigo; labels in plain case; body text 14 px; no bar beside the selected menu entry; tags read “Later”. Every drop-down has the shape and height of a text box, and its open list is the program's own (mouse, arrows, Space, Enter, letters, Escape). Written up for EDP F53 in docs/reach-notes.md.
- **A2 sidebar (B71):** drag its edge (180–320 px; double-click: 220), fold it to a strip of icons with the button at the bottom or ⌘\ / Ctrl+; remembered on this computer.
- **A4 Back (B73):** every screen opened from another has “Back to <where you came from>”, with filters and scroll kept; ⌘[ (Mac) / Alt+← (Windows); the menu starts a new path; typed counts still ask first.
- **A6 (B75):** “Head Doctor” on the person's profile (with who named them and when) and in the staff list.
- **A5 Item list (B74, F22):** one row per item with the total over every place, places, next expiry and stock; search, category, archived; opens the item page; Add item; Export CSV; the Overview's “Item types” opens it.
- **A8 plan page** shown (v2 adds Europe and the U.S. at Danny's request). **Round 2** shown: restock rights (A9) and real people in the trial (Q42).
- Tests: 188 unit (7 new), 113 program (8 new); 5 older tests changed (the Item list is no longer a placeholder; “All staff” is now “Back to Staff and training”; the fold button sits next to Settings; “Later” tags). Each fix undone on its own made its test fail (10 of 10). The program tests also redraw 6 screenshots in docs/stage6 and docs/stage7 (DEMO data, new look).
- Not yet: A7 real-data trial (after round 2), A9 restock rights (round-2 GO given 28 Nov). Committed on Danny's word: “Yes. Commit.”

## 2026-11-28 — Stage 9: handover of release 1
- Stage 8 committed first (72a9c13).
- `ARCHITECTURE.md`: new “As built” section (folders, every record type, how to build, run, test and make the installers) next to the approved target; the June folder layout marked as gone.
- `HANDOVER.md` rewritten for a stranger: what exists, how to run from source and from the installers, how to test (181 + 105), current state, known limits (no server yet, unsigned installers, restore, Excel lists), next steps for Danny, the REACH chat and the medics.
- `CHECKLIST.md` final: the archive block closed (the old public page answers 404), the June bug-hunt block closed (Q11), the ALL rules 8 of 9 (ALL.7 waits for signing and a Windows try).
- Danny confirmed nothing is missing from his original brief: Stage 1 and Stage 9 signed off. Release 1 is done.

## 2026-11-28 — Stage 8: the 12 audit gaps fixed (Danny's GO, Q31 = A, Q32 = B)
- **Real data:** B6's detailed list of real items moved to iCloud (BUGS.md keeps counts); `imports/` and installer output git-ignored; 0 real item names left in Git (B58).
- **Doctors' list (Q31 = A):** Management can no longer change a listed doctor's profession; a doctor removes them first (B63).
- **Restore (Q32 = B):** a restore sets records back with new changes; every Activity entry stays and the restore is one entry; register lines and stock takes are never touched. With a server every computer rolls back too (answers Q30) (B66).
- **Countries and names:** new records carry the base's country; Management can add a country in Settings (B59); the program's name is a setting (B61); new people and items get readable numbers (B62); set-up asks for the REACH office (B65).
- **Installers (B60):** `npm run dist:mac -w apps/desktop` and `dist:win` make REACH Medical Suite for Mac (Apple chip and Intel) and Windows. The installed Mac app was started and tested here. Not yet signed; Windows not yet tried.
- **Smaller:** the store checks must-fix rows itself (B64); a stock search result opens its item (B67); every Overview card opens a list and below zero lists only those lines (B68); Clear filters clears the place too (B69).
- Tests: 9 new unit tests, 7 new program tests; 6 older tests changed to the new rules (Q31, Q32, numbers). Each fix undone on its own made its test fail (17 of 17; 4 tests made stronger on the way). 181 of 181 and 105 of 105 pass.

## 2026-11-28 — Stage 8: audit of release 1
- Stage 7 committed first (db312d3).
- Every one of the 98 release-1 lines read against the code by two independent auditors and by me; every feature line has a test naming it (89 of 89). 71 met, 12 wait for the server as planned, 1 placeholder, 12 gaps: B58–B69 (real stock details in BUGS.md, the country stamp always PG, no installer, the name not a setting, no readable numbers for new records, Management changing the doctors' list through the profession, the store trusting the screen on Excel loading, set-up without an office, a restore cutting the log, and three small screen gaps).
- Q27 and Q28 added to DECISIONS.md (they were missing).
- Shown to Danny with Q31 and Q32: https://claude.ai/artifact/QVSu5zzS3C6S1KagJbw8oY. Nothing fixed before his GO.

## 2026-11-28 — Stage 7: all 29 bugs fixed (Danny's GO, Q27–Q29 = A)
- **Controlled drugs:** archiving, restoring, adding a place, deleting as a mistake and importing can no longer change a controlled drug's stock outside the register (B35); unticking is refused while a take-out waits, and a drug that is no longer controlled can't be approved or corrected (B36); only a current doctor gives the right (B45); 5 wrong PINs pause PIN approval for that doctor for 15 minutes, logged, and the doctor sees a note (B46).
- **Amounts:** “12,0”, “1,000” and other commas or points are refused with “for example 1000” (B32, B33, Q28 = A); above 1,000,000 is refused (B34). **Double clicks** save once, on every save button (B37).
- **People:** a password changes only with the current or one-time password, logged (B43); no all-spaces passwords (B44); set-up only by an active Manage person (B47); two offline computers can no longer leave nobody at Manage level (B48); details of people in an archived department can be changed (B50); deleting a mistaken person removes their training (B52); names tidied, at most 80 letters (B56); settings and restore check the record exists and is the right kind (B53–B55).
- **Backup and two computers:** restore with a server sends and fetches again (B29; Q30 parked); safety copies never overwrite each other (B30); a damaged version number is refused (B49); stock below zero is shown in red until counted (B31, Q27 = A).
- **Excel check:** counts typed as text, full month names and month-year headers are read; a sheet with no count column must be fixed; another lot isn't a duplicate; names compared the loading way; row numbers right after a short empty row (B38–B42). On the real files (counts only): Store 24 rows must be fixed (was 21), bags 53 (was 39). Most of the new ones are a count with a unit in the cell (52 like “2 pkt” in the bags).
- **Screens:** a register line on a phone is a card with every part labelled (B51; a 720 px minimum width was the cause); a bag line with required 0 is OK (B57, Q29 = A).
- Tests: 27 new tests (22 unit, 4 program, plus the Excel block); each fix undone on its own made its test fail (35 of 35). 172 of 172 and 98 of 98 pass.

## 2026-11-28 — Stage 7: hostile pass of release 1
- F15 committed first (c76bd31).
- Three independent testers (data, sync and backup · stock and register · people, settings and screens) and my own pass on the screens found 29 bugs, each made to happen in a test: B29–B57 in BUGS.md. 11 can lose or falsify data, 5 are security, 5 broken, 8 minor. Nothing fixed yet.
- Shown to Danny with a before/after for each and three questions (Q27–Q29): https://claude.ai/artifact/AkyM73Bj5RU7iktEmozZxc. Fixes wait for his GO.

## 2026-11-28 — F15: Training and certificates (release 1 is now fully built)
- F14 committed first (2eca1aa).
- Staff and training: two new counts, **Certificates expired** and **Due in 30 days** (active people only), and a Training column per person: Expired certificate, Due soon / required, All valid or No courses.
- A profile's **Training and certificates** panel lists each course: Valid, Expires in N days (30 or fewer), Expired, Required or In progress, with when it was done, when it expires and how long it's valid.
- Manage level: **Assign course** (only courses the person hasn't got; none for archived people), **Mark complete**, **Renew** (an expired one: the June app could never renew, B20) and **Renew early**. The date it was done is picked, can't be in the future, and the new expiry is shown before saving, worked out month-safe (31 Jan + 1 month = 28 Feb, not 3 March as in June, B26).
- Every change is in Activity as a sentence (“assigned Fire safety to Dina Test”, “renewed ACLS for Anna Example”) with old → new dates, shown as dates (found while testing: they showed as 2026-11-28).
- DEMO data: nine training records around 28 Nov 2026 (Anna's ACLS expired, Dina's BLS due in 20 days, Dina's Oxygen refresher in progress, archived Finn's BLS expired).
- Tests: 8 new unit tests, 6 new program tests; 2 F14 tests changed from “comes with F15” to the real training. 13 rules broken on purpose, 12 failed; the one that survived is a second guard already covered by the first. 145 of 145 and 94 of 94 pass.

## 2026-11-28 — F14: Staff and training (the staff part)
- F13.6 loading committed first (56899c0).
- New screen “Staff and training” (menu › Team). Everyone may look: Staff and Archived counts, people per department, and a list with department, REACH office, level and training. “Show archived” shows archived people faded; the counts never include them.
- A profile per person: details (email, REACH office, staff number, added when and by whom, where the list comes from), Training (comes with F15) and This week on the roster (comes with F16, release 2). Search opens it.
- Manage level adds people (name, job, department, office, email, level), edits details, archives (with a confirm box), restores, and deletes a person added by mistake within 24 hours (logged). Levels, passwords and professions stay in Settings › People and access.
- New on each person: **email** (optional; one already in the list, archived people too, is refused; stored in small letters) and **office** (one of the six REACH offices). The DEMO people got example.org emails and offices.
- Tests: 5 new unit tests, 6 new program tests; the F1 menu test no longer expects Staff to be “coming”. 11 rules broken on purpose, each made its test fail. 137 of 137 and 88 of 88 pass.
- Found while looking at the screenshots: the profile header was centred and the profession badge had no colour: both fixed.

## 2026-11-28 — F13.6: loading the Excel lists (Q26 = A, A, A)
- F13 and the Head Doctor committed first (22a3fd0).
- After the check, a list with no row to fix shows “Prepare loading…”: a preview of exactly what would be loaded, before anything is. Per sheet a place: the bag with the same name, the Store for the stock-take sheet, otherwise a new bag named after the sheet; each can be changed or the sheet skipped. Per row the newest month with a number, shown e.g. “28 pack (SOH FEB)”. Required amounts come in for bags only.
- Loading is one save (all or nothing), Manage level only, refused while any row must be fixed. A line already there (same item, place, lot and expiry) gets the number as a count; otherwise a new line, and new items as needed. Logged as “imported the stock list …”.
- Controlled drugs never come in as ordinary stock: rows of an item that already is one, and rows ticked “controlled drug?” in the preview, wait under Controlled drugs for the Head Doctor. The Head Doctor confirms each as a controlled drug (with a witness, through the register; opening it if new) or, for a ticked row, as not one (then it loads as ordinary stock). Everyone else sees them but can't decide.
- Tests: 6 new unit tests, 1 new program test; 10 rules broken on purpose, each made its test fail. 132 of 132 and 82 of 82 pass. Real files: still refused for loading until the medics fix the must-fix rows (21 in the Store sheet, 39 in the bags).
- Found while testing: the witness box in the waiting list had the browser's plain look (B8) and the Head Doctor badge stretched: both fixed.

## 2026-11-28 — One Head Doctor
- Danny: “No. We just stick to one head doctor.” Changed from several to exactly one: ticking Head Doctor for another doctor takes it from the first, in the same save. Should two computers name two while offline, the one named last counts. Tests changed to match; two rules broken on purpose (naming a second keeps the first; two named both count), each failed. 126 of 126 and 81 of 81 pass.

## 2026-11-28 — Notes for the REACH chat
- Danny: “make sure that the changes are being recorded for the REACH Ecosystem”. New file `docs/reach-notes.md`: what this app changed that touches REACH (profession and medical code on people, Head Doctor and doctors' list as this app's own rights, the controlled flag EDP will need, backup and log shapes), and what the REACH chat may want to decide. This app doesn't edit the REACH folder (R13). Row added to PLAN › Belongs elsewhere.

## 2026-11-28 — Head Doctor built (F12.12–F12.15)
- People and access: a Profession per person (Doctor, Nurse, Other), set by Management. Someone set to Doctor is asked for their own medical code when they sign in; it must be unique; it's logged and shown on the doctors' list. The program takes it on trust.
- Only a doctor with a code can be on the doctors' list. Management ticks Head Doctor for doctors on the list (several allowed); with only one doctor, that doctor is Head Doctor automatically. Without a Head Doctor, Management sees a red note on Home.
- Item page: a “Controlled drug” box. Only a Head Doctor can tick it; a confirm box asks first, needs a witness and opens the register at what the shelves hold. Unticking asks why; the register stays under Controlled drugs, read-only. Everyone else sees the box greyed.
- B28 closed: all six answers on the Head Doctor page arrived.
- Tests: 4 new unit tests, 4 new program tests; 5 older F12 tests now enter Dina as a doctor first. 13 rules broken on purpose; one survived at first (a weak check), the test was made stronger; now each fails when broken. 126 of 126 and 81 of 81 pass.
- Found and fixed while building: the program checked the person being given the right before checking who was giving it; a nurse on the list was told to “type your medical code”.

## 2026-11-28 — Head Doctor: Danny's answers
- Management chooses Head Doctors, nothing more; a doctor is someone entered with a medical code (Danny's own answer); several Head Doctors allowed, a lone doctor is one automatically; without a Head Doctor nobody ticks until Management names one; import suggestions wait for a Head Doctor. Parts 4 and 5 and the medical-code details still to confirm. Nothing built.

## 2026-11-28 — New idea from the medical staff: a Head Doctor
- Danny, after talking to the medical staff: with several doctors there is one Head Doctor; only the Head Doctor ticks or unticks Controlled drug, after a confirm box; Management makes a doctor Head Doctor; a nurse can't be one. Written into PLAN › Additional thoughts. It changes the controlled-drug page (drawn for “any doctor”), which is updated before Danny answers it. Nothing built.
- Redrawn on https://claude.ai/artifact/KHW4Hfihq7nSYKXzSF2HqG (replaces https://claude.ai/artifact/XD9tDFYMWBteb9EnNto29r): the four views and six choices, with the B28 fix. Checked: every person and option changes its picture, no sideways scroll at 375 px, no console errors.

## 2026-11-28 — Q26 answered (A, A, A); new idea: only a doctor marks a controlled drug
- Q26 = A, A, A, typed in chat (the page kept only part 1: bug B28, written down, not yet fixed). Per row the newest month is loaded; each sheet goes to the bag with its name or becomes a new bag, shown in the preview; controlled drugs come in through the register with a doctor and a witness.
- Danny's new idea, written into PLAN › Additional thoughts: only a doctor can turn an item into a controlled drug, with a box. It goes through Workflow B and is shown before it is built; loading the Excel lists (F13.6) waits for it.
- Shown on https://claude.ai/artifact/XD9tDFYMWBteb9EnNto29r: the box for each person, three choices with proposed answers. The page carries the B28 fix: a click can no longer be overwritten by an older saved copy, and it says when an answer is saved. Checked: every option changes its picture, no sideways scroll at 375 px, no console errors.

## 2026-11-28 — F13 built (Excel loading waits for Q26): backup and import
- F12 committed first (b90c3e7).
- Settings › Backup and import (Manage level only): Export backup (the REACH shape: app code MD, data version, when exported, the data; no password or PIN check values); backups on this computer, one a day when the program opens, the last 30 kept (the server's nightly backups come with the server, REACH SD2); Restore from a file or from the list.
- Restore: refused with the reason for a backup with no stock, with no people, from the June app, damaged or from a newer version (B15). Otherwise a table of now vs after, a tick to confirm, a copy of today saved first, then everything is replaced in one step and every screen shows it at once (B2). An older backup is carried forward to this version (B3). The backup's time is shown in base time.
- Check a stock list (Excel): reads .xlsx files without any added library, finds the columns on every sheet whatever they are called, and lists the problems before anything is loaded (B6): impossible dates (1900, month 13), two dates in one cell, the same item twice in one place, lot numbers that look like dates, double spaces, missing units. “NA” counts as no expiry. Rows marked “must fix” are fixed in the medics' spreadsheet; the list can be copied for them. Run on the real files (counts only, nothing stored): Store 21 rows must be fixed, bags 39.
- Loading the lists waits for Q26 on https://claude.ai/artifact/7kAfkVHZnQhMK6PKY28iie: which month is “now”, what happens to each sheet, how controlled drugs come in.
- Tests: 12 new unit tests, 8 program tests; F5.3 now skips the hidden file pickers. 13 rules broken on purpose, each made its test fail. 122 of 122 and 77 of 77 pass.
- Found and fixed while building: dates like 31/13/2027 were accepted; 193 “NA” cells were counted as bad dates; a restore box showed the time in UTC.

## 2026-11-28 — F12 built: controlled-drug register
- Q25 committed first (c6cc96b).
- Controlled drugs (menu): one card per drug with its balance and where it is; the register below with When, Line (Opening / In / Out / Moved / Correction), amount, running balance, by, doctor and how, witness, reason or case. Lines can't be edited or deleted; a doctor adds a correction line naming the original. Every booking also moves the stock line in Store and bags, saved together; if the two ever disagree, the register says so.
- Taking out: a doctor takes it out personally (with a witness). A nurse, or a Manage-level person who isn't a doctor, needs a doctor: “Doctor is here” (the doctor types their own PIN on this screen), “Ask a doctor” (a request; nothing comes off until approved; red count on the doctor's menu; Approve / Ask / Refuse; a refusal stays, crossed out), or “Emergency, no doctor reachable” (reason and witness required; booked at once; red on Home and in the register until a doctor approves or asks about it).
- Witness on every line: never yourself, never the approving doctor; a doctor who witnessed can't approve it.
- Receive (witness, no doctor; joins the same lot or starts a line), Move between the Store and a bag (Q25 = A: a Moved line with a witness, no doctor, balance unchanged), more than the balance refused.
- Who may approve: only a doctor gives the right, never to themselves; ✕ removes it; the last doctor can't be removed; changes are logged and listed for every doctor. With no doctor at all, Management sets the first one, once. Manage level gives no right here.
- PIN: each doctor sets their own (4–8 digits, not a row), kept on this computer only as a check value. DEMO doctor Dr Ben Sample uses 1234 until he sets his own.
- Data from before F12 (a drug with stock but no register): a doctor opens the register at what the shelves hold, with a witness, once.
- DEMO data: Dr Ben Sample has the right; Morphine's register opens at 5. The “comes with F12” notes in F9 and F10 are gone.
- Tests: 14 new unit tests, 12 program tests (one per F12 line, plus old data). 17 rules broken on purpose; one survived at first (Manage changing the list behind the screen), the test was made stronger; now each fails when broken. 110 of 110 and 69 of 69 pass.
- Found and fixed while building: a take-out whose kind wasn't stated was booked as an emergency (now refused, never guessed); an older copy of the program had no way to open the register for stock already on the shelves.

## 2026-11-28 — Q25 answered: A
- Danny typed the answer in chat (the page didn't save it). Moving a controlled drug between the Store and a bag will be a “Moved” line in the register, with a witness and no doctor; the balance doesn't change. F12.1 now lists the line type “moved”; new checklist line F12.11. Until F12 is built, a controlled drug still can't be moved.

## 2026-11-28 — F11 committed; question Q25 before F12
- F11 committed and pushed (4aee299).
- Q25 on https://claude.ai/artifact/STUm8975FUBe7zamEputZ5 (source `docs/stage6/cd-move-question.html`, answer in its `q25` collection): when a controlled drug moves from the Store into a bag, does the register record it, and who confirms it? Proposed A: a “Moved” line with a witness, no doctor, balance unchanged. Found while drawing it: the approved register demo gave each drug only one place. Checked before publishing: each of the four answers changes the register mock (2, 2, 3 and 1 lines), no sideways scroll at 375 px, no console errors.

## 2026-11-28 — F11 built: stock takes
- F10 committed and pushed first (3dbb539).
- Stock takes (menu › Stock takes): Freeze stock take now copies every line in use in the Store and bags with the date (base time), who and a label (proposed: “Stock take, Nov 2026”). It warns if counts are typed but not saved. It can never be changed or deleted: even a change message from another computer is ignored, and Activity shows it was.
- Open one: then vs now for every frozen line (−3, +4, no change); lines archived or deleted since show as removed, still with their names; lines added since are counted but not mixed in.
- Export CSV: one row per line with the stock take's label, frozen on (the base's date), at, by, item, place, lot, expiry, then, now, change. The file name carries the base's date.
- Stored as change messages like everything else, so the server keeps them and a new version can't wipe them (B3).
- Tests: 5 new unit tests, 4 program tests. 7 rules broken on purpose, each made its test fail. 97 of 97 and 57 of 57 pass.
- Found and fixed while building: the CSV wrote a negative number as '-2 (the F7 formula guard caught numbers too; now only text); clicking Stock takes in the menu while one was open didn't go back to the list; an ignored change to a stock take showed in Activity as “changed”, and an ignored delete showed “what was there”.

## 2026-11-28 — F10 built: count a bag
- F9 committed and pushed first (e64b8ea).
- Count a bag (menu › Count a bag): pick a bag or the Store (a bag first), find in the list, type what you find. Expected, counted and the difference show as you type. An empty box means “not counted” and changes nothing, even after typing in it and emptying it (B16). 0 is a real count.
- Typed counts are kept by the program, not the screen: searching, switching place and coming back keep them (B16). Leaving the screen, signing out or closing the program with counts typed asks first: Save counts / Throw away / Keep counting (closing: Keep counting / Close and throw them away). The next person to sign in never sees someone else's typed counts.
- A box that isn't a whole number of 0 or more turns red with the reason, and Save is refused for all of them (nothing saved).
- After saving: “Saved: 2 changed, 1 the same, 3 not counted (left as they were, not set to 0).” Counts are saved together; each is in Activity (“counted … 30 → 28”, or “the same as before”). Two people counting the same line from the same start, who disagree, are flagged (F3.5).
- Controlled drugs are shown in the count but counted in the register (F12): no box to type in.
- Tests: 5 new unit tests, 6 program tests. 11 rules broken on purpose; two survived at first (an emptied box saved as 0; the next person seeing typed counts), so those tests were made stronger; now each fails when broken. 92 of 92 and 53 of 53 pass.
- Found and fixed while building: signing out with typed counts would have left them for the next person (now asks, and always clears); closing the program would have lost them without a word (now asks).

## 2026-11-28 — F9 built: restock and dispense
- F8 committed and pushed first (fa2b7f1).
- + and − on every line in Store and bags, and Restock / Dispense on the item page. One box: a whole number, 1 or more; 0, negatives, decimals and an empty box are refused with a message and nothing changes (B17); taking out more than is there is refused. Every booking is logged as “restocked” or “dispensed”, old → new (B19).
- Controlled drugs: − and + both open a note instead of a box: their stock changes only through the controlled-drug register (Q8: every movement; F12.9: receiving needs a witness), with a button to the register (F12). Closing a gap left in F8: a controlled drug's amount can no longer be changed in Edit, and it can't be moved, until the register exists. Q25 (does a move between places need its own register line?) will be shown before F12.
- Tests: 5 new unit tests, 4 program tests (one per F9 line). 8 rules broken on purpose, each made its test fail. 87 of 87 and 47 of 47 pass.
- Found while testing: my own test counted the table columns wrong (the program was right); on a phone the + and − sat in the middle of a row, now at its right edge.

## 2026-11-28 — Q24 answered: C
- When all of a line is moved away: a line with a required amount or reorder level stays, at 0, so the bag or Store shows it as missing; a line with no amount set is archived, in the same save as the move. The message after the move says when a line was archived.
- Tests: 1 new unit test, the F8.2 program test extended; 3 wrong rules tried (always archive, never archive, archive after a part move): each failed. 82 of 82 and 43 of 43 pass.

## 2026-11-28 — F8 built: item page; question Q24
- F7 committed and pushed first (605fc37).
- Item page (a row in Store and bags, or a soonest-to-expire row on the Overview): name, category, unit, total on hand; Stock by place (Store first) with amount, required / reorder at, lot, stock and expiry; Stock movements (everything logged for this item and its lines, in the Activity log's words); a “Used on EDP cases” panel that waits for F17.
- Move: all or part of a line to another bag or the Store. It joins a line there with the same lot and expiry, or starts a new one without a required amount (the message says which). The take and the add are saved together: all or nothing. The log says “moved 5 from … to …”.
- Edit: amount, required amount / reorder level, lot, expiry. The place is greyed (use Move). Whole numbers only. Only what changed is saved, so the log shows old → new. The expiry is also written out in words under the box (the box itself follows the Mac's date order and can show 12/01/2027 for 1 Dec).
- Add a place, Add item (on Store and bags; a duplicate name is refused, any capitals, archived items too), archive and reactivate lines and items (an item with lines in use can't be archived), delete for good: only Manage, only a mistake within 24 hours, after a confirm, logged. View level sees no change buttons. Every rule is also checked in the inventory store, not only on the screen.
- Q24 on https://claude.ai/artifact/1QgMRcRqYBihnspJahsjqF: when all of a line is moved away, does the emptied line stay at 0 or get archived? Built for now: it stays at 0. Proposed: C (keep it if it has a required amount or reorder level, otherwise archive).
- Tests: 11 new unit tests, 5 program tests (one per F8 line); the F6 test for soonest-to-expire now opens the item. 12 rules broken on purpose; two survived at first, so those tests were made stronger; now each fails when broken. 81 of 81 and 43 of 43 pass.
- Found and fixed while building: after closing a box with an error in it (Escape), the error stayed on the item page; on a phone the line buttons squeezed the place name; the F7.2 test sometimes read the CSV before it was fully written (a test problem, not a program one).

## 2026-11-28 — F7 built: Store and bags
- F6 committed and pushed first (e9fe747).
- Store and bags: filter boxes for place, category, stock level (including “No required amount set”) and expiry (expired, soon, expired or soon, in date); sort by name A–Z / Z–A, stock (worst first), expiry (soonest first), amount (lowest first); Show archived (archived lines marked); Clear filters. The Overview's cards and warnings now open this screen with the matching box already set.
- Export CSV: exactly the rows and order the table shows. The file is named with today's date at the base; expiry dates are written as stored (YYYY-MM-DD), so they can't slip a day (B13). Opens in Excel or Numbers (with × and – intact). A name starting with = + - @ gets a ' in front, so a spreadsheet never runs it as a formula. The computer asks where to save it.
- A row (or Enter on the item name) opens that item. Until F8, the item page is a stand-in that says what F8 brings; Back keeps the filters.
- Category column added to the table (hidden on a phone).
- Tests: 3 new unit tests, 3 program tests (one per F7 line), two F6 tests updated for the new table. 8 rules broken on purpose, each made its test fail. 70 of 70 and 38 of 38 pass.
- Found while testing: one of my own test expectations was wrong (I counted 5 lines in stock and in date; there are 4); the program was right.

## 2026-11-28 — F6 built: Inventory overview
- F5 committed and pushed first (406feb3).
- Overview (menu › Overview, and the Inventory card on Home): item types, units everywhere, out of stock, expired / soon; the attention strip; Bag readiness per place (Store first); Soonest to expire (expired or within 60 days).
- Readiness rules in one place (`packages/core/src/inventory/readiness.ts`): exactly the required amount is OK (B1); a line with no required amount makes its bag “Not set up”, never Ready (B25); the Store uses reorder levels and says Reorder / Stocked (B10); out of stock or expired → Not ready.
- Every card and warning opens Store and bags showing just those lines, with a one-line verdict for a place and a button to show everything. This is a first version of Store and bags; F7 adds filters, sort, CSV and archived lines. A soonest-to-expire row opens its place until the item page (F8) exists.
- DEMO data: a Trauma kit with two lines without required amounts, Bandage, Tourniquet, Gloves (Store, below its reorder level), categories Trauma and PPE. An existing program keeps its data and doesn't get these lines.
- Tests: 8 new unit tests, 4 program tests (one per F6 line); three older tests now count the new DEMO bag and lines. 8 rules broken on purpose, each made its test fail. 67 of 67 and 35 of 35 pass.
- Found and fixed while building: on a phone the required amount showed as a bare “—”; it now says “Required: —”.

## 2026-11-28 — Q23 answered; F5 built: Settings and country settings
- Q23 = C on the page: nurses look at the base's settings and lists; People and access stays with Management. F2.3 and F5.7 reworded, F2 changed to match (Anna now opens Settings, greyed, without People and access).
- Settings: Country and base (base name, country, time zone, date style, day and night shift, Save), Departments, Inventory categories, Courses (with months valid), Bags: add, rename, archive / restore, delete. People and access below, for Manage level.
- “Today” and every expiry now follow the base's time zone from Settings (no longer a fixed DEMO value).
- DEMO data: base settings, 4 departments, 6 categories (“icu” in lower case, used only by an archived item), 5 courses, an archived person Finn Former in Training — as in demo batch 4.
- Store version 2: items saved with a category as text get a category record; nothing is lost.
- Activity: words for the new things; departments, categories, courses and base settings show under Settings; a change of country shows (the country stamp used to be hidden).
- Tests: 7 new unit tests, 7 program tests (one per F5 line), F2.3 test changed for Q23. 8 rules broken on purpose, each made its test fail. 59 of 59 and 31 of 31 pass.
- Found and fixed while building: after saving a shift typed with “-” the form still said there were changes; departments etc. were tagged Inventory in the log; boxes ran out of their panel on a wide screen; the time zone was cut off.

## 2026-11-28 — F4 committed; question Q23 before F5
- F4 committed and pushed (0afd110).
- Q23 on https://claude.ai/artifact/K5QWdU8pktRz7LhKhB77My (source `docs/stage6/settings-question.html`, answer in its `q23` collection): F2.3 and F5.7 disagree on whether a nurse may look at Settings. Proposed C: look at the base's settings and lists, People and access stays Manage-only. Checked before publishing: each answer changes Anna's screen as described, no sideways scroll at 375 px, no console errors.

## 2026-11-28 — F4 built: Activity log
- F2 committed and pushed first (cc59147).
- Activity (menu › Activity): one log for all REACH apps, newest first, filter Everything / Inventory / People / Settings / EDP. Each entry: app tag, what happened in words (“took 2 from Gauze 10×10 cm in Bag 1 (adult)”), old → new per field, who · when (base time, 24-hour), and “from EDP” for other apps.
- Click a name: that record's whole history, under every name it has had. A delete for good shows “What was there”. Nobody can edit or delete an entry (lock note at the bottom; locked behind the screen too).
- How: `packages/store/src/log.ts` builds the log from the change messages with the same step as the records (`fold.step`, split out of `fold`); the door locks every stored message. New icons: trash and lock (from the approved demo).
- Tests: 6 unit tests and 4 program tests (one per F4 line); 6 rules broken on purpose, each made its test fail. 52 of 52 and 24 of 24 pass.
- Found and fixed while building: the log handed out a list a screen could empty (now locked); a new record listed “state: — → Active” as a change (left out); on a phone the filter buttons and long old → new boxes wrapped badly.

## 2026-11-28 — F2 built: sign-in and levels (Q22 = A)
- Q22 answered A on the page: the first Management person sets up a computer; a Manage-level person gives one-time passwords, changed at first sign-in.
- The program now opens on a sign-in screen (name from the list, password, “Stay signed in on this computer”). A new, empty computer opens on “Set up this computer”. After a one-time password: “Choose your own password” (at least 8 characters, typed twice).
- Settings › People and access (Manage level only): levels View / Work / Manage, add a person, one-time password (shown once), archive / restore, delete a mistake within 24 hours. Messages say why something is refused (last Manage-level person, archiving yourself, 24 hours passed).
- Who is signed in shows at the top, with Sign out. Every save carries that person. View level can't change anything.
- Passwords: only a salted check value, only on this computer, never sent. DEMO people: password “demo”, shown on the sign-in screen while DEMO data is there.
- Rules in `packages/core/src/access`, accounts behind the store door in `packages/store/src/accounts.ts`; the door got a local-only area and a “delete” message.
- Tests: 21 new unit tests, 8 program tests (one per F2 line); the F1 and F3 tests now sign in first. 46 of 46 and 20 of 20 pass.
- Found and fixed while building: B27 (two quick level changes could leave nobody at Manage level); Sign out now takes effect at once (it waited for the save first); the signed-in name now also shows on a phone. Found while checking the files: HANDOVER's “What exists / How to run / How to test” had not been updated since before F1 (an F3 edit silently missed it); rewritten.
- New question Q23 (Settings: locked or look-only below Manage), for F5.

## 2026-11-27 — F3 committed; question Q22 before F2
- F3 committed and pushed (b8d8807).
- Before building F2: how a person gets a password on a computer before the server exists, and who makes the first account, isn't decided. It decides whether anyone can sign in as the doctor. Asked as Q22 on https://claude.ai/artifact/BS1taSqMbr8BzgSFfsX7oK (`docs/stage6/signin-question.html`).

## 2026-11-27 — F3 built: the store door (works without internet)
- Built before F2 (sign-in needs to store through the door; Danny: "keep building").
- `packages/store`: the door (every change a message with its own ID, records worked out from the messages, failed save changes nothing and shows red, old data carried into new versions, DEMO data only into an empty store), IndexedDB on the computer (idb 8.0.4), outbox, sync with each message counted once, a stand-in server for tests.
- Program: the sync light (grey "This computer only" — there is no server yet —, green, amber with the number waiting, red), its details with the waiting list, the "opened without internet" banner, the "two counts disagree" banner, a red message when a save fails. Screens now read from the door.
- Tests: 9 new unit tests and 7 program tests, one per F3 line, all passing; F3.6 and F3.7 proven to fail when the June mistakes B22 and B3 are put back.
- Found and fixed while looking: times showed in the computer's own 12-hour style instead of base time (now 16:14); a short dash instead of a minus sign. Found while testing: the program allows one copy at a time, so tests now use their own data folder and run even while Danny has the program open.

## 2026-11-27 — Stage 6 started: workspace and F1 built
- Workspace as approved in Stage 5: `packages/core` (rules: dates, menu, search, DEMO data), `packages/store` (stub until F3), `apps/desktop` (Electron window, React screens in the June look).
- F1 built: the June menu (Home, Inventory, Team, Later, Settings), Home cards with today's date at the base, search across staff and stock with expiry badges, the ☰ drawer below 720 px.
- Tests: 16 unit tests (dates across PNG/Peru time zones, B13 cases, search, menu) and 5 program tests, one per F1 line, all passing; F1.5 proven to fail when the date tick is broken.
- Found while looking at the running program and fixed: the search echo showed typed text in capitals; a second focus ring inside the search box. Found while testing: my F1.2 test read the menu mid-slide (test timing, not a program fault).
- Machine note: npm 11 didn't fetch Electron's program file during install; `node node_modules/electron/install.js` does it.

## 2026-11-27 — Stage 5 signed off
- Danny on the Stage 5 page: look Right, overall GO. `ARCHITECTURE.md` target and the six Stage 5 rows in `DECISIONS.md` are now APPROVED.
- Next: Stage 6, feature by feature from F1; the server location goes to the REACH chat before release 1.

## 2026-11-27 — Stage 5: look and structure proposed
- Page https://claude.ai/artifact/CDkrByh9ypq4YXu4sN7vBj (`docs/stage5/medical-suite-blueprint.html`): the June tokens, type and spacing; 12 building blocks in 7 states; four layers with one store door; folders; data shapes with the REACH stamps; how changes travel and the two-computer rules; Electron for the program; tools pinned to EDP's versions; three outside dependencies (server, shared REACH code, accounts).
- `ARCHITECTURE.md` now starts with the target design (PROPOSED); the June description stays below as reference. `DECISIONS.md`: six PROPOSED rows.
- Checked on the page: 103 of 103 checklist lines and 12 of 12 REACH rules have a place.

## 2026-11-27 — Lined up with REACH Core (Stage 5)
- Danny's answers on the alignment page: all five points yes; Q20 = A (View / Work / Manage); Q21 = A (the program is “REACH Medical Suite”, Inventory = MD1).
- Master Checklist changed to match (now 22 blocks, 103 lines): ALL.4 (moments in UTC, calendar dates plain), ALL.8 (name), new ALL.9 (follow REACH Core), F2 levels and the 24-hour delete rule, log and backup shapes, own people list in the Core shape, new later parts F19 Calendar, F20 Medical Library, F21 SOPs. Page version 3: https://claude.ai/artifact/Pfif45D4mRjcwXffz4XsT7.
- `CLAUDE.md`: new name, and the REACH section asked for by REACH Q12. `DECISIONS.md`: six rows.
- My slip while editing, caught by the count check and fixed: the shell swallowed a file path in ALL.9 and the F18 status line was dropped; repaired with a script file.

## 2026-11-27 — Stage 5 started: lining up with REACH Core
- Public GitHub Pages site checked: now 404 (the June copy with real stock is gone).
- Read EDP's architecture and the REACH project's Core data rules (agreed 27 Nov). Five differences from Stage 4 found and shown on https://claude.ai/artifact/S65PV6inHY3UG8h87fo3sz (`docs/stage5/reach-core-alignment.html`), with Q20 (levels) and Q21 (name and parts). Nothing changed yet in the feature list or checklist.
- Noted: an `imports/` folder from the REACH chat (medics' checklist, roster style guide, SOP PDFs) sits uncommitted in this repo; left untouched.

## 2026-11-27 — Stage 4 signed off
- Danny in chat: “Yes, sign off Stage 4.” Approved: feature list F1–F18, demo batches 1–4, Master Checklist (99 lines; roster under “later”).
- Decisions made in this stage: Q12 A, Q13 A, Q14 A, Q15 A, Q16 B, Q17 B, Q19 A; Q18 parked with the roster. All in `DECISIONS.md`.
- Next: Stage 5 (look and structure), after Danny's GO.

## 2026-11-27 — Roster moved to “later” in the Master Checklist
- Danny in chat: “Roster I would tackle later.” F16 now sits with F17 and F18 under “Later (own stages)”, status ⚪ later; its decided lines stay. Page version 2.
- The page's answer store was still empty when this was done; Stage 4 waits for Danny's answer on the rest.

## 2026-11-27 — Master Checklist (Stage 4 part 3)
- `CHECKLIST.md` › Master Feature Checklist: rules for every feature (ALL) plus one block per feature F1–F18, 99 testable lines, each with its source (June bug, answer, Danny's words, or demo).
- Coverage checked by script: 18 of 18 features, 26 of 26 June bugs, every answer that shapes the app.
- Review page: https://claude.ai/artifact/Pfif45D4mRjcwXffz4XsT7 (`docs/stage4/master-checklist.html`), generated from `CHECKLIST.md` by `docs/stage4/master-checklist-build/` so the two can't drift apart.

## 2026-11-27 — Batch 4 approved; all four demo batches done
- Danny approved demo batch 4. Q17 = B (everyone archives stock, Managers/Admins delete it for good, people Admin-only); Q19 = A (Managers and Admins change the roster).
- Q18 "Not sure" with the note that the roster follows another set of rules not started yet → parked: F16 stays in release 2 and gets its own stages first.
- Next: Stage 4 part 3, the Master Checklist.

## 2026-11-27 — Demo batch 4 (F14, F15, F16, F5, F4) and questions Q17–Q19
- New page: https://claude.ai/artifact/5zWdHUrVZmwU1oYSvCxXSL (`docs/stage4/demo-batch4-people.html`).
- F14 staff from the shared REACH people list; archived staff never counted (B26). F15 renew expired certificates (B20); 31 Jan + 1 month = end of Feb (B26). F16 duty roster with "What EDP's dispatcher sees" at a chosen time. F5 country settings (base, country, time zone, date style, shift times), date check against the June UTC slip (B13), department in use by archived staff can't be deleted (B21), icu → ICU rename allowed (B24 part), styled boxes (B8). F4 one log for Inventory, People, Settings and EDP, old → new (B19), deletes marked (B18), read-only.
- Questions inside the page, each changing the demo: Q17 who may archive and delete (proposed B), Q18 what a roster entry looks like (proposed A), Q19 who may change the roster (proposed A).
- My own slips found in testing and fixed before publishing: a delete entry showed "null → null"; settings changes were filed under Inventory (now their own SETTINGS tag and filter).

## 2026-11-27 — Batch 3 approved; ✕ to remove a doctor's right
- Danny approved demo batch 3 (F10–F13 and overall Right, all 23 checks seen).
- His F12 note (how to remove someone from the doctors' list) → page version 2: a doctor removes the right with ✕, logged and all doctors told; the last doctor can't be removed. Tested: nurse sees no ✕, doctor does, last-doctor guard holds. Also fixed: the “Dr” title now follows the job, so old register lines keep the doctor's name when a right is removed.

## 2026-11-27 — Demo batch 3 (F10, F11, F12, F13)
- New page: https://claude.ai/artifact/T2kdcaV7wUAMhAW9dUNgrc (`docs/stage4/demo-batch3-records.html`). You can switch who is signed in (nurse, doctor, Admin).
- F10 count: typed counts survive search and location switches; empty = not counted; leaving asks; bad numbers refused (B16). Proposed in the demo: two counts that disagree → the later one is used, both kept, flagged for checking.
- F11 stock takes: freeze, then vs now, CSV export, survive a new version.
- F12 register on Q8 + Q13–Q16: ask a doctor or doctor's PIN in the room; emergency booked red until approved; witness always a second person; Admin can't approve or change who may; corrections instead of edits; only a doctor gives the right, never to themselves. My reading, shown on the page: receiving needs a witness but no doctor (the rule is about taking out).
- F13: nightly server backups, file export, import refuses a backup with no stock or no people (B15), restore with preview, tick and an automatic backup first, screens update at once (B2); the Excel list shows bad dates, doubles and spacing before loading (B6); real stock only via import (B9).

## 2026-11-27 — Q13–Q16 answered (controlled drugs)
- Q13 A: doctor approves in the room (own PIN) or from their own device. Q14 A: emergency allowed, flagged until a doctor approves. Q15 A: doctor and witness both on every line. Q16 B: only doctors give the doctor right, never to themselves; Admins can't. Logged in `PLAN.md` › Q&A and `DECISIONS.md`. These shape the F12 demo in batch 3.

## 2026-11-27 — Batch 2 approved; controlled-drug rule and questions Q13–Q16
- Danny approved demo batch 2 (F9 and overall Right; all 16 checks set off by him).
- His note becomes a rule for F12: only a doctor takes out a controlled drug or approves someone else taking it out; Admin has no right here (`PLAN.md` › Additional thoughts).
- His question (how does the doctor know and approve?) opened Q13–Q16, asked on https://claude.ai/artifact/LDwa4rB2grPCRgQv5aHFC8 (`docs/stage4/controlled-drug-questions.html`, answers in its `cdq` collection). Batch 3 waits for the answers.

## 2026-11-27 — Demo batch 2 (F6, F7, F8, F9)
- New page: https://claude.ai/artifact/6BQkgEH6GWzkNpFnUb1PiT (`docs/stage4/demo-batch2-inventory.html`). The June Overview, By-location list, item page and restock/dispense dialog, in the June look, with made-up stock.
- A "Rules: June" switch works out readiness the June way, for comparison: Bag 1 at exactly its required amounts is Ready (new) vs Short (June, B1); the Trauma kit with no required amounts is "Not set up" (new) vs Ready (June, B25); the Store gets reorder levels (B10).
- New on the item page: Move a line to another bag or the Store (B24); edits and deletes recorded with old → new. Restock/dispense refuses 0, negatives, decimals and empty with a message (B17); controlled drugs point to the register (batch 3).
- My own slip found in testing and fixed before publishing: Edit and CSV wrote dates in world time (UTC), the same mistake as June bug B13. Now local dates only.
- Noted for batch 4: which roles may archive and delete.

## 2026-11-27 — Demo batch 1 (F1, F2, F3)
- **Approved by Danny** (27 Nov, 01:25): F1, F2, F3 and overall Right, no notes. The page recorded which checks he set off himself: 4 of 12 (B12 Settings locked for Staff, B5 phone menu, B7 overnight date, B3 new version keeps data).
- New page: https://claude.ai/artifact/StpM5fCjwefG2B5dpEjXQ1 (`docs/stage4/demo-batch1-foundation.html`). One working demo app in the June look (June colours and layout, light, as in June), made-up people and stock.
- What you can try: the phone menu (B5), plain-text search (B4), the date moving on overnight (B7); sign-in with roles, no "Acting as" (B12), no archiving yourself (B23), last Admin protected (B14); offline changes queued and sent, two computers' changes both kept, opening with no internet, first sign-in on a new computer needs internet once, a failed save shown (B22), a new version keeps the data (B3).
- Each feature has steps, self-ticking checks and a "how to use it in the real app" guide.

## 2026-11-27 — Feature list approved
- Danny on the Stage 4 page: all four parts Right, overall "Yes, that's it", no notes. The F1–F18 list in `PLAN.md` is now fixed.
- Q12 = A: release 1 = F1–F15; release 2 = the roster (F16), together with EDP reading it.
- His first try saved nothing (the page's answer store was empty); the second time all 6 answers arrived.

## 2026-11-27 — Stage 4 started: feature list draft
- New page: https://claude.ai/artifact/AKdfUCwrTn4bZ56tqzQA5F (`docs/stage4/reach-inventory-features.html`). 18 features (F1–F18) placed in the June app's window, with the June source, the bug rules and the demo batch for each. F17 and F18 are "later", so they get no demo now.
- `PLAN.md`: the June features were renamed **J1–J14** (they were F1–F14), so they can't be confused with the new F-numbers. The 26 Nov conformance table below still uses the old names: its June F1 = J1, and so on.
- New question **Q12**: what goes into the first release. Proposed A: F1–F15 in release 1, and the roster F16 in release 2 together with EDP reading it.

## 2026-11-26 — Stage 3 signed off
- Danny answered every part on the Stage 3 page: Right, overall "sounds good" (log in `PLAN.md` › Stage 3 answers).
- Three corrections applied to the page (version 3) and the files: the duty roster lives in this app and EDP reads it (EDP has no roster function); the program starts with no internet; Patients = one Patient File per patient in a Patient Archive (later).

## 2026-11-26 — Conformance table: June Medical Suite → new app (reference: the archived June app)
Danny: "The UI is good. But you are doing the underneath leg work." The June screens are the UI; the rebuild is underneath. The same table is on the Stage 3 page, part "From the June app".

| June | Feature | Status | In the new app |
|---|---|---|---|
| F1 | Shell: side menu, Home cards, global search | **PORTED** | same, and working on small screens (B5) |
| F1 | "Acting as" switcher | **CHANGED** | real sign-in per person (B12, B23) |
| F2 | Personnel: directory, profile, add, edit, archive | **CHANGED** | same screens; people come from the shared REACH list (Q6 = C) |
| F3 | Training and courses, expiry badges | **PORTED** | expired certificates renewable (B20) |
| F4 | Inventory overview | **PORTED** | readiness fixed (B1, B25); Store reorder levels (B10) |
| F5 | Inventory by location: filters, sort, CSV export | **PORTED** | unchanged |
| F6 | Item page | **PORTED** | lines movable (B24); deletes logged (B18) |
| F7 | Restock / Dispense | **PORTED** | wrong amounts refused with a message (B17) |
| F8 | Count stock | **PORTED** | counts kept; empty = not counted (B16) |
| F9 | Stock takes | **PORTED** | stored on the server (B3) |
| F10 | Settings | **PORTED** | plus country settings |
| F11 | Backup export / import | **CHANGED** | server keeps data and backups; file export stays; import (backup or Excel) previews and asks first (B2, B15) |
| F12 | Activity log | **CHANGED** | one REACH-wide log, old → new (B19) |
| F13 | Dispatch hook `applyDispense()` | **CHANGED** | EDP "used on a case" message (EDP F79), later; never below zero silently (B11) |
| F14 | Patient Archive placeholder | **CHANGED** | later part of this app, stricter access: one Patient File per patient (from EDP or by hand), kept in the Patient Archive |
| F14 | Roster placeholder | **CHANGED** | the real duty roster, kept in this app; EDP reads who is on duty (corrected after Stage 3) |
| F14 | Dispatch placeholder | **DROPPED** | → EDP |
| F14 | Calendar, Library placeholders | **DROPPED** | → shared REACH tools, to decide (PLAN.md › Belongs elsewhere) |
| — | Controlled-drug register | **NEW** | Q8 |

## 2026-11-26 — Stage 3 page
- Stage 2 signed off (Danny: "Yes, start Stage 3").
- New page `docs/stage3/reach-inventory-blueprint.html`, published at https://claude.ai/artifact/LcTfsHesU2Jap8q6ajrB6E: the whole new app part by part (devices and server, menu, shared people list, offline day, EDP "used on a case", controlled-drug register, the 26 June bugs as 9 rules, country settings, what is not in this app). Example data only.

## 2026-11-26 — Last open questions answered
- Q6 = C: one medical app for nurses and doctors; people, sign-in and roster shared with EDP.
- Q4 = B, straight to the real program: installed Mac and Windows programs from the same code as EDP, outside the App Store.
- All 11 questions now answered; Stage 2 waits for Danny's confirmation.

## 2026-11-26 — June prototype archived; new app to be built from scratch
- Danny: nobody uses the June app; build one real app properly, server later, connected to the REACH family.
- Bug hunt: 26 bugs (two independent passes, all reproduced) in `BUGS.md`; all become rules for the new app, no patches.
- Newest real data found: the Downloads bag check list (counts to May 2026) is newer than what the June app contained (March).
- Archived to iCloud › AI Projects › REACH Inventory: 26 files (source data + archive, README). Old folder and Dock app → Trash.
- `index.html` (the June app with real data) removed from the repo. Git history left as is (Q1).
- Danny's answers Q1–Q11 logged in `PLAN.md`.

## 2026-11-26 — Brought into Claude Code
- Found the newest version on the Mac (see `PLAN.md` › "Which version was taken") and cloned the GitHub repo to `~/Documents/GitHub/medical-suite`.
- Added the rule-book files, `CLAUDE.md` and `.gitignore` (keeps out real data, secrets and build output).
- Copied the prototype's design notes from iCloud into `docs/foundation/`.
- Stock-take written down (`ARCHITECTURE.md`, `BUGS.md`, `AUDIT.md`). **The app itself (`index.html`) is unchanged.**
- Not committed yet: waiting for Danny.

## 2026-06-26 — Prototype (before Claude Code)
- "Medical Suite" built in claude.ai chats: shell, Personnel, then Inventory with the real stock list imported from `Stock Take 2026.xlsx` / `Medevac Bag Check List.xlsx`. Uploaded to GitHub by web upload (3 commits).

## 0.3.17 (12 Dec 2026): Cherry Red
- Danny's request (12 Dec): the official REACH Medical Suite colour is Cherry Red `#B3112F` (was teal `#0E7490`). He chose option B on docs/colour/index.html.
- **CHANGED:** accent tokens in apps/desktop/src/styles/tokens.css (accent, hover, active, soft, border): main buttons, selected menu entry, links, focus ring, icon tiles, pills now cherry. White on cherry 7.4 : 1.
- **CHANGED (option B):** dangerous buttons (`.btn.danger`, `.danger-fill`) are an outline with a warning symbol and their words, so they never look like a main button although both are red (D9.1, C5).
- **PORTED/unchanged:** danger, warning, success, info colours; every layout, size and spacing.
- Test updated: B72 (selected menu colour is now rgb(179, 17, 47)). 19 program tests (requests, layout-rules, design-scan) pass. Full pass: tonight's midnight run.
- Open: REACH-WORDS.md lists Medical Suite as pink; the REACH chat aligns it.
