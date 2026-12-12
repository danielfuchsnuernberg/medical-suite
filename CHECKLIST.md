# CHECKLIST — REACH Medical Suite
**Now:** Workflow B · Cherry Red built, 0.3.17 installing · waiting for Danny: look at it and the shade; the other Mac; print one page; make GitHub private (Q58) · MD9 Stage 7 — F6 search on the first screen built and checked (12 Dec), not committed · waiting for Danny: commit F6
### STEP 5 — Workflow B, Inventory reports (11 Dec 2026)
**Goal:** fix B504–B508 with B502/B503.
**Checklist:**
- [x] Steps 1–4: read, understood from the code, logged in BUGS.md, ordered
- [x] Step 5: Q121–Q126 answered 11 Dec
- [x] Step 6: Danny's GO (11 Dec)
- [x] Step 7: built
- [x] Step 8: tests green; click logic and reliability checks done 11 Dec
- [x] Steps 9–10: audit and files; 0.3.14 installed
- [ ] Midnight full pass green
**Tests for this stage:**
- [x] Program tests and screen check: run with the window hidden, 11 Dec
- [x] Content overflow check (B507, Danny 11 Dec): no label, pill or number leaves its box or covers its neighbour, on every screen at all three widths, with long data; it must fail on 0.3.13 first
**Status:** 🟡
**Open questions:** none


### STAGE 8 — MD5 Medical Library: Testing, adversarial (Workflow A, 9 Dec 2026)
**Goal:** try to break the Library until a full round of new attacks finds nothing.
**Checklist:**
- [x] Every Master Checklist line tried to be broken (51 lines; iPad and Windows stay open): 5 rounds
- [x] Security gates that apply attacked, at least three ways each (SECURITY-LOG.md)
- [x] Every bug found written in BUGS.md and fixed: B449–B478
- [x] One real task walked through as nurse, manager/doctor and Management (round 2; DEMO has no Work-level doctor)
- [x] A complete round of new attacks finds zero bugs (round 5)
**Tests for this stage:**
- [x] All unit tests, old and new: 1,119 of 1,119
- [x] Library program tests, screen check and the two-Macs test: 26 of 26 on the last change
- [ ] Midnight full pass
**Status:** 🟡 attacks finished; signed off when the midnight full pass is green
**Open questions:** none

### STAGE 7 — MD5 Medical Library: Execution (Workflow A, 9 Dec 2026)
**Goal:** F20.1–F20.10 built as approved, each Master Checklist line proven by a test.
**Checklist:**
- [x] F20.1–F20.10 built (core/library, store/libraryStore, electron/library.cjs, screen and parts)
- [x] Master Checklist: 49 of 51 lines ticked
- [x] PDF copy run with the real Pages, Numbers and Keynote: 6 of 6 files (B448)
- [ ] The 2 open lines: iPad (no iPad version yet) and Windows (not run)
- [ ] Danny judges a real print (the one difference from the plan, CHANGELOG 9 Dec)
**Tests for this stage:**
- [x] Unit tests: 997 of 997 (122 files)
- [x] Program tests for what changed: Library 7 of 7, screen check, menu and request tests: 28 of 28
- [x] Pictures of the Library looked at (1470, 1240, 900 px)
- [ ] Midnight full pass
**Status:** 🟡 built, evening pass pending; Danny: start Stage 8 with iPad and Windows left open (9 Dec)
**Open questions:** see “Waiting for Danny” in HANDOVER.md

### STAGE 6 — MD5 Medical Library: UI / Architecture / Structure (Workflow A, 9 Dec 2026)
**Goal:** the Library's screen and its build plan shown, written into ARCHITECTURE.md, DECISIONS.md and LAYOUT-RULES.md, and approved; nothing built before GO.
**Checklist:**
- [x] Code read as it is today (0.3.11): menu, store door, shared-folder sharing, rights, log, search, Home, print, Electron main (9 Dec)
- [x] UI: the Library in the program's own tokens, three views, three widths, states empty / loading / error / check due / greyed; Library values added to docs/design/LAYOUT-RULES.md
- [x] Architecture: records, file shelf, shared folder, PDF copies, words for search, rights, security gates, two borrowed parts with versions; real alternatives named → ARCHITECTURE.md › “MD5 Medical Library — PROPOSED”
- [x] Page: https://claude.ai/artifact/UmbvzPQKP57c2DUiErtjKT (source docs/md5/stage6-ui-architecture.html, answers in its `stage6` collection); saving now reads each answer back and has a copy-to-chat fallback
- [x] Q120 answered: A, one tick for photos and videos plus the name check (9 Dec, on the page; read back)
- [x] Danny approves the screen and the build plan (GO): screen approve, build approve, GO (9 Dec, on the page; 4 of 4 answers read back from the `stage6` collection)
**Tests for this stage:**
- [x] Page checked in the browser: 54 view × width × state combinations with 0 broken labels and 0 overflow; 4 tabs at 375 px with no sideways scroll; the save shows its result (offline case: “kept in this browser”), 0 script errors
- [x] Every Master Checklist line (50) maps to a place in the architecture: 50 of 50, line by line (one gap found and closed: a new edition moves check-by 3 years on, now in the libitem rules)
**Status:** 🟢 signed off 9 Dec 2026
**Open questions:** none

### STAGE 5 — MD5 Medical Library: Demo version (Workflow A, 8 Dec 2026)
**Goal:** every part of the Library demoed with a how-to, approved by Danny; then the Master Checklist.
**Checklist:**
- [x] Feature list F20.1–F20.10 in PLAN.md › MD5 — Feature list, each traced to the brief, Q102–Q115 or ideas 1–21
- [x] One working demo with all ten parts, each with how-to, a task to try and what the program must do: https://claude.ai/artifact/13gDrp4X5VaTawzMvcWav4 (source docs/md5/stage5-demo.html, answers in its `approvals` collection)
- [x] Danny approves every part (or says what to change) — 9 Dec 2026: “I approved all parts on the page”, all ten, no changes
- [x] Master Checklist: one block per part in this file, from the approved “must” lists (below, 50 lines) 
- [x] Danny approves the Master Checklist — 9 Dec 2026, “Yes, approve”
**Tests for this stage:**
- [x] Every part's task run in the browser: 32 checks, 32 passed, 0 script errors; no sideways scroll at 800 and 375 px
- [x] Approvals: the page store stayed empty (0 of 10, second time after Stage 4); Danny confirmed all ten in chat on 9 Dec, which is the record. The page save is to be fixed before the next question page
**Status:** 🟢 signed off 9 Dec 2026
**Open questions:** none

## MD5 Medical Library — Master Checklist (from the approved Stage 5 demo, 9 Dec 2026)
The hard reference for Stages 7–9 of MD5. Each line is ticked only when a test that can fail proves it in the real program.

#### F20.1 · The Library screen
- [x] Menu entry “Library” sits under Patient Archive and Roster, in the Medical Suite only
- [x] Folders inside folders, any depth; the path above the list goes back up
- [x] List, Columns and Tiles; Tiles has a size slider; file names stay visible in every view
- [x] List sorts by name, kind, date or size; a second click reverses
- [ ] At about 900 px and on iPad: one “View” menu, the path starts with “…”, no Columns — *open: proven at 900 px; there is no iPad version yet*
- [x] An empty folder says so and offers Add files / New folder (to those allowed)

#### F20.2 · Adding files, folders and links
- [x] Add files and New folder buttons; dragging files in does the same
- [x] Each new file: owner, edition 1, check-by suggested 3 years out (can change or clear), source and licence
- [x] A file that looks like a patient's is stopped with “Patient files go to Patient Archive”
- [x] Adding photos or videos needs one tick: “None of these show a patient or a patient's details” (Q120 = A); Add stays greyed, with the reason, until it is set
- [x] Links can be added as items; they open in the web browser
- [x] Keynote and Pages files get a PDF copy made on the Mac *(run with the real apps on Danny's Mac, 9 Dec)*
- [x] The new file shows at once on this computer and is sent to the other computers

#### F20.3 · Sharing between computers, and working offline
- [x] Every file says in words whether it is on this computer (never an icon alone)
- [x] Everything is kept on every computer, except videos over 200 MB, which download when first opened
- [x] “Keep on this computer” keeps a big video for good
- [x] Opening a missing file with no internet says why and what to do
- [x] Files reach the other computers through the shared iCloud folder; the program keeps its own copy and never relies on iCloud's own storage saving
- [x] Signing out never removes the offline copies

#### F20.4 · Search
- [x] One search box at the top of the screen (the program's own, Q97)
- [x] Finds names, kind and date, and words inside PDF, Word, Excel, Pages, Numbers and Keynote files (photos and videos by name) *(Pages and Numbers words proven with the real apps, 9 Dec)*
- [x] Results as you type, with the line where the word was found
- [x] Whole Library or this folder
- [x] Recent searches offered in the empty box
- [x] “Nothing found” offers to search the whole Library

#### F20.5 · Opening, saving a copy and printing
- [ ] Preview inside the program for PDF, photos, videos and (on a Mac) Office and Apple files; Windows uses the PDF copy — *open: all proven on a Mac, Office and Apple files with the real apps; not run on Windows*
- [x] “Open in its own app” and “Save a copy” always present
- [x] Printed pages carry “Uncontrolled when printed · printed <date> · Edition N” *(checked on the program's print job; no real printer used)*
- [x] The pane shows edition, owner, check-by, source, offline status and editions
- [x] The pane can be closed; on narrow windows it covers the list

#### F20.6 · New editions
- [x] A new edition replaces the file in the list; the list shows one file, the newest
- [x] Earlier editions kept, with date, who and what changed
- [x] An earlier edition previews with a “Superseded” stamp, on screen and in print
- [x] Bringing one back makes it current as a new edition; nothing is overwritten
- [x] Two new editions made offline at once: both kept, the newest current, Manage told; never a duplicate file

#### F20.7 · Check-by dates
- [x] Check-by is optional, suggested at 3 years when a file is added
- [x] A due file shows “Check due” in every view
- [x] Home lists due files for Manage
- [x] The owner or a manager sets a new date or adds a new edition; a new edition moves the date 3 years on

#### F20.8 · Stars and the pinned shelf
- [x] Each person stars their own files; stars are personal
- [x] Managers pin files for everyone; the shelf sits near the top of the menu
- [x] One click on a star or pin opens the file in its folder

#### F20.9 · Who may do what
- [x] Work: add files and folders, change own files
- [x] Manage: change anyone's, pin, see Archived, bring back
- [x] Management: open, search, save a copy; no add or change
- [x] Every greyed button says why next to it
- [x] Dispatch, pilots, engineering and ground crew don't see the Library

#### F20.10 · Archive instead of delete
- [x] Archive asks first and names what happens
- [x] Archived files can be brought back by Manage
- [x] Delete for good only for a file added in the last 24 hours, Manage level, written in the change log
- [x] Nothing else is ever deleted

### STAGE 4 — MD5 Medical Library: Explain it back (Workflow A, 8 Dec 2026)
**Goal:** the whole Library shown back to Danny as one picture, including what the research changed, until he says “yes, that's it”.
**Checklist:**
- [x] Page: where it sits and who opens it, the screen, a file's life from adding to archiving, what is not in it, what the research changed: https://claude.ai/artifact/GDonQvuuKMfTa96nfvKSgb (source docs/md5/stage4-explain-back.html, answer in its `verdict` collection); checked at 800 and 375 px, no sideways scroll, save works
- [x] Every element traced to Danny's brief, a Stage 2 answer or a Stage 3 pick (nothing new slipped in)
- [x] Danny says “yes, that's it” (or new questions go back to Stage 2) (8 Dec, in chat)
**Tests for this stage:**
- [x] Each statement on the page names its source (brief, Q102–Q115, idea 1–21)
**Status:** 🟢 signed off 8 Dec 2026
**Open questions:** none

### STAGE 3 — MD5 Medical Library: Research (Workflow A, 8 Dec 2026)
**Goal:** know what libraries like this already exist and what works, before anything is designed.
**Checklist:**
- [x] Similar products (team file libraries, medical reference and protocol apps): what they do well, complaints, cost, buy or build (11 products, sources P1–P17)
- [x] How others do it (remote and mission medicine, document control, review cycles) (M1–M13)
- [x] Best layout and interaction (Apple HIG, Windows, WCAG 2.2) (L1–L20)
- [x] Rules and standards; pitfalls (copyright WHO/MSF, PNG privacy, incident study M8)
- [x] RESEARCH.md › MD5: sources with link and date, comparison table, take / avoid / open questions
- [x] Research page shown to Danny with one recommendation (build it in the program): https://claude.ai/artifact/14v1MRdLZDq3u3mdyeuBXn (source docs/md5/stage3-research.html, choices in its `picks` collection); checked in the browser: 63 buttons, 0 errors, a skipped idea leaves the sketch, no sideways scroll at 800 and 375 px
- [x] Danny says which ideas to take; written in PLAN.md › MD5 — Research decisions (8 Dec: 16 take, 4 later, 1 skip, Microsoft 365: no; read back 21 of 21)
**Tests for this stage:**
- [x] Every “take” names its source; every source has a link and the date read (50 sources; summary-only ones marked)
**Status:** 🟢 signed off 8 Dec 2026
**Open questions:** none yet

### STAGE 2 — MD5 Medical Library: Q&A (Workflow A, 8 Dec 2026)
**Goal:** every open question about the Library asked, illustrated, answered and written down.
**Checklist:**
- [x] Questions drafted with a proposed answer each (users, devices, data, files in and out, offline, failures, out of scope): Q102–Q115 in PLAN.md › MD5 — Q&A
- [x] Question page: one question at a time, explained in a picture first, a working mock of the Library that changes with each answer: https://claude.ai/artifact/1ELgSXaFZp3tg2o55XijZW (source docs/md5/stage2-questions.html); checked in the browser: 14 questions × every answer × 3 views, 0 script errors, no sideways scroll at 800 and 375 px
- [x] Danny answers every question; answers logged in PLAN.md › MD5 — Q&A and DECISIONS.md (8 Dec: 14 of 14, all the proposed answers)
- [x] Zero open questions, Danny confirms (8 Dec: “Yes, start Stage 3”)
**Tests for this stage:**
- [x] Every question in PLAN.md has Danny's answer, read back from the page's saved answers (14 of 14)
**Status:** 🟢 signed off 8 Dec 2026
**Open questions:** none

### STAGE 1 — MD5 Medical Library: Plan mode (Workflow A, 8 Dec 2026)
**Goal:** Danny's whole idea of the Library for the medics, written down in his own words, before any solution.
**Checklist:**
- [x] Danny's first words copied verbatim: PLAN.md › MD5 — Original brief
- [x] What REACH already decided about MD5 collected (D4, Q22, Q24, ACCESS MD5 row, F20): PLAN.md › MD5 — What is already written down elsewhere
- [x] Danny tells everything he knows; written into the brief verbatim, dated (8 Dec, chat 8.0)
- [x] Danny confirms nothing is missing (8 Dec: “Nothing missing”)
**Tests for this stage:**
- [x] Every sentence Danny gave about the Library is in PLAN.md word for word (compared with the chat, 8 Dec)
**Status:** 🟢 signed off 8 Dec 2026
**Open questions:** none yet (Stage 2 asks them, illustrated, one at a time)

### STEP 11 — Doctors list and PIN; Item list gap; Settings and Activity width (B443–B446, Workflow B, 8 Dec 2026)
**Goal:** Danny's findings of 8 Dec: the Item list has no gap under its filters; the “Give the right to…” row reads as Dr G.'s; a doctor without a PIN is sent away from the box she is in.
**Checklist:**
- [x] Written down: PLAN.md › Additional thoughts; BUGS.md B443, B444, B445 (cause read in the code)
- [x] Question page with Q99–Q101 and live mocks: https://claude.ai/artifact/NZYnAG8i4eSJhivQsQYqXj (source docs/design/b443-b445-question.html, answers in its `answers` collection)
- [x] Danny answers Q99 B (any doctor gives, nobody removes the Head Doctor), Q100 B (on the doctor's own line), Q101 A, and says GO (8 Dec)
- [x] B446 (Settings and Activity narrower) added the same day, tiny change
- [x] Built; screen check measures the gap between boxes and the screen width; tests for the changed parts; 0.3.10 built, installs when Danny quits the program
- [ ] Full pass at midnight
**Tests for this stage:**
- [x] Gap 16 px between boxes on every screen: 126 findings on 0.3.9, 0 now (3 widths)
- [x] Rights and PIN as answered: program test as Dr Ben (Head), Dr Mia (no PIN) and Dr Noa; 4 store tests
**Status:** 🟡 built, evening pass pending
**Open questions:** none (Home fills the window: Danny, 8 Dec; built in 0.3.11)

### STEP 5 — Screen check: layout rules L1–L6 (Workflow B, 7 Dec 2026)
**Goal:** short labels never break onto two lines; the program looks orderly at every window width. Layout only: colours stay (F53).
**Checklist:**
- [x] Every screen photographed at 1470 / 1240 / 900 px (45 photos) and measured: 100 broken labels (35 different)
- [x] Rule book written (10 areas, after Apple's Mac guidelines + WCAG 2.2 AA): docs/design/LAYOUT-RULES.md; measured: 19 text sizes, 1,496 off-grid spacings, 4 button heights, 5 small targets, contrast OK. Part 1 (labels) in the test window only (docs/design/layout-trial.css): 17 left
- [x] Before/after page with Q88: https://claude.ai/artifact/D5HKX2vMNdspkoMurrkHp8
- [x] Danny answers Q88 (A) and says GO for part 1 (labels), 7 Dec
- [x] Build part 1; the screen check is a program test (tests/app/layout-rules.spec.mjs, 2 tests); full test pass; 0.3.6 built and waiting to install itself
- [x] Danny's GO to see part 2 first (7 Dec)
- [x] Part 2 tried in the test window only (docs/design/sizes-trial.css; photo run docs/design/checks/part2-photos.spec.mjs): 40 screens × 3 widths before/after; page with all 40 pairs and Q89
- [x] Danny answers Q89 (GO, 7 Dec); part 2 built into app.css (203 values + the trial rules); the program measures exactly as the After photos (120 of 120 alike)
- [x] Screen-check test extended: six sizes, grid, two button heights, targets ≥ 24 px, nothing on top of a button
- [x] Full test pass found B432 (item page buttons under the next box, an old rule) and B433 (REAL DATA tag band); both fixed and re-tested
- [x] Full test pass after the fixes (316 passed, 2 skipped, 0 failed; unit 968/968); 0.3.7 built and installed on Danny's Mac
**Tests for this stage:**
- [x] Screen check after the build: 0 broken short labels at all three widths (item names and long sentences excepted)
- [x] Q88 order: Category, then Place (shown under the name), then Required; Item, On hand, Stock, Expiry always in view
- [x] Part 2: 40 screens × 3 widths: 6 text sizes, 0 under 12 px, 0 gaps off the grid, button heights 26/32 only, 0 small targets, 0 covered buttons
**Status:** 🟢 signed off 7 Dec 2026 (part 1 in 0.3.6, part 2 in 0.3.7)
**Open questions:** none

### STEP 10 — One search box per screen (B441, Workflow B, 8 Dec 2026)
**Goal:** a list screen has one search box, and words don't follow you to the next screen.
**Checklist:**
- [x] Question page with Q97, Q98: https://claude.ai/artifact/PmdFNFJKnmukmzwJNErmvs
- [x] Danny answers Q97 A, Q98 A and says GO (8 Dec)
- [x] Built: top box searches Item list and Count a bag; own boxes gone; empties on screen change; Back keeps a list's words
- [x] Screen check: one-box measure (R13.4) + B441 test; both fail on 0.3.8, pass now
- [x] Full pass: unit 968/968, program 318 passed 0 failed; built-program 29/29; 0.3.9 installed
**Tests for this stage:**
- [x] Walkthrough photos: Cara on Item list and Staff, Anna on Count a bag at 1240 and 900 px
**Status:** 🟢 8 Dec 2026, 0.3.9 installed
**Open questions:** none

### STEP 9 — Steady and say it once: things that move, things said twice (Workflow B, 7 Dec 2026)
**Goal:** Danny's finding: Sign out drops on an item page; the same explanation 2–3 times. Find all of that kind, fix it, and change the way of working so it can't come back.
**Checklist:**
- [x] Written down (PLAN.md › Additional thoughts)
- [x] Measured on 42 screens × 3 widths (Cara, Anna, Dr Ben; a long item name): top bar moves on every item page (65 → 103 px); stock-rights banner on 4 screens + 2 more places; item name 3× per item page, titles repeated on 4 screens; "INVENTORY" tag on every item movement; 5 builder notes on screen
- [x] Research: heuristic review (Nielsen's 10 heuristics, No. 4 consistency, No. 8 minimal design), WCAG 2.2 SC 3.2.3 / 3.2.4 (consistent placement), walkthrough per person, real users
- [x] Page with photo, findings and Q92–Q96: https://claude.ai/artifact/EpoFvnS9JGRXdL42jF6H3c
- [x] Danny answers Q92–Q96 (A, A, A, B, GO)
- [x] With GO: fix 1–5; rules D12–D14 in ~/.claude/DESIGN-RULES.md; screen check measures them; full test pass; new version
**Tests for this stage:**
- [x] Sign out in the same place on all 42 screens at each width; no sentence twice on a screen; no plan codes on screen
- [x] Walkthrough as Cara, Anna, Dr Ben (15 steps; B441 open, B442 fixed)
**Status:** 🟢 8 Dec 2026, 0.3.8 installed
**Open questions:** none (B441 → STEP 10)

### STEP 8 — Fold the menu by dragging; remove "Comes from" (B434, B435) (Workflow B, 7 Dec 2026)
**Goal:** Danny's two thoughts of 7 Dec: no fold button, the menu folds when its edge is dragged far left; the profile drops a row that only builders need.
**Checklist:**
- [x] Written down (PLAN.md › Additional thoughts); explained on a page with a working mock: https://claude.ai/artifact/26fPuMHTQyNxbHcT5TySF2
- [x] Danny: Q90 = A, Q91 = A (7 Dec, on the page)
- [x] Built: App.jsx (edge folds left of 120 px, keeps the width, opens when dragged right; keyboard ← / →), Sidebar.jsx (button gone), app.css (.foldbtn gone), Staff.jsx (row gone)
- [x] Full test pass (316 passed, 2 skipped, 0 failed); 0.3.7 installed on Danny's Mac
**Tests for this stage:**
- [x] B71 + Q90: no button; 140 px stays 180; 100 px folds; dragged out opens at 240; dragged in folds and keeps 240; ← / → by keyboard; ⌘; remembered after a restart
- [x] F14: the profile's Details have no "Comes from"
**Status:** 🟢 done 7 Dec 2026 (0.3.7)
**Open questions:** none

### STEP 6 — "only a doctor changes this" and a ✕ on Home notices (B427, B428) (Workflow B, 7 Dec 2026)
**Goal:** a doctor who is not on the doctors' list is told exactly why and who can add them; information notices on Home can be closed.
**Checklist:**
- [x] 0.3.4 install checked (universal, 0.3.4, native)
- [x] Cause found: the test doctor is not on the doctors' list (B427 = misleading words only)
- [x] B427, B428 written in BUGS.md
- [x] Page with the before/after and Q86, Q87: https://claude.ai/artifact/UqtyN3LL5pHJKuy3UFYSM8
- [x] Danny answers Q86, Q87 (A, A) and says GO (7 Dec)
- [x] Build B427, B428; tests; full test pass (968 unit; 313 program passed, 1 cold-start failure B429, passes alone)
**Tests for this stage:**
- [x] Doctor not on the list / View level / on the list / not a doctor: each sees the right sentence (b427-b428 test 1)
- [x] ✕ hides the notice per Q86/Q87, kept after restart, back on a new event; jobs have no ✕ (b427-b428 test 2)
**Status:** 🟢 built 7 Dec 2026 (0.3.5)
**Open questions:** none

### STEP 6 — 0.3.3 slow: the Intel build went in (B424, B425) (Workflow B, 7 Dec 2026)
**Goal:** the program runs at full speed on every Mac, and a wrong installer can't go unnoticed again.
**Checklist:**
- [x] Steps 1–2: measured. Installed 0.3.3 (Intel build, under Rosetta) vs the Apple-chip build, same invented data at the trial's size (783 items, 900 lines, sharing on): start 9.4 s vs 0.5 s, sign-in 7.4 s vs 0.18 s, Store and bags 2.2 s vs 0.15 s, Items 1.7 s vs 0.12 s, 0.7 s vs 0.03 s per key; data layer alone 20 ms per save on the real trial's 1,747 changes (in memory, nothing copied)
- [x] Step 3: B424, B425 written in BUGS.md
- [x] Step 4: order: Danny reinstalls the -arm64 build now (no code); then B425's guard (red warning when translated + test of the copy in Applications), then the installer shape (Q85)
- [x] Step 5: shown: https://claude.ai/artifact/3J5dF7Yp4vy9N24AsBL2Wp (checked: 0 console errors, each answer redraws the picture, no sideways scroll)
- [x] Danny reinstalled (7 Dec 08:13, from Latest Version); checked: the copy in Applications is arm64, 0.3.3; a copy of it at the trial's size: start 0.49 s, sign-in 0.17 s, every screen 0.07–0.13 s, 0.03 s per search key
- [x] Step 6: Q85 = A and GO (Danny, in chat, 7 Dec 2026)
- [x] Step 7: built 0.3.4: red band when translated (B425), one Universal installer (B424), the build fills Latest Version; also copied to the shared folder's Latest Version
- [x] Step 8: new tests fail without the fix; full run twice: 968 unit, 311 program passed, 2 skipped (B426: teardown timeout at the end, also on 5 Dec)
- [x] Step 9–10: AUDIT.md, BUGS, CHANGELOG, DECISIONS, HANDOVER
- [ ] Danny installs 0.3.4 on his Mac and Dr L.'s, the same day
**Tests for this stage:**
- [x] speed measurement (scratchpad, Playwright): the Intel build 10–60× slower, the Apple-chip build as fast as source
**Status:** 🟢 built and tested (7 Dec 2026); install waits for Danny
**Open questions:** none (Q85 = A)

### STEP 10 — 0.3.3: Danny's findings on 0.3.2 (B420–B423) (Workflow B, 3–5 Dec 2026)
**Goal:** the search box and the list columns look right at every window width.
**Checklist:**
- [x] B420–B423 written in BUGS.md
- [x] Q84 answered (B, 4 Dec): nothing changes
- [x] Built: one ring on the search box; columns keep their place; nothing squeezed, overlapping or cut off at 800–1400 px
- [x] Full run: 968 unit, 306 program, 23 installed (0.3.3)
- [ ] Danny installs 0.3.3 on both Macs and looks at a narrow window
**Tests for this stage:**
- [x] b420-layout (3 tests); B423 fails on the 3 Dec layout
**Status:** 🟡 IN PROGRESS (built 5 Dec; install waits for Danny)
**Open questions:** none

### STEP 6 — Items: edit and categories (B415–B417): wait for approval (Workflow B, 1 Dec 2026)
**Goal:** Danny answers Q82–Q83 and says GO before B415–B417 are built.
**Checklist:**
- [x] B415–B417 written in BUGS.md
- [x] Questions page Q82–Q83: https://claude.ai/artifact/LGCrs9iML1kiijymmy8JCh
- [x] Danny answers Q82, Q83 (both A, 1 Dec)
- [x] Danny says GO (3 Dec, "Yes, build them")
- [x] Built and tested: 968 unit, 305 program, 23 installed (0.3.2)
**Tests for this stage:**
- [x] answers read back from the page's answers collection (3 Dec)
**Status:** 🟢 SIGNED OFF (3 Dec 2026, built; install waits for Danny)
**Open questions:** none

### STEP 6 — Hostile round 2: wait for approval (Workflow B, 28 Nov 2026)
**Goal:** Danny answers Q51–Q55 and says GO before any of B116–B148 is fixed.
**Checklist:**
- [x] ~180 scenarios run by five testers; every finding reproduced (B148 flaky)
- [x] Written into BUGS.md › Hostile round 2
- [x] Findings page with a proposed fix per bug and five illustrated questions
- [ ] Danny's answers and GO
**Tests for this stage:**
- [x] Page opens without errors; each answer changes the picture (checked in the browser)
**Status:** 🟡 IN PROGRESS
**Open questions:** Q51–Q55

### STEP 6 — Requests A1–A8: wait for approval (Workflow B, 28 Nov 2026)
**Goal:** Danny answers the questions on A1–A7, reviews the A8 plan, and says GO before anything is built.
**Checklist:**
- [x] Steps 1–2: all eight requests read and checked against the code (Icon.jsx, Sidebar.jsx, App.jsx, menu.ts, styles, Staff.jsx, the importer run on the two real files: counts only, nothing copied into the project)
- [x] Step 3: written down as B70–B77 in `BUGS.md`
- [x] Step 4: order planned (`BUGS.md` › B70–B77, “Order planned”)
- [x] Step 5: shown: questions page (9 questions, live pictures, proposed answers, GO button; tested: every answer redraws its picture, 0 errors) and the A8 plan page (6 sections, three hand-over lists)
- [x] Step 6: Danny's answers and GO ✅ 28 Nov: all nine A, GO (Q33–Q41). New the same day: A9 restock rights (B78) and real people in the trial (Q42): round 2 shown, waiting
**Tests for this stage:**
- [x] Both pages open with 0 console errors; every question has a picture for every answer
- [x] Danny's answers read back from the page (`requests` collection, version 37) and logged in `PLAN.md` › Q&A
**Status:** 🟡 IN PROGRESS
**Open questions:** none for A1–A7 (answered 28 Nov); A8 review open
**Status:** 🟢 GO given (28 Nov 2026)

### STEP 7–10 — Requests A1–A6: build, test, audit, files (Workflow B, 28 Nov 2026)
**Goal:** build what Danny approved (Q35–Q41 = A), each with a test that fails without it.
**Checklist:**
- [x] B70 (A1) icons: one Lucide family (ISC, notice kept in the built program), a gear for Settings, 12 different menu icons. ✅ requests.spec › B70 + unit test (menu icons distinct)
- [x] B72 (A3) the look: teal #0E7490, plain-case labels, 14 px body, no bar beside the menu entry, “Later” tags; every drop-down shaped like the text boxes, its open list drawn by the program (click, arrows, Space, Enter, letters, Escape). ✅ requests.spec › B72
- [x] B71 (A2) sidebar: drag 180–320 px, double-click 220, fold to 56 px icons (names on pointing), ⌘\ / Ctrl+\, remembered on this computer. ✅ requests.spec › B71
- [x] B73 (A4) Back: to where you came from, named, filters and scroll kept, ⌘[ / Alt+←; the menu starts afresh; typed counts ask first. ✅ requests.spec › B73 ×2
- [x] B75 (A6) Head Doctor mark on the profile (with who named them and when) and in the staff list. ✅ requests.spec › B75
- [x] B74 (A5) Item list: F22 above. ✅
- [x] Full test pass (unit + program) recorded ✅ 28 Nov: 188 of 188 unit, 113 of 113 program
- [x] Each fix undone on its own makes its test fail ✅ 10 of 10
- [x] Audit: diff touches only the planned files (AUDIT.md) ✅ (plus 6 screenshots the tests redraw)
- [x] Files: BUGS, CHANGELOG, DECISIONS, HANDOVER, reach-notes (F53) ✅
**Not in this step:** A7 real-data trial (waits for round 2: Q42, and A9 comes first), A9 restock rights (waits for round-2 answers and GO), A8 (Danny's review).
**Status:** 🟢 DONE (28 Nov 2026), committed on Danny's word

### STEP 7–10 — Hostile pass before installing (Workflow B, 28 Nov 2026)
**Goal:** find and close holes before real data and sharing (Danny's request).
**Checklist:**
- [x] Five independent testers, ~140 scenarios; every finding reproduced by me (34 bugs, B81–B114)
- [x] Shown with fixes and five questions; Danny's answers (Q46 A, Q47 B, Q48 A, Q49 A, Q50 A) and GO
- [x] All 34 fixed, plus B115 found while fixing
- [x] Conformance: every trial action passes the new rules with zero refusals; a joining Mac gets identical records (unit)
- [x] 35 fixes each undone on their own made a test fail (29 unit, 6 program)
- [x] Full pass: 249 unit, 126 program; installers 0.2.0 rebuilt, their own test passes (no Developer Tools)
- [x] Guide updated (version 4)
- [ ] Danny installs and sets up; Dr L. joins
**Status:** 🟢 DONE (28 Nov 2026), not committed

### STEP 7–10 — A10 the trial on two Macs (Workflow B, 28 Nov 2026)
**Goal:** Danny's Mac and Dr L.'s Mac run the real-data trial next to the real inventory system, kept the same through a shared iCloud folder.
**Checklist:**
- [x] Shared-folder sync: own file per Mac, reads all, half-synced lines wait, passwords never there. ✅ unit folderTransport ×3
- [x] Settings › Sharing (pick, stop, other Macs' last changes) and joining from the first-start screen. ✅ program B79 (two copies, one folder)
- [x] DEMO / real switch on the sign-in screen and in Settings: asks, restarts, remembered. ✅ program B79 switch; the built app restarted itself into each side (tried by hand-driven test, switch set back to DEMO)
- [x] Installers 0.2.0 (Apple chip, Intel); the built app's own test passes. ✅ b60
- [x] Guide for both Macs. ✅ https://claude.ai/artifact/KmxewCatv5nryVCoFRzmdp
- [x] B80 found and fixed (changes in the same millisecond). ✅ unit B80
- [x] Full pass: 201 unit, 118 program; no real names in project files (her first name replaced by “Dr L.”)
- [ ] Danny installs and sets up; Dr L. joins (their steps)
**Status:** 🟢 built and tested (28 Nov 2026), not committed

### STEP 7–10 — A9 restock rights and A7 real-data trial (Workflow B, 28 Nov 2026)
**Goal:** build round 2 as answered (Q42–Q45) and the trial approved in round 1 (Q33, Q34).
**Checklist:**
- [x] B78 (A9): stock changes need Work+ and Doctor or Nurse, in the store; screens hide the buttons with the reason; Settings marks who can't. ✅ unit A9 ×2, program B78
- [x] Freezing a stock take and the Excel loading stay with Management (Q45 = A). ✅ unit A9, store test B76
- [x] B76 (A7): trial copy with its own folder, no DEMO, red stripe, title; `npm run trial` and ~/Applications launcher (started once here: folder created, closed before set-up). ✅ program B76
- [x] Trial reading of the must-fix rows, “To check” marks, filter, Checked button; strict rule kept outside the trial. ✅ unit trialImport ×3, store B76, program B76
- [x] June people: names, jobs, professions; no invented training; placeholder left out. ✅ unit juneStaff ×3, program B76
- [x] Full pass: 197 unit, 116 program; 6 of 6 undo checks fail without the fix
- [x] No real names in project files (789 real item and people names checked; only generic words such as “splint”)
- [ ] Danny loads the real data in the trial himself (his password, his first start)
**Status:** 🟢 built, tested, committed on Danny's word (28 Nov 2026)

### ARCHIVE — clear away the June prototype (26 Nov 2026)
**Goal:** only the new app is left in sight; nothing is lost.
**Plan (dry run printed, waiting for Danny's OK):**
- New iCloud folder `AI Projects › REACH Inventory` replaces `AI Projects › Medical Suite`:
  - `Source data (real)` ← Stock Take 2026.xlsx (iCloud; the only version) and **Medevac Bag Check List.xlsx from Downloads** (the newest: counts through May 2026)
  - `Archive – June 2026 prototype` ← medical-suite.html, medical-suite copy.html, Foundation (3 files), the older Medevac Bag Check List.xlsx from iCloud (counts through Mar/Apr), and from Downloads: 16 medical-suite*.html, medical-suite-backup-2026-06-25.json, inventory-store-2026-06-26.csv
- Trash (recoverable): an empty sub-folder, the Dock app `~/Applications/Medical Suite.app`
- GitHub: remove `index.html` (identical to the archived medical-suite.html, md5 b065284d…). The public page stops showing real data.
- Separate yes/no: rewrite GitHub's history so the old copies disappear there too (force-push).
**Tests:** file counts before = after; md5 of each moved file unchanged; live page no longer shows the stock list.
- [x] Danny's OK in chat (26 Nov 2026): "yes, archive everything we don't need anymore"
- [x] 26 files moved, 0 failures; 26 of 26 fingerprints identical before and after
- [x] README.txt written in iCloud › AI Projects › REACH Inventory
- [x] Old "Medical Suite" folder (only .DS_Store and an empty sub-folder left) and the Dock app → Trash
- [x] `index.html` removed from the repo, pushed
- [x] Live page checked after GitHub Pages rebuilds ✅ 28 Nov 2026: https://danielfuchsnuernberg.github.io/medical-suite/ answers 404 (the June app and its stock list are gone from the live site)
  - 27 Nov 2026, checked after push 6417723: https://danielfuchsnuernberg.github.io/medical-suite/ still answers 200 with the June app (last-modified 25 Nov 15:26, contains the stock list). Pages isn't rebuilding: a file pushed today returns 404. **Only fix: Danny unpublishes the site** (GitHub › medical-suite › Settings › Pages › Unpublish site, or Source: None).
- History rewrite: **not done** (Q1 = leave)
**Status:** 🟢 DONE (28 Nov 2026)

### STEP 6 — Bug hunt (Workflow B) — closed 26 Nov 2026
Danny: nobody uses the June app, so no patches. All 26 bugs are rules for the new app (`BUGS.md`).

### STEP 6 — Bug hunt: wait for approval (Workflow B, 26 Nov 2026)
**Goal:** Danny decides which prototype bugs get patched now; the rest become rebuild rules.
**Checklist:**
- [x] Steps 1–3: all bugs read, reproduced, written into `BUGS.md` (B1–B26 + data list)
- [x] Step 4: fix order planned (`BUGS.md` › Fix order)
- [x] Step 5: before/after shown (page, tab 2)
- [x] Step 6: Danny's GO, and Q11 answered (is the June app in real use?) ✅ 26 Nov: “No one uses the app or webpage” (Q11): no patches; all 26 bugs became rules for the new app
**Status:** 🟢 CLOSED (26 Nov 2026; ticked 28 Nov)
**Open questions:** none (Q1 = leave history, Q11 = not in use, Q2–Q10 answered in Stage 2)

### STAGE 1 — Plan Mode
**Goal:** the brief is captured verbatim and the existing app is fully stock-taken.
**Checklist:**
- [x] Newest version found on the Mac and the project set up in `~/Documents/GitHub/medical-suite` (git repo, cloned)
- [x] `.gitignore` keeps out real data, secrets and build output
- [x] Rule-book files + `CLAUDE.md` created
- [x] Brief written verbatim into `PLAN.md`
- [x] Stock-take: every line read, app run, measurements recorded (`ARCHITECTURE.md`, `BUGS.md`, `AUDIT.md`)
- [x] Stock-take shown visually (map: green / amber / red)
- [x] Danny confirms nothing is missing from the brief ✅ 28 Nov 2026: “Nothing missing”
**Tests for this stage:**
- [x] Live page, repo and iCloud file have the same md5 (b065284d…)
- [x] App opens with 0 console errors; every Inventory action tried once on a copy
- [x] Ignored paths checked with `git check-ignore`
**Status:** 🟢 SIGNED OFF (28 Nov 2026)
**Open questions:** none for this stage (Q1–Q10 belong to Stage 2)

### STAGE 2 — Q&A
**Goal:** zero open questions.
**Checklist:**
- [x] Q1–Q10 asked on the illustrated questions page
- [x] Danny's answers logged in `PLAN.md` › Q&A (Q1–Q11)
- [x] Follow-up questions asked and answered: Q6 → C (26 Nov), Q4 → B, straight to the real Mac/Windows program (26 Nov)
- [x] Danny confirms there are no open questions left (26 Nov: "Yes, start Stage 3")
**Tests for this stage:**
- [x] Every row in the Q&A table has an answer (11 of 11, checked 26 Nov)
**Status:** 🟢 SIGNED OFF (26 Nov 2026)
**Open questions:** none

### STAGE 3 — Explain It Back
**Goal:** Danny sees the whole new app as one picture and says "yes, that's it".
**Checklist:**
- [x] One page shows: who uses it on which device; the screens (menu sections); what is shared with EDP and how; the server and offline sync; the controlled-drug register; how the June bugs become rules
- [x] Every answer Q1–Q11 is visible on the page, and nothing on it goes beyond them (anything new = a question, back to Stage 2)
- [x] No real staff or stock data on the page (all examples marked)
- [x] Every June feature (F1–F14) shown as kept / changed / not in this app, on the page and in `CHANGELOG.md` (Danny, 26 Nov: "The UI is good. But you are doing the underneath leg work.")
- [x] Danny says "yes, that's it" (page, 26 Nov: all parts Right, overall "sounds good"; 3 corrections applied, page version 3)
**Tests for this stage:**
- [x] Each of Q1–Q11 traced to a spot on the page (table at the bottom of the page, part “Your answer”)
- [x] Page checked at desktop (1024 px) and phone width (375 px): no sideways scroll, 0 console errors; 9 rules cover all 26 bug IDs exactly once (counted in the page); June table 18 rows = 9 kept, 7 changed, 2 not in this app, same as `CHANGELOG.md`; all 12 menu items show their June line
- [x] grep: no staff names or real item counts on the page (0 hits)
**Page:** https://claude.ai/artifact/LcTfsHesU2Jap8q6ajrB6E (source `docs/stage3/reach-inventory-blueprint.html`; answers in its `stage3` collection: 11 read 26 Nov, logged in `PLAN.md`)
**Status:** 🟢 SIGNED OFF (26 Nov 2026)
**Open questions:** none

### STAGE 4 — Demo Version
**Goal:** every feature has an ID, a clickable demo on the June screens and a "how to use it"; the Master Checklist is approved.
**Checklist:**
- [x] Part 1: feature list drafted (F1–F18) and shown on a page (27 Nov 2026)
- [x] Danny approves the feature list, and answers Q12 (27 Nov: every part Right, overall "Yes, that's it"; Q12 = A)
- [x] Part 2: demo batch 1 — F1, F2, F3 (foundation), built 27 Nov: https://claude.ai/artifact/StpM5fCjwefG2B5dpEjXQ1 (source `docs/stage4/demo-batch1-foundation.html`, answers in its `batch1` collection). Self-test: every step played through in the browser, all 12 checks ticked (F1 3/3, F2 3/3, F3 6/6); 1280 px and 375 px, no sideways scroll, 0 console errors; no real names (checked against the June staff list)
- [x] Demo batch 2 — F6, F7, F8, F9, built 27 Nov: https://claude.ai/artifact/6BQkgEH6GWzkNpFnUb1PiT (source `docs/stage4/demo-batch2-inventory.html`, answers in its `batch2` collection). Self-test: all 14 checks set off in the browser (F6 3, F7 3, F8 4, F9 4); found and fixed my own UTC date slip in Edit and CSV (the B13 kind); 1280 px and 375 px, no sideways scroll, 0 console errors; no real names
- [x] Q13–Q16 answered 27 Nov (A, A, A, B: all as proposed)
- [x] Demo batch 3 — F10, F11, F12, F13, built 27 Nov: https://claude.ai/artifact/T2kdcaV7wUAMhAW9dUNgrc (source `docs/stage4/demo-batch3-records.html`, answers in its `batch3` collection). Self-test: all 23 checks set off in the browser (F10 4, F11 4, F12 9, F13 6); one wording slip fixed (correction line said “took it out personally”); 1280 px and 375 px, no sideways scroll, 0 console errors; no real names; no UTC dates
- [x] Demo batch 4 — F14, F15, F16, F5, F4, built 27 Nov: https://claude.ai/artifact/5zWdHUrVZmwU1oYSvCxXSL (source `docs/stage4/demo-batch4-people.html`, answers and Q17–Q19 in its `batch4` collection). Self-test: all 15 checks set off (F14 4, F15 2, F16 2, F5 4, F4 3); Q17–Q19 options change the demo; fixed my own slips (log showed “null → null”, settings changes filed under Inventory); 1280 px and 375 px, no sideways scroll, 0 console errors; no real names
- [x] Q17–Q19 answered 27 Nov: Q17 B, Q19 A; Q18 parked until the roster gets its own stages (Danny: it follows another set of rules)
- [x] Each batch approved by Danny (all four, 27 Nov) — batch 4: ✅ 27 Nov (F14, F16, F4, overall Right; 14 of 15 checks seen; F16 approved as the idea, details later) · batch 1: ✅ 27 Nov (F1, F2, F3 and overall Right, no notes; the page recorded 4 of 12 checks seen by him: B12, B5, B7, B3) · batch 3: ✅ 27 Nov (all Right; all 23 checks seen; ✕ to remove a doctor's right added on his note, page version 2) · batch 2: ✅ 27 Nov (F9 and overall Right; F6–F8 strips not ticked separately; he set off all 16 checks; note on controlled drugs → Q13–Q16)
- [x] Part 3: Master Checklist in this file, one block per feature; every B1–B26 is a test (27 Nov: 19 blocks incl. ALL, 99 lines; page https://claude.ai/artifact/Pfif45D4mRjcwXffz4XsT7, built from this file by `docs/stage4/master-checklist-build/build.js`, answers in its `master` collection)
- [x] Danny approves the Master Checklist (27 Nov, in chat: “Yes, sign off Stage 4”; roster moved to later on his note “Roster I would tackle later.”)
**Tests for this stage:**
- [x] Page counts: 14 of 14 June features have a home; 26 of 26 bugs sit with exactly one feature; 18 rows in the table (checked 27 Nov in the browser)
- [x] Page checked at 1100 px and 375 px: no sideways scroll, 0 console errors; no real stock or staff data (grep 0 hits)
- [x] Every demo opens with 0 console errors and uses made-up data only (batches 1–4 and the Q13–Q16 page: checked in the browser at desktop and 375 px; each page grepped against the June staff names: 0 hits)
- [x] Every Master Checklist block traces to a feature ID, and every bug ID appears in it (script count 27 Nov: 18 of 18 features, 26 of 26 bugs, Q3–Q10 and Q13–Q19 all referenced, 99 line IDs, no duplicates; page shows the same counts; 1200 px and 375 px, 0 console errors)
**Page (part 1):** https://claude.ai/artifact/AKdfUCwrTn4bZ56tqzQA5F (source `docs/stage4/reach-inventory-features.html`; answers in its `stage4` collection)
**Status:** 🟢 SIGNED OFF (27 Nov 2026)
**Open questions:** none (Q18 parked with F16, later)

### STAGE 5 — UI / Architecture
**Goal:** the look (June UI as a component list with states) and the structure (folders, modules, data model, store door, server and desktop path) are shown, written into ARCHITECTURE.md and DECISIONS.md, and approved.
**Checklist:**
- [x] Read EDP's architecture and the REACH project's agreed Core rules (27 Nov)
- [x] Line up with REACH Core: deleting, levels (Q20), people list, times, name and parts (Q21), REACH line in CLAUDE.md (27 Nov: all yes, Q20 A, Q21 A) — page https://claude.ai/artifact/S65PV6inHY3UG8h87fo3sz
- [x] Feature list, Master Checklist and CLAUDE.md updated to the answers (27 Nov)
- [x] UI: tokens, type, spacing, layout, component list, empty / loading / error states — shown visually (https://claude.ai/artifact/CDkrByh9ypq4YXu4sN7vBj, 12 building blocks × 7 states)
- [x] Architecture: folders, modules, data model (Core shape), store door, offline queue, change log, dependencies with versions; real alternatives named — shown visually (same page)
- [x] ARCHITECTURE.md and DECISIONS.md written (marked PROPOSED until GO)
- [x] Danny approves UI and architecture (GO) — 27 Nov 2026, on the page: look Right, overall GO; other parts not ticked separately
**Tests for this stage:**
- [x] Every Master Checklist line maps to a module in the architecture (page count: 103 of 103)
- [x] Every REACH Core rule R1–R12 maps to a place in the architecture (12 of 12)
**Status:** 🟢 SIGNED OFF (27 Nov 2026)
**Open questions:** the doctor-only controlled-drug tick (Danny's new idea, 28 Nov; Workflow B, shown before building); Q26 answered: A, A, A; server location goes to the REACH chat (SD2 / EDP Q44)

### STAGE 6 — Execution
**Goal:** build F1 → F15 in the order of the Master Checklist; each feature is built, then every one of its lines is proven by a test that can fail, then Danny tries it.
**Checklist:**
- [x] Workspace set up as approved in Stage 5: npm workspaces, `packages/core` (TypeScript), `packages/store` (stub until F3), `apps/desktop` (React 18.3.1, Vite 5.4.21, Electron 45.5.0), Vitest 3.2.4, Playwright 1.65.1 (27 Nov)
- [x] F1 window, menu and search: built, 5 of 5 lines tested in the real program (27 Nov)
- [x] F3 works without internet (the store door): built, 7 of 7 lines tested in the real program; built before F2 (Danny, 27 Nov) — the server parts are proven against a stand-in server until REACH decides the real one
- [x] F2 sign-in and levels: built, 8 of 8 lines tested in the real program (28 Nov); Q22 = A. The parts that need the server (one REACH account shared with EDP; “first sign-in needs internet”) wait for REACH SD2
- [x] F4 activity log: built, 4 of 4 lines tested in the real program (28 Nov); EDP's part proven with the stand-in server until EDP is joined (SD2)
- [x] F5 settings: built, 7 of 7 lines tested in the real program (28 Nov); Q23 = C
- [x] F6 overview: built, 4 of 4 lines tested in the real program (28 Nov); the cards open a first version of Store and bags (F7 adds its filters, sort and CSV)
- [x] F7 Store and bags: built, 3 of 3 lines tested in the real program (28 Nov); a row opens a stand-in item page until F8 fills it in
- [x] F8 item page: built, 5 of 5 lines tested in the real program (28 Nov); Q24 = C applied
- [x] F9 restock and dispense: built, 4 of 4 lines tested in the real program (28 Nov); controlled drugs: + and − both lead to the register (Q8, F12.9), and their amount can't be edited or moved outside it (gap left in F8, closed)
- [x] (F12, before building) Q25: does moving a controlled drug between places need its own register line? ✅ 28 Nov: A (a “Moved” line with a witness, no doctor)
- [x] F10 count a bag: built, 4 of 4 lines tested in the real program (28 Nov); controlled drugs are shown but counted in the register (F12)
- [x] F11 stock takes: built, 4 of 4 lines tested in the real program (28 Nov); the server part proven with the stand-in server until REACH SD2
- [x] F12 controlled-drug register: built, 11 of 11 lines tested in the real program (28 Nov); a request reaches the doctor on any synced computer (stand-in server until REACH SD2)
- [x] F13 backup and import: built, 8 of 8 lines tested in the real program (28 Nov); loading the Excel lists done (Q26 = A, A, A); nightly backups on this computer until the server (SD2)
- [x] F14 staff (28 Nov) · [x] F15 training (28 Nov)
**Tests for this stage:**
- [x] Unit tests: `npx vitest run` → 181 of 181 pass (28 Nov, after the Stage 8 fixes)
- [x] Program tests: `npx playwright test` → 105 of 105 pass (F1 5, F2 8, F3 7, F4 4, F5 7, F6 4, F7 3, F8 5, F9 4, F10 6, F11 4, F12 16, F13 9, F14 6, F15 6, Stage 7 4, Stage 8 6, installed Mac app 1) (28 Nov)
- [x] Each program test can fail: F1.5 (date tick broken), F3.6 (a failed save pretended to work: the June B22), F3.7 (a new version threw old data away: the June B3), unit F3.4/F3.5 (movements overwritten instead of added); F2: 7 rules broken one at a time (last Manage person, archive yourself, wrong password accepted, stay signed in ignored, Settings unlocked, 24-hour delete rule, one-time password by Work level) and the new same-moment test (B27); F4: 6 rules broken one at a time (newest first, filter by app, one record's history, old → new, what was there, locked entries); F5: 8 rules broken one at a time (archived users count, case-only rename, base time zone, styled boxes, Manage only behind and on the screen, bag with stock, country proposes time zone); F6: 8 rules broken one at a time (exactly-required counted low (B1), no amount counted OK (B25), bag ignoring missing amounts, expired line still Ready, Store never saying reorder (B10), warnings opening every line, Overview not following changes, Store line without reorder level as in June); F7: 8 rules broken one at a time (category filter ignored, archived always shown, sort ignored, Clear filters leaving expiry, CSV of all lines instead of what is shown, file date from the computer in UTC (B13), row click doing nothing, spreadsheet-formula guard removed); F8: 12 rules broken one at a time (join ignoring the lot, join ignoring the expiry (unit test), new line copying the required amount, place editable in Edit, fractions accepted, duplicate item name accepted, delete after 24 hours, delete without confirm, View level seeing change buttons, movements of every item, a move saved piece by piece (unit test), an error left on the page after closing a box; Q24: always archive, never archive, archive after a part move). Two survived at first (lot, piece by piece): the tests were made stronger, then both failed; F9: 8 rules broken one at a time (0 accepted, decimals accepted, more out than is there, not logged as restock or dispense, plain dispense of a controlled drug in the store and on the screen, controlled amount editable, controlled drug movable); F10: 11 rules broken one at a time (empty saved as 0 (B16), switching place wipes counts, searching wipes counts, leaving without asking, the next person sees typed counts, a bad count saved anyway, bad box not red, result hides “not counted”, a same count reported as changed, closing the program without asking, asking with nothing typed). Two survived at first (empty saved as 0, next person): the tests were made stronger, then both failed; F11: 7 rules broken one at a time (a stock take changeable, an archived line shown as present, names not copied, file name and file dates from the computer's clock (B13), the menu not going back to the list, an ignored delete showing “what was there”); F12: 17 rules broken one at a time (Manage counting as a doctor, PIN not checked, a request coming off before approval, a refusal counting, an emergency not flagged, no red note on Home, own witness, the approving doctor as witness, Manage changing the list (survived at first: only the button was hidden; the test now tries it behind the screen), Manage seeing the give-right box, the last doctor removable, register lines changeable, a correction below 0, receiving needing a doctor, more than the balance, a move changing the balance, a missing kind guessed as an emergency); F13: 13 rules broken one at a time (more than 30 kept, no backup at opening, no data version, a backup without stock accepted, without people accepted, Restore without the tick, no copy before a restore, screens not told after a restore (B2), double spaces, lots like dates, items twice and 1900 dates not flagged, Work level restoring); Head Doctor: 13 rules broken one at a time (no medical-code step, someone else's code, Work level setting a profession, a nurse on the doctors' list, no automatic lone Head Doctor, naming a second Head Doctor keeping the first, two named both counting, no red note, Work level naming Head Doctors, Management ticking drugs, ticking without a witness, ticking without opening the register (survived at first: the test only checked words both lines share; now it checks the Opening line), unticking without a reason, the box not greyed); F13.6 loading: 10 rules broken one at a time (the oldest month loaded, the stock take not sent to the Store, a known controlled drug not waiting, a ticked row not waiting, loading offered with rows to fix (screen and store), an existing line doubled, confirmed without a witness, anyone deciding a waiting row, Work level loading); F14: 11 rules broken one at a time (archived people's emails free, emails case-sensitive, counts including archived (rules and screen), Work level changing details, archived people editable, any office accepted, archived always shown, Delete offered for old people, the menu keeping a profile open, Work level seeing Archive) — each failed; F15: 13 rules broken one at a time — 12 failed (the June month overflow, 30 days not due, expired a day late, future dates, archived people offered courses or counted (rules and screen), the store assigning to archived people, Work level managing training, the expiry not worked out again, Renew for archived people, the log saying “renewed” for a first completion); 1 survived and is harmless: the screen's own “not archived” check on Assign, because the list of courses offered to an archived person is already empty (proven by the unit mutation above), so the button still can't show when broken, then restored
**Status:** 🟢 built (28 Nov 2026): F1–F15 built, every line tested, each feature committed; Danny tries features as they land (asked after each).
**Open questions:** none

### STAGE 7 — Testing
**Goal:** try to break release 1 as a hostile engineer; every bug into `BUGS.md` and fixed through Workflow B (shown to Danny, his GO, then built); then a full test pass.
**Checklist:**
- [x] 1. Every acceptance line of F1–F15 tested in the real program (the 94 program tests, one or more per line, each shown able to fail) — re-run after the fixes ✅ 28 Nov: 98 of 98 (94 + 4 Stage 7). Changed to match the fixes, never weakened: 7 expected messages (new wording), the duplicate rows in F13.6 (same lot now), and F13.4/F13.5 run as “this computer only” (no server yet; Q30)
- [x] 2. Hostile pass (28 Nov): three independent testers, one per area (data, sync and backup · stock and register · people, settings and screens), each bug reproduced before it is reported; then my own pass on the screens (phone width, double clicks) ✅ 28 Nov: 9 + 11 + 11 reported by the testers, 2 by me; merged into 29 (some share a cause)
- [x] 3. Every reported bug checked again by me and written into `BUGS.md` (B29 onward), with symptom, cause, files and severity ✅ 28 Nov: the serious ones re-run by me (marked re-run), the rest read in the code; B29–B57
- [x] 4. Fix order and a before/after for each bug shown to Danny; his GO — shown 28 Nov: https://claude.ai/artifact/AkyM73Bj5RU7iktEmozZxc (Q27 below-zero stock, Q28 commas in amounts, Q29 required 0; then GO) ✅ 28 Nov: Q27 = A, Q28 = A, Q29 = A, GO for all 29
- [x] 5. Fixes built (Workflow B), each with a test that failed before the fix ✅ 28 Nov: 22 unit tests + 4 program tests for B29–B57 (`packages/store/test/stage7.test.ts`, the B38–B42 block in `packages/core/test/importExport.test.ts`, `tests/app/stage7.spec.mjs`); each fix undone on its own: its test failed (35 of 35)
- [x] 6. Full pass after the fixes: all unit and program tests ✅ 28 Nov: 172 of 172 unit, 98 of 98 program
**Tests for this stage:**
- [x] `BUGS.md` has no open item from the new app ✅ 28 Nov (B27–B57 closed)
- [x] The full pass after the fixes is recorded here, with counts ✅ 172 + 98, 28 Nov
**Status:** 🟢 SIGNED OFF (28 Nov 2026): every item and stage test ✅
**Open questions:** Q30 (parked until the server, SD2)

### STAGE 8 — Audit
**Goal:** confirm every Master Checklist line of release 1 (ALL, F1–F15) against the code and its test, not against memory; check the diff and the decisions log; write the result into `AUDIT.md`.
**Checklist:**
- [x] 1. Every line F1.1–F15.6 has at least one test with its ID that passes (script, not by eye) ✅ 28 Nov: 89 of 89
- [x] 2. Every line read against the code by two independent auditors (ALL and F1–F7 · F8–F15), each line with file:line, or a gap ✅ 28 Nov: 98 lines, 71 met, 26 partly (12 wait for the server, 1 placeholder), 1 not met; my re-runs confirmed the serious ones
- [x] 3. The nine ALL rules checked myself (real data, country settings, look, dates, log, plain text, Mac/Windows/phone, name, Core rules) ✅ 28 Nov: gaps in ALL.1, .2, .5, .7, .8, .9
- [x] 4. No unplanned files: every file in the repo is in the folder layout of `ARCHITECTURE.md`, or listed ✅ 28 Nov: top level as planned; inside `packages/core` grouped differently, ARCHITECTURE.md to update in Stage 9
- [x] 5. Every decision made while building is in `DECISIONS.md` ✅ 28 Nov: Q27, Q28 added
- [x] 6. Every gap found is in `BUGS.md` (or a question), not fixed without GO ✅ B58–B69 (Q31, Q32)
**Tests for this stage:**
- [x] `AUDIT.md` has the dated result with counts ✅ 28 Nov
**Status:** 🟢 SIGNED OFF (28 Nov 2026): audit done, its 12 gaps fixed after Danny's GO (Q31 = A, Q32 = B); 181 unit + 105 program tests pass; two steps of B60 are Danny's (signing, a Windows try)
**Open questions:** none

### STAGE 9 — Handover
**Goal:** a stranger, or next-session-me, can pick this up from the files alone.
**Checklist:**
- [x] `ARCHITECTURE.md`: “As built” section (folders, records, how to build, run and test) next to the approved target ✅ 28 Nov
- [x] `HANDOVER.md` rewritten: what exists, how to run (source and installers), how to test, current state, known limits, next steps ✅ 28 Nov
- [x] `CHANGELOG.md`: dated entry ✅ 28 Nov
- [x] `CHECKLIST.md` statuses final; the old archive and bug-hunt blocks closed (live page 404, Q11) ✅ 28 Nov
- [x] Every project file present and current (PLAN, CHECKLIST, ARCHITECTURE, DECISIONS, BUGS, AUDIT, CHANGELOG, HANDOVER) ✅ 28 Nov
- [x] Stage 1's last item: Danny confirms nothing is missing from the brief ✅ 28 Nov: “Nothing missing”
**Tests for this stage:**
- [x] The handover followed as a stranger would, in a fresh copy of the repo: install, unit tests, program tests ✅ 28 Nov (see AUDIT.md)
**Status:** 🟢 SIGNED OFF (28 Nov 2026)
**Open questions:** none

## Master Feature Checklist
**Approved by Danny, 27 Nov 2026 (Stage 4 signed off).** Changed the same day to line up with the REACH Core rules, on Danny's answers (Stage 5 alignment page: five points yes, Q20 = A, Q21 = A). This is the hard reference for Stages 6–8. A feature is done only when every line in its block is ✅, each proven by a test that can fail. In brackets after each line is where it comes from: a June bug (B…), an answer (Q…), Danny's own words, or the approved demo.
Status per block: 🔴 not built · 🟡 building · 🟢 built and tested. Feature list: `PLAN.md` › Target feature list.

### ALL — rules for every feature
- [x] ALL.1 No real stock, staff or patient data in the code or in Git. Real data only comes in through import (F13). (CLAUDE.md, B9) ✅ 28 Nov (Stage 8): tracked files hold DEMO data only; 574 real item names checked: 0 in Git (B58 fixed); `imports/` git-ignored; history keeps the June list (Q1)
- [x] ALL.2 Everything country-specific is a setting (F5), never written into the code. (brief, Stage 3) ✅ 28 Nov: no country in the code; the stamp and the country list come from Settings (B59)
- [x] ALL.3 The June screens and look stay; no restyle before EDP F53. (Danny, Stage 3: "The UI is good") ✅ 28 Nov: June tokens and screens (audit)
- [x] ALL.4 A **moment** (when something happened) is stored in UTC and shown in the base's local time; a **calendar date** (expiry, course done) is stored as a plain date with no time, so it can never slip a day. (R6, B13, alignment 27 Nov) ✅ 28 Nov: moments in UTC shown in base time, plain calendar dates (audit; dates tests)
- [x] ALL.5 Every change is logged with who, when and old → new (F4). (B18, B19) ✅ 28 Nov: every change is a message, logged old → new; a restore no longer cuts the log (B66)
- [x] ALL.6 Everything typed is shown as plain text, everywhere. (B4) ✅ 28 Nov: React text only; the one innerHTML is fixed icon paths (audit)
- [~] ALL.7 Works on Mac and Windows as an installed program, phone and tablet sizes included. (Q3, Q4) 🟡 28 Nov: Mac installer built and tested (B60); Windows installer built, not yet tried on Windows; phone and tablet sizes tested; signing waits for Danny's certificate
- [x] ALL.8 The program is called “REACH Medical Suite” (REACH code MD); Inventory is its first part (MD1). The name is a setting until the common REACH look (EDP F53). (Q21 = A, REACH D4) ✅ 28 Nov: the name is a setting (B61)
- [x] ALL.9 Follows the REACH Core data rules (`../reach/CORE-DATA.md`): one store door, hidden random IDs plus readable numbers, the same stamps on every record (created / changed by and when, country), Active or Archived, changes sent as messages with their own ID. (REACH R4, R7, R8) ✅ 28 Nov: one store door, random IDs plus readable numbers (B62), stamps with the base's country (B59), Active/Archived, messages (audit)
**Status:** 🟢 8 of 9 met (28 Nov 2026, Stage 8); ALL.7 waits for Danny's two steps (signing, a Windows try)

### F1 — Program window, menu and search · release 1 · June J1 · demo batch 1
- [x] F1.1 Menu as in the June app: Home; Inventory (Overview, Store and bags, Item list, Count a bag, Stock takes, Controlled drugs, Activity); Team (Staff and training, Roster); Later (Patients); Settings at the bottom. Home has a card per section. (demo 1) ✅ 27 Nov: tests/app/f1-shell.spec.mjs › F1.1
- [x] F1.2 Below 720 px wide the menu sits behind ☰; it opens, closes, and every screen can be reached. No sideways scroll at 375 px. (B5) ✅ 27 Nov: › F1.2 (375 px window, drawer, every screen, no sideways scroll)
- [x] F1.3 Text with quotes, `<b>` or script tags shows as plain text in search, names and notes; no button breaks. (B4) ✅ 27 Nov: › F1.3 (img, b, script, quotes: nothing runs)
- [x] F1.4 Search at the top finds staff and stock from any screen; a result opens it. (demo 1) ✅ 27 Nov: › F1.4
- [x] F1.5 "Today" moves on while the program stays open: expiry badges change after midnight without reopening. (B7) ✅ 27 Nov: › F1.5 (clock moved past midnight; failed when the tick was broken)
**Status:** 🟢 built and tested (27 Nov 2026). Uses DEMO data until F3 brings the store door; search results open their section until F7/F8/F14 bring the item and person screens.

### F2 — Sign-in and roles · release 1 · June J1 "Acting as" · demo batch 1
- [x] F2.1 Everyone signs in with their own REACH account: one account per person, the same as in EDP. There is no "Acting as". (B12, Q6, REACH R3) ✅ 28 Nov: tests/app/f2-signin.spec.mjs › F2.1 (wrong password refused, no “Acting as”, saves carry the person) and › F2.1 (Q22 = A) (new computer set up by Management, one-time password, own password, never sent anywhere). One REACH account shared with EDP: comes with the server (SD2)
- [x] F2.2 Inside this app a person has one of three levels: View, Work or Manage. Nurses work at Work level; doctors in charge and base managers at Manage. Levels are set by Management. (Q20 = A, REACH R3, Q11) ✅ 28 Nov: › F2.2 (three levels, set by Cara, takes effect at once; View can't change stock)
- [x] F2.3 A Work-level person can't change Settings or anyone's level, and doesn't see People and access. (B12; reworded by Q23 = C, 28 Nov) ✅ 28 Nov: › F2.3 (Anna sees “Only Manage level changes settings. You can look.”, no People and access, no level boxes; checked again behind the screen; no one-time passwords from Work level)
- [x] F2.4 The last Manage-level person can't be lowered or archived; the message says why. (B14) ✅ 28 Nov: › F2.4 (Cara can't lower herself as the last one; message says why) + unit test for two changes at the same moment (B27)
- [x] F2.5 Nobody can archive themselves. (B23) ✅ 28 Nov: › F2.5 (Cara can't archive herself; Dina archived, off the sign-in list, restored)
- [x] F2.6 "Stay signed in on this computer" lets the program open offline; a first sign-in on a new computer needs internet once, and says so. (Stage 3, demo 1) ✅ 28 Nov: › F2.6 (ticked: reopens offline signed in; not ticked or signed out: sign-in screen). “A first sign-in on a new computer needs internet”: until the server, a new computer is set up by Management instead (Q22 = A); the internet part comes with SD2
- [x] F2.7 Archive stock: Work and Manage. Archive people: Manage. Delete for good: only a mistake, within 24 hours of creating it, by Manage level, logged; after that, archive only. Patient files and the change log are never deleted. (Q17, REACH R4 / Q38, alignment 27 Nov) ✅ 28 Nov: › F2.7 (a mistake deleted within 24 h by Manage, both messages kept in the log; Anna, added weeks ago, can't be deleted; Work can't archive people) + unit tests (archive stock: Work and Manage; patient files and log never deleted). Stock archiving on screen comes with F7/F8
- [x] F2.8 Controlled-drug rights don't follow these roles: see F12. (Danny, batch 2 note) ✅ 28 Nov: unit test (Manage level gives no controlled-drug right; the doctors' list does, at any level); the list itself comes with F12
**Status:** 🟢 built and tested (28 Nov 2026). Until the server exists (REACH SD2): a password per person on each computer (Q22 = A). F2.1's shared REACH account and F2.6's “needs internet once” get tested again with the server.

### F3 — Works without internet · release 1 · new · demo batch 1
- [x] F3.1 The program opens with no internet, showing the data of the last sync and the time of that sync. (Danny, Stage 3: "App also needs to Open without Internet") ✅ 27 Nov: tests/app/f3-offline.spec.mjs › F3.1 (closed, reopened with no internet: banner with last sync time, saved change still there)
- [x] F3.2 Changes made offline are kept on the computer and sent on their own when the internet is back. (Q5, Q9) ✅ 27 Nov: › F3.2 (2 changes offline → “Offline · 2 waiting” → online → both on the stand-in server)
- [x] F3.3 Sync light: green up to date, amber offline with the number of changes waiting, red not saved; a click lists what's waiting. (demo 1) ✅ 27 Nov: › F3.3 (grey with no server, green, amber with count and list, red)
- [x] F3.4 Two computers changing the same stock line: both movements count, and it's shown. (demo 1) ✅ 27 Nov: › F3.4 (Mac −1, PC +2 → 13 on both) + unit test
- [x] F3.5 Two counts of the same line that disagree: the later count is used, both are kept, and it's flagged for checking. (demo 3, approved without comment) ✅ 27 Nov: › F3.5 (11 and 9 → 9 used, both kept, banner) + unit test
- [x] F3.6 A save that fails is shown in red, and nothing pretends to be saved. (B22) ✅ 27 Nov: › F3.6 (red light, red message, unchanged after reopening; failed when the rule was broken)
- [x] F3.7 A new version carries all data over: nothing is ever replaced by built-in data. (B3) ✅ 27 Nov: › F3.7 (older data without version and app code: kept, migrated, nothing re-added; failed when old data was thrown away)
**Status:** 🟢 built and tested (27 Nov 2026). The parts that need the shared server (F3.2, F3.4, F3.5) are proven against a stand-in server in test mode; they get tested again when REACH decides the real server (SD2).

### F4 — Activity log · release 1 · June J12 · demo batch 4
- [x] F4.1 One log for all REACH apps (Inventory, People, Settings, EDP), newest first, filter by app; every entry in the REACH shape: who, which record, what changed, when, from which app. (Q7, REACH R9, demo 4) ✅ 28 Nov: tests/app/f4-log.spec.mjs › F4.1 (an EDP change through the stand-in server, a People change, an Inventory change: newest first, each with who · when in base time · app tag; filter Inventory / EDP / Settings) + unit tests
- [x] F4.2 Every change shows old → new; renaming an item keeps its history (history follows the ID, not the name). (B19) ✅ 28 Nov: › F4.2 (rename shows name: old → new; the earlier movement shows the new name; the item's history keeps its DEMO creation) + unit test
- [x] F4.3 Every delete for good is logged with who, when and what was there. (B18) ✅ 28 Nov: › F4.3 (Typo Persn deleted by Cara: “What was there: name … job … level … state”, and its creation stays) + unit test
- [x] F4.4 Nobody can edit or delete a log entry, Admins included. (demo 4) ✅ 28 Nov: › F4.4 (no edit or delete control in the log; stored messages and entries can't be changed, even from behind the screen; a changed copy with the same message ID from outside is ignored, unit test)
**Status:** 🟢 built and tested (28 Nov 2026). EDP's entries are proven with the stand-in server; they get tested again when EDP is joined through the real server (SD2).

### F5 — Settings and country settings · release 1 · June J10 · demo batch 4
- [x] F5.1 Country settings: base name, country, time zone, date style, shift times. (brief, Stage 3) ✅ 28 Nov: tests/app/f5-settings.spec.mjs › F5.1 (Cara changes base name, country → time zone proposed, date style, shifts; sidebar follows; a bad shift time is refused; the log shows country: PG → PE) + unit tests
- [x] F5.2 "Today" and every expiry follow the base's time zone. Test PNG (UTC+10) after 10:00 and Peru (UTC−5) after 19:00: no item shows "Expired" a day early. (B13) ✅ 28 Nov: › F5.2 (computer on UTC, 28 Nov 00:30 UTC: PNG base shows Saturday 28 Nov and “Expires today”; Peru base shows Friday 27 Nov and “Expires tomorrow”; never “Expired”)
- [x] F5.3 Every box in Settings looks like every other box in the app. (B8) ✅ 28 Nov: › F5.3 (every box in Settings has the same border, corners and type as the boxes elsewhere; not the browser's default box)
- [x] F5.4 A department or category in use, even only by archived records, can't be deleted; the message says who uses it. (B21) ✅ 28 Nov: › F5.4 (Training: “still used by Finn Former (archived)”; icu: used by an archived item; archive instead, Finn keeps it; an unused new entry can be deleted) + unit tests
- [x] F5.5 Renaming only the capitals is allowed (icu → ICU); a real duplicate is refused. (B24 part) ✅ 28 Nov: › F5.5 (icu → ICU accepted; ICU → fluids refused ““Fluids” is already there.”; “clinical” refused) + unit test
- [x] F5.6 Departments, inventory categories, courses and bags are managed here. (June J10) ✅ 28 Nov: › F5.6 (departments listed; category, course with months, bag added; course months changed; a bag with stock can't be archived; the Store isn't a bag) + unit test
- [x] F5.7 Only Manage level changes settings; everyone else can look at the base's settings and lists. (Q20, demo 4; Q23 = C) ✅ 28 Nov: › F5.7 (Anna: everything visible and greyed, no change buttons, no People and access; three changes tried behind the screen all refused)
**Status:** 🟢 built and tested (28 Nov 2026).

### F6 — Inventory overview · release 1 · June J4 · demo batch 2
- [x] F6.1 The June Overview: totals, attention strip, bag readiness, soonest to expire. Every card and warning opens the matching list. (June J4) ✅ 28 Nov: › F6.1 (8 item types, 89 units, 1 out, 1 expired / 1 soon; 4 cards, Store first; each of 6 cards and warnings opens exactly the lines it counts; a readiness card opens its place; numbers follow a change at once) + unit test
- [x] F6.2 A line holding exactly its required amount counts as OK; a bag is Ready only when every line is at or above it and in date. (B1) ✅ 28 Nov: › F6.2 (Bag 1 with Saline 4 of 4: Ready; one taken: Short; put back: Ready; Gauze out of date: Not ready) + unit test
- [x] F6.3 A line with no required amount makes its bag "Not set up", never Ready. (B25) ✅ 28 Nov: › F6.3 (Trauma kit: Not set up with the reason; one amount given: still Not set up; both: Ready) + unit test
- [x] F6.4 Store lines have reorder levels; below it shows "Below reorder level", and the Store card warns. (B10) ✅ 28 Nov: › F6.4 (Gloves 6, reorder at 10: “Below reorder level”; Store card “1 below reorder level”, then Reorder, then Stocked) + unit test
**Status:** 🟢 built and tested (28 Nov 2026).

### F7 — Store and bags · release 1 · June J5 · demo batch 2
- [x] F7.1 Filters: location, category, stock level (including "no required amount"), expiry; sort; show archived; clear filters. (June J5) ✅ 28 Nov: › F7.1 (each filter alone and two together; Clear filters; 4 sorts; an archived line only with Show archived, marked Archived) + unit tests
- [x] F7.2 Export CSV holds exactly what the table shows, with local dates. (June J5, B13) ✅ 28 Nov: › F7.2 (computer on UTC, still 27 Nov there: file named 28 Nov, Glucose gel expiry 2026-11-28; same rows and order as the table; follows filters everywhere) + unit tests (quotes, formulas never run, Excel mark)
- [x] F7.3 A row opens its item page. (June J5) ✅ 28 Nov: › F7.3 (click anywhere on the row, or Enter on the name: that item opens; Back keeps the filters). The page is a stand-in until F8
**Status:** 🟢 built and tested (28 Nov 2026).

### F8 — Item page · release 1 · June J6 · demo batch 2
- [x] F8.1 Stock per location with lot, expiry and status, and the item's movements. (June J6) ✅ 28 Nov: › F8.1 (Gauze: Store first, then Bag 1, each with amount, required / reorder at, lot, stock and expiry; movements show this item's changes old → new and nothing of other items)
- [x] F8.2 Move all or part of a line to another bag or the Store. It joins a matching line (same lot and expiry), or starts a new one without a required amount. Logged. (B24) ✅ 28 Nov: › F8.2 (13 of 12 refused; 5 to Bag 2: a new line without a required amount, lot and expiry carried; the rest joins it; same expiry but another lot: a new line; the log says from where to where) + unit tests (saved all or none; lot and expiry both must match). Q24 = C: a line with an amount emptied by a move stays at 0 (Bag 1 shows Out of stock); one without is archived, and the message says so
- [x] F8.3 Edit a line: the location can't be edited there (use Move); every change is logged old → new; amounts are whole numbers. (demo 2) ✅ 28 Nov: › F8.3 (place greyed with “use Move”; 2.7, −5, empty and “ten” refused, nothing saved; four changes logged old → new; the expiry also written out in words, and stored as the plain date) + unit tests
- [x] F8.4 Add a location; add an item (a duplicate name is refused); archive and reactivate; delete for good only a mistake within 24 hours, after a confirm, logged. Rights per F2.7. (demo 2, Q17, REACH Q38) ✅ 28 Nov: › F8.4 (duplicate “gauze 10×10 CM” refused; new item and a second place added; line archived and reactivated; an item in use can't be archived; delete asks first, Cancel keeps it, then logged; old DEMO lines offer no delete; Anna archives but can't delete, also behind the screen; View level sees no change buttons) + unit tests
- [x] F8.5 A "Used on EDP cases" panel waits for F17. (demo 2) ✅ 28 Nov: › F8.5
**Status:** 🟢 built and tested (28 Nov 2026); Q24 = C applied.

### F9 — Restock and dispense · release 1 · June J7 · demo batch 2
- [x] F9.1 + and − ask for a whole number, 1 or more. 0, negatives, decimals and an empty box are refused with a message, and nothing changes. (B17) ✅ 28 Nov: › F9.1 (0, -5, 2.7 and empty refused for both, nothing saved; 3 added, 2 taken by Enter) + unit test
- [x] F9.2 Taking out more than is there is refused. (June J7) ✅ 28 Nov: › F9.2 (5 of 4 refused; all 4 allowed: Out of stock) + unit test
- [x] F9.3 Every booked movement is logged old → new. (B19) ✅ 28 Nov: › F9.3 (“dispensed 2 … 12 → 10”, “restocked 6 … 30 → 36”, with who; also on the item page, which has the same + and −) + unit test
- [x] F9.4 For a controlled drug, − leads to the register (F12); there's no plain dispense. (demo 2, Q8) ✅ 28 Nov: › F9.4 (− and + on Morphine show the register note, no box to type in; “Open the register” goes to Controlled drugs; dispense, amount edit and move refused behind the screen too) + unit test
**Status:** 🟢 built and tested (28 Nov 2026).

### F10 — Count stock · release 1 · June J8 · demo batch 3
- [x] F10.1 Pick a bag or the Store and type what you find; an empty box means "not counted" and leaves the line as it was. (B16) ✅ 28 Nov: › F10.1 (a box typed then emptied stays not counted: Saline still 4; 0 is a real count; Morphine shown, counted in the register) + unit test
- [x] F10.2 Typed counts survive searching and switching location; leaving with unsaved counts asks Save / Throw away / Keep counting. (B16) ✅ 28 Nov: › F10.2 (search with no match, switch place and back: numbers kept; leaving: Keep counting / Save / Throw away each do what they say; signing out asks too; the next person never sees someone else's counts, even when the first is archived mid-count; closing the program asks, and doesn't when nothing is typed)
- [x] F10.3 A count that isn't a whole number of 0 or more shows red and blocks saving. (demo 3) ✅ 28 Nov: › F10.3 (-1, 2.5, “four”: red with the reason; Save refused, the good count not saved either) + unit test
- [x] F10.4 After saving: how many changed, the same, not counted; each change logged old → new. (demo 3) ✅ 28 Nov: › F10.4 (“Saved: 2 changed, 1 the same.”; 30 → 28 and 6 → 9 in Activity; the same count logged as “the same as before”) + unit tests (two counts from the same start that disagree are flagged, F3.5)
**Status:** 🟢 built and tested (28 Nov 2026).

### F11 — Stock takes · release 1 · June J9 · demo batch 3
- [x] F11.1 Freeze a stock take: every line, date, who, label; it can't be changed afterwards. (June J9) ✅ 28 Nov: › F11.1 (label needed; “Frozen 28 Nov 2026, 06:00 · by Anna Example” on a computer still at 27 Nov; 10 lines; no change buttons; a change and a delete sent behind the screen are ignored, and Activity says so) + unit tests (another computer's change message ignored too; never deleted)
- [x] F11.2 Then vs now for every line; lines removed since are shown as removed. (June J9) ✅ 28 Nov: › F11.2 (12 → 9 “-3”, 6 → 10 “+4”, “no change”; archived since and deleted since shown as removed, still named; lines added since counted, not mixed in) + unit test
- [x] F11.3 Export a stock take as a spreadsheet file, with local dates. (demo 3) ✅ 28 Nov: › F11.3 (computer on UTC, 27 Nov there: file named 2026-11-28, frozen on 2026-11-28 06:00, expiry as stored, then / now / change per line) + unit test
- [x] F11.4 Stock takes are kept on the server and survive every new version. (B3) ✅ 28 Nov: › F11.4 (on the stand-in server and on the other computer after syncing; still there after the program opens the same data again) + unit test. The real server waits for REACH SD2
**Status:** 🟢 built and tested (28 Nov 2026).

### F12 — Controlled-drug register · release 1 · new · demo batch 3
- [x] F12.1 Each controlled drug has a running balance. Every line has: when, in / out / moved / correction, amount, balance, who, which doctor and how they approved, witness, reason or case. (Q8) ✅ 28 Nov: › F12.1 (opening 5; a doctor takes out 2: When, Out, 2, 3, by, doctor and how, witness, reason; the Store line went with it; Activity in words) + unit test
- [x] F12.2 Only a doctor takes a controlled drug out or approves it being taken out. Manage level gives no right here. (Danny, batch 2 note) ✅ 28 Nov: › F12.2 (Cara, Manage: needs a doctor like any nurse, can't change the list; refused behind the screen too) + unit test
- [x] F12.3 A nurse takes one out with a doctor's approval, either in the room (the doctor types their own PIN on the nurse's screen) or by request to the doctor's own phone or Mac (Approve / Ask / Refuse, red badge until answered). Nothing comes off the balance until it's approved; a refused request stays visible, crossed out. (Q13 = A) ✅ 28 Nov: › F12.3 (wrong PIN refused, DEMO PIN 1234 works; a request: nothing off, “your request is waiting”, red 1 on Dr Ben's menu, Ask keeps it waiting, Approve books it; a refusal stays crossed out, never counts) + unit tests (approving later with too little left is refused)
- [x] F12.4 Emergency, no doctor reachable: reason and witness required; booked at once; red "waiting for doctor" on Home and in the register until a doctor approves or queries it. (Q14 = A) ✅ 28 Nov: › F12.4 (no reason refused; booked at once; red on Home and in the register; no Refuse for an emergency; approved afterwards: the red goes) + unit test (a query also ends the red, shown as “asked about”)
- [x] F12.5 Every line has a witness: a second person who was there. Never yourself, and never the approving doctor. (Q15 = A, Q8) ✅ 28 Nov: › F12.5 (no witness refused; you and the chosen doctor aren't offered; both refused behind the screen) + unit test (a doctor who witnessed can't approve)
- [x] F12.6 Only a doctor gives another person the right to approve, never themselves; the first doctor is set once at setup with Danny; Manage level can't change the list. (Q16 = B) ✅ 28 Nov: › F12.6 (Dr Ben gives Dina the right, himself not offered; shown in the list's changes; Cara can't, also behind the screen; with no doctor, Management sets the first one once) + unit test
- [x] F12.7 A doctor removes someone's right with ✕; it's logged and every doctor is told; the last doctor can't be removed. (Danny, batch 3 note) ✅ 28 Nov: › F12.7 (the last doctor can't be removed; ✕ removes Dina, logged “doctor's right: yes → no”, shown to doctors) + unit test
- [x] F12.8 Lines are never edited or deleted. A doctor adds a correction line that names the original, with a witness and a reason; the balance can't go below 0. (Q8, demo 3) ✅ 28 Nov: › F12.8 (no edit or delete buttons; a correction of −4 refused below 0; +1 added naming the original, which stays; a change message behind the screen is ignored and Activity says so) + unit test
- [x] F12.9 Receiving needs a witness, no doctor. (demo 3, approved without comment) ✅ 28 Nov: › F12.9 (Anna, a nurse, receives 3 with a witness, no doctor; joins lot M-3) + unit test
- [x] F12.10 Taking out more than the balance is refused. (demo 3) ✅ 28 Nov: › F12.10 (6 of 5 refused) + unit test
- [x] F12.11 Moving a controlled drug between the Store and a bag is a “Moved” register line: amount, from, to, who, witness (never yourself), no doctor; the balance doesn't change; the item page shows where it is. (Q25 = A) ✅ 28 Nov: › F12.11 (no witness refused; Moved 2, balance stays 5, Store → Bag 1, no doctor; the item page shows both places) + unit test
- [x] F12.12 Each person has a profession (Doctor, Nurse, Other), set by Management. Someone entered as a Doctor types their own medical code at sign-in; until then they don't count as a doctor. Codes are unique; every entry is logged. There has to be a level of trust: the program can't check a code with the Medical Board. (Danny with the medical staff, 28 Nov) ✅ 28 Nov: › F12.12 (Cara sets Dina to Doctor: “medical code not typed yet”; Dina's sign-in asks for it before the program opens; Dr Ben's code refused; hers saved and logged “medical code: — → …”; Work level refused behind the screen) + unit test
- [x] F12.13 Only a doctor with a medical code can be on the doctors' list; without it nobody approves. ✅ 28 Nov: › F12.13 (nurses and a doctor without code aren't offered; refused behind the screen) + unit test (back to Nurse: no longer approves)
- [x] F12.14 Management names the Head Doctor: exactly one (Danny, 28 Nov); a lone doctor is Head Doctor automatically; Management can do nothing else here. Without a Head Doctor nobody ticks, and Management sees a red note on Home. ✅ 28 Nov: › F12.14 (Dr Ben, the only doctor: Head Doctor automatically; a second doctor: red note on Home; Cara names Dina, then Ben: it moves to Ben, only one Head Doctor badge in the register; Cara's box on an item stays greyed; Work level refused behind the screen) + unit test (archived Head Doctor: the remaining lone doctor takes over)
- [x] F12.15 Only a Head Doctor ticks or unticks “Controlled drug”, after a confirm box. Ticking asks for a witness and opens the register at what the shelves hold, in the same save; unticking asks why; the register history stays, read-only. Everyone else sees the box greyed. ✅ 28 Nov: › F12.15 (Anna greyed; Dr Ben: confirm shows 28 on the shelves, no witness refused, then Opening 28; dispense now goes to the register; unticked with a reason: register read-only, no buttons; a Manage non-doctor refused behind the screen) + unit test (ticked again: a correction sets the register to the shelves)
**Status:** 🟢 built and tested (28 Nov 2026).

### F13 — Backup, export and import · release 1 · June J11 · demo batch 3
- [x] F13.1 The server keeps the data and makes a backup every night; the last 30 are kept. (Q5, demo 3) ✅ 28 Nov: › F13.1 (a backup when the program opens, once a day; 40 more days: 30 kept; the folder refuses any other name) + unit test. On this computer until the server keeps them (REACH SD2)
- [x] F13.2 Export a backup file to your own computer, in the REACH backup shape: app code MD, data version, when exported, the data. (June J11, REACH R10) ✅ 28 Nov: › F13.2 (keys app, kind, dataVersion, exportedAt, exportedBy, data; every message; no password or PIN check values) + unit test
- [x] F13.3 An import with no stock, or with no people, is refused with the reason; nothing changes. (B15) ✅ 28 Nov: › F13.3 (no stock, no people, a June backup: each refused with the reason, no Restore button, nothing changed) + unit test (damaged, newer version)
- [x] F13.4 A restore shows what changes (now vs after), needs a tick to confirm, and saves a backup of today first. (B15) ✅ 28 Nov: › F13.4 (now vs after per kind, changed rows in bold; Restore disabled until the tick; a copy of today saved first, with what was there; it can be restored from the list) + unit test
- [x] F13.5 After a restore every screen shows the restored data at once, with no reload. (B2) ✅ 28 Nov: › F13.5 (Overview, Store and bags and Activity show the restored data at once; no “undefined”) + unit tests (a failed restore changes nothing; the next start sees it)
- [x] F13.6 Importing the Excel lists shows problems first: impossible dates (e.g. 1900), the same item twice in one place, double spaces, missing units, lot fields that look like dates. Blocking rows must be fixed in the spreadsheet; the list can be copied for the medics. (B6) ✅ 28 Nov: check › F13.6 (1900 date, double spaces, no unit, lot like a date, the same item twice, two dates in one cell; a clean sheet lists nothing; nothing loaded; the list copied; not an Excel file refused) + unit tests; run on the real files (counts only): Store 21 rows must be fixed, bags 39. Loading (Q26 = A, A, A, Head Doctor part 6 = A) › F13.6 loading (a list with a must-fix row can't be loaded; the stock-take sheet goes to the Store, an unknown sheet to a new bag; newest month shown and loaded, e.g. 28 (SOH FEB); the existing Store line counted, not doubled; Morphine and a ticked Ketamine wait for the Head Doctor, not loaded; Cara sees them but can't decide; Dr Ben confirms each with a witness: register balance and shelves agree; logged) + unit tests (one save; Manage only; “not a controlled drug” loads as ordinary)
- [x] F13.7 The real stock and staff lists come only from Danny's files through import; never built in, never in Git. (B9) ✅ 28 Nov: › F13.7 (a new empty program has no stock and no people; Git holds no spreadsheets, backups or CSV; .gitignore covers them) + unit test (every built-in record is DEMO)
- [x] F13.8 Only Manage level imports or restores. (Q20, demo 3) ✅ 28 Nov: › F13.8 (Anna doesn't see Backup and import; export, check and restore refused behind the screen) + unit test
**Status:** 🟢 built and tested (28 Nov 2026).

### F14 — Staff · release 1 · June J2 · demo batch 4
- [x] F14.1 This app keeps its own people list in the REACH Core shape (hidden ID, name, office, stamps), so it can be merged later; Ops Management becomes the keeper of the one list. An email already in the list is refused. (Q6 = C, REACH Q37, Q18, alignment 27 Nov) ✅ 28 Nov: › F14.1 (Cara adds Eva Trial with department, office Medics and email “Eva@Example.org”: saved as eva@example.org, hidden ID, “Added 28 Nov 2026 by Cara Demo”; the same email again and archived Finn's refused; “eva-two” refused; Dina can't take Anna's email; a new one saved and logged) + unit tests (hidden ID and stamps; any office outside the six refused; an unknown department refused; no email twice is fine; Manage only; archived people can't be changed)
- [x] F14.2 The directory shows department, role and training status; "Show archived" shows archived people faded. (June J2) ✅ 28 Nov: › F14.2 (Anna sees 4 people with department, office, level; Finn hidden until “Show archived”, then faded with an Archived badge; Work level has no Add person). Training status: the column says “comes with F15” until training is built
- [x] F14.3 Counts never include archived people, even when they're shown. (B26) ✅ 28 Nov: › F14.3 (Staff 4, Archived 1, “Clinical 3 · Management 1”, no Training: only archived Finn is in it; the same with “Show archived” ticked) + unit test (archiving Dina: 3, Clinical 2)
- [x] F14.4 Archive (Manage level) keeps the history and can be undone; delete for good only a mistake within 24 hours, logged. (Q17, REACH Q38, B18) ✅ 28 Nov: › F14.4 (Dina from the DEMO data: no Delete; Cara archives her after a confirm box: gone from the list and the counts, still there under Show archived, restored; a person added by mistake deleted for good, gone everywhere, logged “(a mistake, within 24 hours)”; Work level refused behind the screen) + unit test (after 24 hours: refused, “archive it instead”; the email is free again after a mistake is deleted)
- [x] F14.5 A profile shows training, details and this week's duties. (demo 4) ✅ 28 Nov: › F14.5 (search “Dina” opens her profile: details, email, office; Training says it comes with F15; “This week on the roster” says it comes with the roster, F16, release 2; the menu goes back to the list)
**Status:** 🟢 built and tested (28 Nov 2026). Training comes from F15 (built the same day); duties show where the roster (F16, release 2) brings them.

### F15 — Training and certificates · release 1 · June J3 · demo batch 4
- [x] F15.1 Each course shows Valid, Expires in N days (30 or fewer), Expired, Required or In progress. (June J3) ✅ 28 Nov: › F15.1 (Anna's BLS Valid, ACLS Expired with “Completed 18 Nov 2024 · expires 18 Nov 2026 · valid 24 months”, Fire safety Required; Dina's BLS “Expires in 20 days”, Oxygen refresher In progress; the list: Expired certificate / Due soon / All valid; stats 1 expired, 1 due) + unit test (30 days is due, 31 is Valid; Expires today; a course that never expires: Done)
- [x] F15.2 An expired certificate can be renewed, and a valid one renewed early. (B20) ✅ 28 Nov: › F15.2 (Anna's expired ACLS: Renew, new expiry 28 Nov 2028 shown before saving, then Valid; her BLS renewed early from 20 Nov: 20 Nov 2027; expired count 0; logged “renewed … ” with old → new dates) + unit test
- [x] F15.3 Expiry is worked out month-safe: 31 Jan + 1 month = end of February. (B26) ✅ 28 Nov: › F15.3 (Dina's Oxygen refresher, 1 month, done 31 Jan 2026: expires 28 Feb 2026) + unit tests (leap year 29 Feb, 31 Mar → 30 Apr, over the year end)
- [x] F15.4 Archived people are offered no courses. (B26) ✅ 28 Nov: › F15.4 (archived Finn: “Archived: no new courses are offered.”, no Assign, no Renew; refused behind the screen) + unit test (a person archived after assigning: their courses can't be changed)
- [x] F15.5 A completion date can't be in the future; every change logged old → new. (demo 4) ✅ 28 Nov: › F15.5 (29 Nov refused on screen and on Save; 28 Nov saved; the log: “completed Fire safety for Anna Example”, status required → done, expires — → 28 Nov 2027) + unit test (the store refuses a future date; nothing changed)
- [x] F15.6 Manage level assigns and completes courses. (June J3, Q20) ✅ 28 Nov: › F15.6 (Cara assigns Fire safety to Dina: only the courses she hasn't got are offered; Required; logged “assigned Fire safety to Dina Test”; Anna sees no buttons; Work level refused behind the screen for assign and complete)
**Status:** 🟢 built and tested (28 Nov 2026).

### F16 — Duty roster (MD3) · later (planned for release 2) · June J14 placeholder · demo batch 4 (idea only)
- [ ] F16.1 Shows which nurse or doctor is on duty when. (Danny, Stage 3)
- [ ] F16.2 EDP reads it, so the dispatcher only assigns someone on duty at that time; EDP can't change it. (Danny, Stage 3)
- [ ] F16.3 Manage level changes it; every change is logged. (Q19 = A, Q20)
- [ ] F16.4 What one entry looks like, and the rules it must follow, come from Danny's roster rules in F16's own stages before release 2. (Q18 parked)
**Status:** ⚪ later. Danny, 27 Nov: “Roster I would tackle later.” Gets its own stages, starting from his roster rules.

### F17 — "Used on a case" from EDP · later · June J13 · no demo
- [ ] F17.1 Its own run through the stages when EDP (F79) and the server are ready. The needs are already written down in `PLAN.md` › EDP link: same item IDs, location and lot, a unique ID per message (counted once), corrections, an offline queue, controlled drugs with witness and register.
- [ ] F17.2 Never below zero without a word: overuse is flagged. (B11)
**Status:** ⚪ later

### F18 — Patient File and Patient Archive (MD2) · later · June J14 placeholder · no demo
- [ ] F18.1 Its own run through the stages: one file per patient (from EDP or added by hand), growing over the years, kept in the Patient Archive, with stricter access. (Danny, Stage 3)
**Status:** ⚪ later

### F19 — Calendar (MD4) · later · no demo
- [ ] F19.1 Its own run through the stages, as a part of the Medical Suite. (Q21 = A, REACH D4)
**Status:** ⚪ later

### F20 — Medical Library (MD5) · later · no demo
- [ ] F20.1 Its own run through the stages: documents and course material, with the medics' checklists. (Q21 = A, REACH D4, Q22, Q24)
**Status:** ⚪ later

### F21 — SOPs (MD6) · later · no demo
- [ ] F21.1 Its own run through the stages: the medical side's standard operating procedures. (Q21 = A, REACH D4, Q24)
**Status:** ⚪ later

### F22 — Item list · B74 (A5, Q41 = A) · added 28 Nov 2026 (it never had a block: the audit counted the placeholder as fine)
- [x] F22.1 One row per item (the catalogue): item number, name, category, unit, controlled mark, total on hand over the Store and every bag, in how many places, the next expiry, and the stock over all places (In stock / Short somewhere / Out of stock / No amount set / Below zero). ✅ 28 Nov: tests/app/requests.spec.mjs › B74 (every DEMO item's total checked against its lines) + unit tests (itemList.test.ts)
- [x] F22.2 Search by name or item number, a category filter, archived items only with “Show archived”, Clear filters. ✅ › B74 + unit tests
- [x] F22.3 A row opens the item page; Back returns to the Item list with the search kept; the menu marks Item list while its item is open. ✅ › B74
- [x] F22.4 Add item here (Work level and up; View level sees no button); Export CSV of exactly the rows shown. ✅ › B74, B74 View level + unit test (CSV, formulas never run)
- [x] F22.5 The Overview's “Item types” card opens it, with the same count. ✅ › B74, stage8 › B68 (changed)
**Status:** 🟢 built and tested (28 Nov 2026)

### STAGE 1 — MD9 Medical Dictionary, Plan Mode (12 Dec 2026)
**Goal:** capture Danny's brief verbatim; no solutions yet.
**Checklist:**
- [x] Brief written verbatim into PLAN.md → "MD9 — Original brief"
- [x] Spreadsheet structure read (3 sheets, own columns each), structure only, no cell data in Git
- [x] Danny confirms nothing is missing (12 Dec 2026)
**Status:** 🟢 SIGNED OFF (12 Dec 2026)
**Open questions:** none. Name decided: MedFieldNote.

### STAGE 2 — MD9 MedFieldNote, Q&A (12 Dec 2026)
**Goal:** zero open questions, each explained visually.
**Checklist:**
- [x] Questions page published 12 Dec 2026 (11 questions): https://claude.ai/artifact/Ts8PDi4WKSC8GnzACdeA7P (source docs/md9/questions.html; answers in its `answers` collection)
- [x] Danny answered all 11 (12 Dec 2026)
- [x] Answers logged in PLAN.md → MD9 Q&A
- [x] Connections listed; applicable security gates stated (PLAN.md)
**Status:** 🟢 SIGNED OFF (12 Dec 2026), no open questions; three small details go to the Stage 5 demos

### STAGE 3 — MD9 MedFieldNote, Research (12 Dec 2026)
**Goal:** know what exists and works before designing.
**Checklist:**
- [x] RESEARCH.md section for MD9 written 12 Dec 2026 (12 sources tagged, comparison, 11 take, 6 avoid, 6 open)
- [x] Research page published: https://claude.ai/artifact/VF9ehYwf9AvheM9jjfhxfV (source docs/md9/research.html; choices in its `research` collection)
- [x] Danny has seen it; choices D1–D6 = proposed, written in PLAN.md (12 Dec 2026); Danny says which ideas to take; written in PLAN.md → MD9 Research decisions
**Status:** 🟢 SIGNED OFF (12 Dec 2026)

### STAGE 4 — MD9 MedFieldNote, Explain it back (12 Dec 2026)
**Goal:** show the whole project back visually; Danny says "yes, that's it".
**Checklist:**
- [x] Explain-back page published 12 Dec 2026: https://claude.ai/artifact/68yqLi7w454EJHYF56LGhL (source docs/md9/explain.html; answer in its `explain` collection)
- [x] Danny confirms ("Yes, that's it", 12 Dec 2026, read back from the page)
**Status:** 🟢 SIGNED OFF (12 Dec 2026)

### STAGE 5 — MD9 MedFieldNote, Demo version (12 Dec 2026)
**Goal:** a demo and a how-to for every feature; Master Checklist approved.
**Checklist:**
- [x] Feature list F1–F13 written (PLAN.md → "MD9 — Feature list")
- [x] Demo page published: https://claude.ai/artifact/8FxLofLYgWjpD5ZRNJ6jrm (source docs/md9/features.html; decisions in its `demos` collection), 13 features + whole-app list
- [x] Master Checklist drafted below (81 feature criteria + 11 whole-app; 25 marked `new`; dark mode added 12 Dec 2026)
- [x] Danny approves all of F1–F13 and the whole-app list (12 Dec 2026, in chat: "Yes, approve all"; asked with the card colour change F5.7 and the 25 `new` rules named)
- [x] Criteria LOCKED from 12 Dec 2026: never deleted, reworded or loosened to fit the code; a wrong one goes back to Danny as a question; status changes only after a test run by a fresh checker (§0.12)
**Status:** 🟢 SIGNED OFF (12 Dec 2026)

### STAGE 6 — MD9 MedFieldNote, UI / Architecture / Structure (12 Dec 2026)
**Goal:** design values, architecture, connections and security placement approved before any code.
**Checklist:**
- [x] UI: colours, type scale, spacing, states, light and dark written (docs/md9/design/LAYOUT-RULES.md)
- [x] Architecture: folders, data model, signatures, dependencies (ARCHITECTURE.md → "MD9 MedFieldNote")
- [x] Connections written first (CONTRACTS.md, new file)
- [x] Security gates placed in the design (ARCHITECTURE.md table)
- [x] Alternatives named (DECISIONS.md M1–M10)
- [x] Stage 6 page published 12 Dec 2026: https://claude.ai/artifact/7WrzfGqkn5AJ4rQefmMhWD (source docs/md9/stage6.html; answers in its `stage6` collection)
- [x] Danny answered questions 1–7 (all proposed; email taken from his existing site), 12 Dec 2026
- [x] Danny approves the look and the structure and the policy-page change (12 Dec 2026, in chat: "Yes, approve both")
**Status:** 🟢 SIGNED OFF (12 Dec 2026)

### STAGE 7 — MD9 MedFieldNote, Execution (12 Dec 2026)
**Goal:** build exactly what Stages 5–6 defined, walking skeleton first.
**Checklist:**
- [x] (12 Dec 2026) `apps/fieldnote/Packages/FieldNoteCore`: CSV reader and writer, search; 14 tests pass (`swift test`), incl. 500 random round trips. Found and fixed 2 bugs on the way (`\r\n` counts as one Swift character; empty rows were dropped)
- [x] (12 Dec 2026) Walking skeleton runs: `apps/fieldnote/MedFieldNote.xcodeproj` (SwiftUI, SwiftData local store, FieldNoteCore linked), one screen, sample category and rows, CSV out and back, name-only search, light and dark photographed on iPhone 17 Pro; `./init.sh` = 14 package tests + build + launch + smoke check, prints SMOKE CHECK PASSED. iCloud sync is not switched on yet (F10). Danny has not yet seen it run.
- [ ] (old line, superseded) Walking skeleton: Xcode project in apps/fieldnote, FieldNoteCore package, one category and one row through every layer, CSV out and back, light and dark photograph, `init.sh` (Danny sees it run)
- [ ] F1 → F13 one at a time: build, self-check, fresh checker (§0.12), commit on Danny's ask, update this file, propose a new chat
- [ ] Danny's iPhone and iPad registered on the Apple team (before F10 sync tests)
- [ ] Privacy and support pages written (pushed only on Danny's yes)
**Status:** 🔴 OPEN (builder model per rule book: Sonnet 5.5, effort medium)


### MD9 MedFieldNote — Master Checklist (Stage 5, 12 Dec 2026; DRAFT until Danny approves; criteria are locked after approval, §Stage 5)
Proof tags: U unit test · S screen test · D real devices · W walkthrough as the doctor · X attack test. `new` = a rule Claude added that Danny did not state. Status: ⬜ not built · 🟡 built, not checked · ✅ passed by a fresh checker (§0.12).

#### F1 · Categories  — 🟡 built and checked; 7 of 8 lines ✅, F1.5 waits for a real device
The first screen lists her categories. She can add, rename, reorder and delete them. (from: her brief)

| ID | Criterion | Proof | Status |
|---|---|---|---|
| F1.1 | A first start with no data shows an empty message and one button, Add category. Nothing else. | S | ✅ 12 Dec 2026, fresh checker (hand-run in the app, iPhone 17 simulator); builder tests 16/16 |
| F1.2 | A category is added with a name. An empty name is refused with a message beside the field. | U | ✅ 12 Dec 2026, fresh checker (hand-run in the app, iPhone 17 simulator); builder tests 16/16 |
| F1.3 | Two categories cannot have the same name: refused with "That name is already used". `new` | U | ✅ 12 Dec 2026, fresh checker (hand-run in the app, iPhone 17 simulator); builder tests 16/16 |
| F1.4 | Rename keeps every column and row. | U | ✅ 12 Dec 2026, fresh checker (iPhone Air simulator, real keys and screen tests): renamed category kept its row, columns and text |
| F1.5 | Reordering is kept after closing and reopening the app. | D | 🟡 order kept on the simulator (checker and screen test); real device still needed |
| F1.6 | Each line shows its row count; the count is right after adds and deletes. | U | ✅ 12 Dec 2026, fresh checker (iPhone Air simulator, real keys and screen tests): 9 → 2 → "1 row"; 0 → 1 |
| F1.7 | Delete asks first, names the category and its row count, and its button says "Delete category" (red, not the main button). | S | ✅ 12 Dec 2026, fresh checker (hand-run in the app, iPhone 17 simulator); builder tests 16/16 |
| F1.7 note | **Danny changed the look of delete (12 Dec 2026, question 4 = B):** the button is Cherry Red like everything else, not a separate red; it stays different from the main button by the trash icon, the words and an outlined look. The rest of F1.7 stands. | S | ⬜ |
| F1.8 | With 0, 1 and 200 categories the list shows fully and scrolls; no name is cut without an ellipsis. | S | ✅ 12 Dec 2026, fresh checker (hand-run in the app, iPhone 17 simulator); builder tests 16/16 |

Test steps: (1) Fresh install: look at the empty screen. · (2) Add 3 categories, rename one, reorder, quit the app, reopen. · (3) Delete one: read the question, cancel, then confirm. · (4) Add 200 by script on a copy and scroll.

#### F2 · Columns  — 🟡 built and checked; 4 of 6 lines ✅, 2 wait for later features
Each category has its own columns. She can add, rename, reorder and delete them, and pick which column shows as the one-line preview under each name. (from: her brief, Q6)

| ID | Criterion | Proof | Status |
|---|---|---|---|
| F2.1 | A new category starts with one column, Name. The first column is always the name column: it can be renamed, but not deleted or moved. `new` | U | ✅ 12 Dec 2026, fresh checker (hand-run, iPhone 17 simulator), rounds 1 and 2 |
| F2.2 | Columns can be added, renamed and reordered (except the first). The order is the same on the card, in the edit form and in the export. | U | 🟡 add, rename, reorder, kept after restart, same order in the row form (checker); order on card and export only after F5/F9 |
| F2.3 | Deleting a column asks first, names it, and says how many rows have text in it. Button: "Delete column". | S | ✅ 12 Dec 2026, fresh checker (hand-run, iPhone 17 simulator), all 3 rounds |
| F2.4 | A deleted column and its text can be restored from Recently deleted (F7) within 30 days. | U | 🟡 column is kept when deleted (unit test); Recently deleted screen and 30 days only with F7 |
| F2.5 | One preview column can be picked per category, or None. With None, rows show names only. `new` | U | ✅ 12 Dec 2026, fresh checker (hand-run, iPhone 17 simulator), round 2; code unchanged since |
| F2.6 | A column name stays on one line; a long one is cut with an ellipsis and shown in full when edited. | S | ✅ 12 Dec 2026, fresh checker (real keys and paste, iPhone 17 simulator, default and largest text): 9 long names exact, Return/Done 13 of 13, paste 6 of 6 |

Test steps: (1) Add, rename, reorder 3 columns; check card and form follow the order. · (2) Try to delete or move the first column: it is not offered. · (3) Delete a column that has text; read the question; restore it from Recently deleted. · (4) Pick a preview column, then None; look at the list.

#### F3 · Rows  — 🟡 built and checked 12 Dec 2026; 5 of 7 lines ✅, 2 wait for later features (F7, F9)
Each row is one entry (a condition or a drug). She can add, edit and delete rows, with long text that keeps its line breaks. (from: her brief)

| ID | Criterion | Proof | Status |
|---|---|---|---|
| F3.1 | A row needs a name (first column). All other fields are optional. | U | ✅ 12 Dec 2026, fresh checker (iPhone Air simulator, real keys and screen tests): 4 kinds of empty name refused, nothing stored |
| F3.2 | Every field accepts long text with line breaks; what is typed is exactly what is shown and exported (tested with 10,000 characters and numbered lines). `new` | U | 🟡 stored text exact (checker: 9 names, 7 notes, 10,000 characters byte for byte); export screen only with F9. Hyphen on long words (MD9-B11) fixed after the check, seen gone by the builder only |
| F3.3 | Leaving the form with changes asks Save / Discard / Keep editing. Nothing is lost silently. `new` | S | ✅ 12 Dec 2026, fresh checker (iPhone Air simulator, real keys and screen tests): all three answers, and swiping the question away |
| F3.4 | Delete asks first, names the row, button "Delete row"; the row goes to Recently deleted (F7). | S | 🟡 asks, names the row, "Delete row", row kept with a delete date (checker: 8 of 8); Recently deleted screen only with F7 |
| F3.5 | Two rows may have the same name in a category; no warning. `new` | U | ✅ 12 Dec 2026, fresh checker (iPhone Air simulator, real keys and screen tests) |
| F3.6 | Saving sets the row's "last edited" date to today. | U | ✅ 12 Dec 2026, fresh checker (iPhone Air simulator, real keys and screen tests): date and time right in the store (shown on screen only with F5) |
| F3.7 | Text typed in a row and not yet saved is not lost when the app is closed: at the next start the row's form opens again with it. Nothing is saved until Save; Save, Discard and Delete row remove the draft; the draft stays on this device. (added by Danny, 12 Dec 2026) | S | ✅ 12 Dec 2026, fresh checker (real keys, 3rd round): draft equal to the screen in 11 of 11 typing bursts, 4 of 4 kills restored exact, 6 of 6 exits leave no draft |

Test steps: (1) Add a row with a 5-line numbered text; reopen: identical. · (2) Type, then go back without saving: read the question, test all three answers. · (3) Delete a row, find it in Recently deleted. · (4) Paste 10,000 characters into one field.

#### F4 · Category screen and search  — 🟡 built and checked 12 Dec 2026; 8 of 10 lines ✅, F4.8 and F4.10 wait for a real device
Opening a category shows a search bar above the list of names. The list has a one-line preview. Search looks at names by default; a switch widens it to all columns. (from: her brief, Q4, Q6, D4, HIG)

| ID | Criterion | Proof | Status |
|---|---|---|---|
| F4.1 | The search bar sits above the list with the placeholder "Search names". | S | ✅ 12 Dec 2026, fresh checker (iPhone Air simulator, real keys): light, dark, largest text |
| F4.1 note | **Danny changed the hint (12 Dec 2026, MD9-B23):** with All columns on, the empty bar says "Search all columns"; on Names it says "Search names". The rest of F4.1 stands. | S | ✅ 12 Dec 2026, builder only: screen test (switch and button) and seen on the simulator, normal and largest text |
| F4.2 | Typing narrows the list as it is typed. Capitals and accents are ignored. Names that start with the text come first, then names that contain it. `new` | U | ✅ 12 Dec 2026, fresh checker: fast bursts, accents, apostrophes; names starting with the text first |
| F4.3 | Each time a category is opened the switch starts on Names. | U | ✅ 12 Dec 2026, fresh checker: after All columns, another category and a restart start on Names |
| F4.4 | With All columns on, text in other columns also matches; such a result says which column ("matched in Observations"). | U | ✅ 12 Dec 2026, fresh checker: "matched in Observations", follows a renamed column |
| F4.5 | Tapping the empty search bar shows up to 5 recent searches for this category, with a Clear button. `new` | U | ✅ 12 Dec 2026, fresh checker: 5 newest first, no doubles, per category, kept after restart, Clear |
| F4.6 | No match shows "Nothing matches ..."; with Names on it offers the button "Search all columns". `new` | S | ✅ 12 Dec 2026, fresh checker: message and button; no button on All columns |
| F4.7 | The list is A to Z by name. The preview shows the picked column's text, one line, cut with an ellipsis. | S | ✅ 12 Dec 2026, fresh checker: A to Z, numbers as numbers, one preview line with ellipsis |
| F4.8 | Everything works in airplane mode. | D | 🟡 needs a real device (airplane mode). The code makes no network calls |
| F4.9 | At the largest text size (200 %) no text overlaps or is cut without an ellipsis. | S | ✅ 12 Dec 2026, fresh checker: largest simulator text size; two faults found, fixed and re-checked (MD9-B21, B22) |
| F4.10 | With 2,000 rows the list narrows within 200 ms of each key press on her phone. `new` | D | 🟡 needs her phone. On the Mac: search of 2,000 rows 0.2 ms (names), 1.5 to 2.3 ms (all columns); in the simulator about 30 to 70 ms extra per key |

Test steps: (1) Search 'mal' on Names, then All columns; check the extra result names its column. · (2) Tap the empty bar: recents appear; Clear. · (3) Search 'xyz': read the no-results text and use its button. · (4) Airplane mode; text size 200 %; a copy with 2,000 rows, time the keystrokes.

#### F5 · Card (one entry in full)  — 🟡 built and checked 12 Dec 2026; 6 of 7 lines ✅, F5.5 waits for a real device
Tapping a name opens the card: every column with its full text, and when it was last edited. (from: her brief, D5)

| ID | Criterion | Proof | Status |
|---|---|---|---|
| F5.1 | The card shows each column's name and its full text, in column order. Empty columns are hidden on the card (they still show when editing). `new` | S | ✅ 12 Dec 2026, fresh checker (iPhone Air simulator, real keys): column order, hidden empty columns (also spaces and line breaks only). The name column is the card's heading without its own label, as in the approved demo |
| F5.2 | "Last edited" shows the date as 3 Nov 2026 (one date style across the app). | S | ✅ 12 Dec 2026, fresh checker (iPhone Air simulator, real keys): date on 15+ cards; format by unit test. A change of day after a save not seen (clock cannot be moved) |
| F5.3 | Edit is at the top right; Delete is inside Edit, in red, and asks first. `new` | S | ✅ 12 Dec 2026, fresh checker (iPhone Air simulator, real keys), including delete with a search open and delete of the last row |
| F5.4 | Long text wraps fully and the card scrolls; line breaks are kept. | S | ✅ 12 Dec 2026, fresh checker (iPhone Air simulator, real keys): about 9,400 characters, a 300-letter word, empty lines, largest text, landscape |
| F5.5 | Text can be selected and copied. | D | 🟡 needs her phone. Simulator: selection across lines copied byte for byte (checker) |
| F5.6 | Back returns to the list with the same scroll position and the same search text. | W | ✅ 12 Dec 2026, fresh checker (iPhone Air simulator, real keys): scroll place, search text and switch kept, back button and swipe |
| F5.7 | On the card the column names (Primary use, Dosage, Route, Side effect ...) are in Cherry Red, a light highlight; the text under them stays in the normal text colour. In dark mode the lighter red is used. Both meet 4.5 to 1. Column names in the edit form stay grey. | S | ✅ 12 Dec 2026, fresh checker (iPhone Air simulator, real keys): light and dark about 6.9 to 1 from the colour values; edit form labels grey |

Test steps: (1) Open a long entry; scroll; copy a paragraph and paste it elsewhere. · (2) Search, open a card, go back: search and position unchanged. · (3) Edit then Delete from the card.

#### F6 · Search on the first screen  — ✅ built and checked 12 Dec 2026, all 5 lines
One search bar on the first screen looks through every category at once (names by default), and shows which category each result belongs to. (from: Q5, D4)

| ID | Criterion | Proof | Status |
|---|---|---|---|
| F6.1 | The first screen has a search bar; it searches names in all categories. | U | ✅ 12 Dec 2026, fresh checker (iPhone 17e simulator, real keys): names found in every category, capitals and accents ignored, pasted text works |
| F6.2 | It has the same Names | All columns switch as F4 and starts on Names. `new` | U | ✅ 12 Dec 2026, fresh checker: switch appears with the search bar, starts on Names again after closing (2 of 2), All columns shows "matched in". Screen test |
| F6.3 | Each result shows its category beside the name. Tapping opens the card; Back returns to the results. | W | ✅ 12 Dec 2026, fresh checker: category beside the name (under it when too long), right card every time, Back keeps results and scroll place; edit and delete from a result. Screen tests |
| F6.4 | No match shows the same message as F4.6. | S | ✅ 12 Dec 2026, fresh checker: same view as F4.6, also at the largest text size. Screen test |
| F6.5 | When the bar is empty the category list shows as usual. | S | ✅ 12 Dec 2026, fresh checker: categories and title back after clearing and closing (8+ times, also long lists). Screen test |

Test steps: (1) Search a name that exists in two categories: both listed with their category. · (2) Open one, go Back: results still there. · (3) Clear the bar: categories return.

#### F7 · Recently deleted  — ⬜
Anything deleted (category, column or row) waits 30 days in Recently deleted, where she can restore it. (from: Q8)

| ID | Criterion | Proof | Status |
|---|---|---|---|
| F7.1 | The list shows each deleted item with its kind, its name, when it was deleted and how many days are left. | S | ⬜ |
| F7.2 | Restore brings back exactly what was deleted: a column returns with its text in every row; a category returns with its rows. | U | ⬜ |
| F7.3 | Restoring a row whose category was also deleted asks to restore the category too. `new` | U | ⬜ |
| F7.4 | After 30 days an item is removed for good (tested by moving the clock). | U | ⬜ |
| F7.5 | Delete now asks first, names the item and says it cannot be undone. | S | ⬜ |
| F7.6 | With nothing deleted it shows an empty message. | S | ⬜ |

Test steps: (1) Delete a row, a column, a category; restore each; compare to the original. · (2) Move the clock 31 days: items gone. · (3) Delete now: read the question.

#### F8 · Import  — ⬜
She loads her own CSV files from Numbers or Excel. Each file becomes a category: the first row holds the column names, the first column the names. (from: Q2, D6, research)

| ID | Criterion | Proof | Status |
|---|---|---|---|
| F8.1 | Import accepts one or several .csv files at once from Files. | D | ⬜ |
| F8.2 | Each file becomes a category named after the file. First row = column names. First column = names. | U | ⬜ |
| F8.3 | A preview shows, per file, the category name, the number of columns and rows. Nothing is saved until she taps Import. `new` | S | ⬜ |
| F8.4 | Cells with line breaks, commas and quote marks stay in one cell, unchanged. | U | ⬜ |
| F8.5 | Files with or without a byte-order mark, with CR/LF or LF line ends, read correctly. A file that is not UTF-8 text is refused with a plain message. | U | ⬜ |
| F8.6 | An empty file, a non-text file or a file over 20 MB is refused with a plain message and nothing changes. `new` | X | ⬜ |
| F8.7 | Cell text that starts with = + - or @ is kept as plain text and never run. | X | ⬜ |
| F8.8 | A file whose name matches an existing category asks: Add as new, or Skip. `new` | S | ⬜ |
| F8.9 | A test file shaped like her three sheets imports with the exact row and column counts of the file (checked on a copy, never her real notes). | U | ⬜ |

Test steps: (1) Import 3 CSV files at once; compare counts to the files. · (2) Import a file with multi-line quoted cells; compare text byte for byte. · (3) Try an empty file, a photo renamed .csv, a 25 MB file, a file with =cmd| in a cell. · (4) Import a second file with an existing name.

#### F9 · Export  — ⬜
Export all notes to CSV files she can keep in Files, AirDrop or mail. They import back with Import. It is her second safety copy. (from: Q2, Q3)

| ID | Criterion | Proof | Status |
|---|---|---|---|
| F9.1 | Export creates one CSV file per category, shared together through the iPhone share sheet. `new` | D | ⬜ |
| F9.2 | Before exporting, the screen shows the number of categories and rows. | S | ⬜ |
| F9.3 | Round trip: export, delete everything on a copy, import the files: every name, column and text is identical (counts and text compared). | U | ⬜ |
| F9.4 | After a restore from export, "last edited" shows the import date (the dates are not in the files). The Import screen says so. `new` | S | ⬜ |
| F9.5 | Export works with 0 categories (a message, no empty file). | U | ⬜ |

Test steps: (1) Export, wipe a test copy, import, compare. · (2) Export with nothing in the app.

#### F10 · iCloud sync and backup  — ⬜
With iCloud on, her notes copy between her iPhone and iPad and are backed up in her private iCloud. The app works fully without it. (from: Q3, research)

| ID | Criterion | Proof | Status |
|---|---|---|---|
| F10.1 | With iCloud on, a change on the iPhone appears on the iPad (two real devices). | D | ⬜ |
| F10.2 | In airplane mode everything works; changes sync when the connection returns. | D | ⬜ |
| F10.3 | With iCloud off or signed out, everything works and Settings shows once: "Not backed up". `new` | S | ⬜ |
| F10.4 | A new phone signed in with the same Apple ID receives all categories, columns and rows. | D | ⬜ |
| F10.5 | The same row edited on both devices: the later edit wins; nothing crashes and no duplicate category, column or row appears. `new` | D | ⬜ |
| F10.6 | A second Apple ID on another device sees none of her notes. | X | ⬜ |
| F10.7 | A restore from the iCloud copy is tested and the counts compared (a backup is only real once restored). | D | ⬜ |

Test steps: (1) iPhone + iPad: edit on one, watch the other. · (2) Airplane mode edits on both, reconnect. · (3) Sign out of iCloud: use the app; sign in again. · (4) New phone or a reset test phone with the same Apple ID.

#### F11 · Notice, About and privacy  — ⬜
A short notice on first start ("Your own notes. Not medical advice"), and an About page that always shows it, with the privacy policy. (from: Q7, Apple 1.4.1, 5.1)

| ID | Criterion | Proof | Status |
|---|---|---|---|
| F11.1 | The notice shows once at first start with one button, I understand. It is not shown again. | S | ⬜ |
| F11.2 | About shows the same sentence, the app name and version. It shows no plan codes (no "MD9"). `new` | S | ⬜ |
| F11.3 | About links to a privacy policy page that says the app collects nothing, and shows a contact email (which email: your decision in Stage 6). `new` | W | ⬜ |
| F11.4 | The notice and About carry the wording that checks with official guidelines are the doctor's job. | S | ⬜ |

Test steps: (1) Fresh install: read the notice. · (2) Open About; open the policy link.

#### F12 · Settings screen  — ⬜
One place for iCloud status, Appearance (light or dark), Import, Export, Recently deleted and About. (from: holds F7–F11; Danny asked for dark mode, 12 Dec 2026)

| ID | Criterion | Proof | Status |
|---|---|---|---|
| F12.1 | Settings is reachable from the first screen in one tap and holds: iCloud, Appearance, Import, Export, Recently deleted, About. | S | ⬜ |
| F12.2 | Each entry says in plain words what it does. No builder words, no codes. | S | ⬜ |
| F12.3 | The Settings button is in the same place on the first screen at every size. | S | ⬜ |
| F12.4 | Appearance offers System, Light and Dark. System is the default and follows the device setting live; the choice is kept after a restart and, with iCloud on, is NOT copied to the other device (each device keeps its own). `new` | U | ⬜ |

Test steps: (1) Open each entry from Settings. · (2) Switch Appearance to Dark, Light, System; change the device setting while the app is open; restart.

#### F13 · iPad layout  — ⬜
On iPad the app uses the space: categories, the list and the card side by side in landscape; two columns in portrait. (from: her brief (iPhone / iPad))

| ID | Criterion | Proof | Status |
|---|---|---|---|
| F13.1 | In landscape the iPad shows categories, list and card side by side; in portrait, two columns. `new` | S | ⬜ |
| F13.2 | Rotating keeps the open category, search text and card. | W | ⬜ |
| F13.3 | Every feature F1 to F12 works on iPad. | W | ⬜ |
| F13.4 | On the smallest and the largest supported iPhone and on iPad (device list set in Stage 6) no screen has cut or overlapping text. | S | ⬜ |

Test steps: (1) Rotate the iPad with a card open. · (2) Run the F1–F12 walkthrough on iPad.

#### A · Whole app — ⬜

| ID | Criterion | Proof | Status |
|---|---|---|---|
| A.1 | The app works fully in airplane mode (no screen waits for the internet). | D | ⬜ |
| A.2 | Every tap target is at least 44 x 44 pt. | S | ⬜ |
| A.3 | Text follows the user's text size up to 200 %; nothing under 11 pt. | S | ⬜ |
| A.4 | Every control has a VoiceOver name; focus order follows the screen. | D | ⬜ |
| A.5 | Every list and panel has an empty, loading and error state. | S | ⬜ |
| A.6 | Icons are SVG or SF Symbols only; no emoji or symbol characters in any screen's text. | S | ⬜ |
| A.7 | Every delete asks first and says what happens; its button names the action; destructive buttons are red, never the main button. | S | ⬜ |
| A.8 | No real note of hers is in the app, in Git, or in any test file; tests use made-up data. | X | ⬜ |
| A.9 | Screens follow the design rule book (steady frame, say it once, no builder words, nothing jumps). | S | ⬜ |
| A.10 | Short labels never break onto two lines; long names wrap or end with an ellipsis inside their own box. | S | ⬜ |
| A.11 | Both light and dark appearance meet the contrast rule on their real backgrounds: text 4.5 to 1, large text and icons 3 to 1. Every screen is photographed and measured in both; nothing stays in light colours in dark mode. | S | ⬜ |

**F1 check record (12 Dec 2026).** Builder: 16 app tests + 19 package tests pass; 2 deliberate rule-breaks made the tests fail. Fresh checker (Opus, separate session, ~190 hand actions, ~110 screenshots in two rounds): first round found F1.7 failing at the largest text size and a false "30 days" promise; both fixed; second round PASS. Not observed by anyone: VoiceOver (no way to drive it on the simulator), real device. Open sev 1: the Add category button wraps to two lines at the largest text size; the delete button needs a scroll at half height with 3 rows at the largest text size.
