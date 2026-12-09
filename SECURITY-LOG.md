# SECURITY-LOG — REACH Medical Suite

Danny's security gates (`SECURITY.md`, 20 gates, OWASP Top 10:2025 based) applied to this app from 28 Nov 2026 (Danny: “implement them and run tests as well for bugs”). This file holds which gates apply, the break-and-fix rounds (what was tried, what got through, what was fixed) and the evidence.

## What this app is, for the gates
An installed desktop program (Electron) on each Mac. **No server yet** (REACH SD2): every Mac keeps its own copy, checks every rule itself (the “server” of gate 1 is each Mac's rule engine, which also checks every change that arrives through the shared folder), and two Macs share changes through a shared iCloud folder. Passwords and PINs never leave the Mac. Stock, controlled-drug register, staff and training; **no patient records yet** (Patient Archive is MD2).

## Gates: do they apply? (Danny approved this table, Q59 = A, 28 Nov 2026)

| # | Gate | Applies? | How it is handled here / why not |
|---|------|----------|----------------------------------|
| 1 | Access control | Yes | Rules checked in the store for every change, also changes arriving from the other Mac (real side: in time order, refusals listed); the screens only hide buttons. |
| 2 | Secrets | Yes | No keys or tokens exist; passwords only as salted PBKDF2 check values, never synced. Scan of repo and installed bundle each round. |
| 3 | Login | Yes | PBKDF2-SHA256 (built into the engine; argon2/bcrypt would need an extra package) at 600,000 rounds; lock-out after 5 wrong passwords (as PINs); sessions: question for Danny (sign out when idle). MFA: the doctor's PIN is the second proof for controlled drugs. |
| 4 | Input | Yes | Folder messages, backups, Excel files, June file: shape and size checks; React escapes all text; no SQL or shell. |
| 5 | Data protection | Partly | No network traffic yet (HTTPS with the server). At rest: relies on FileVault and iCloud Advanced Data Protection (question for Danny). |
| 6 | Safe settings | Yes | DEMO data only on the DEMO side; no test switches on real data; no Developer Tools, Electron fuses, content security policy, sandbox. |
| 7 | Borrowed parts | Yes | Versions pinned in package-lock; `npm audit` each round. |
| 8 | Failing safely | Yes | Refuse on error; friendly message on a crashed screen. |
| 9 | Logging and alerts | Yes | Activity log of every change; wrong PINs and wrong passwords raise an alert; secrets never logged. |
| 10 | Burglar test | Yes | The break-and-fix rounds below. Independent review recommended before the nurses use it (medical data). |
| 11 | Traffic limits | Partly | No public endpoints until the server; size limits on everything arriving (folder lines, changes, files). |
| 12 | Robot check | N/A (approved Q59) | No public sign-up: only Management creates people; nothing reachable from the internet. Revisit with the server. |
| 13 | Lost-key procedure | Yes | One-time passwords from Management; own password change needs the current one; PIN reset: question Q53. |
| 14 | Wristbands (sessions) | N/A (approved Q59) | No cookies or tokens; nothing sent over a network. Revisit with the server. |
| 15 | Spare copy (backups) | Yes | Nightly backups, restore tested; deleting is archive-first. Separate place: question for Danny. |
| 16 | Pocket-money limit | N/A (approved Q59) | No paid services, no cloud, SMS or AI calls. |
| 17 | AI features | N/A (approved Q59) | The program has no AI features. |
| 18 | Builders' own keys | Yes (Danny's) | MFA on GitHub and Apple accounts, protect the main branch, repo is public: Danny's checklist. |
| 19 | Privacy | Partly | Collects only what the stock needs (A8 plan); export/delete per person; access log of who viewed what comes with patient data (MD2). |
| 20 | Fire drill | Yes | Written incident plan in HANDOVER (stop sharing, reset passwords, restore). |

## Break-and-fix rounds

| Round | Date | Attacks tried | Bugs found | Fixed | Notes |
|---|---|---|---|---|---|
| Hostile pass 1 | 28 Nov 2026 | ~140 | 35 (B81–B115) | 35 | see BUGS.md |
| Hostile round 2 | 28 Nov 2026 | ~180 | 33 (B116–B148) | 31 + 2 information/defensive | Q51–Q55 built as proposed; after the fixes 345 unit + 152 program tests pass |
| Round 3 (gates) | 28 Nov 2026 | ~300 (access/login 115, input 75, program 70, two Macs 38) | 41 (B149–B189) | 39 + 1 known limit (B173, Q62 = B) | B189 needs Danny's Developer ID; afterwards 441 unit + 179 program tests pass |
| Round 4 | 29 Nov 2026 | ~240 (sync 49, people 52, program 74, two-Mac life 62) | 47 (B190–B236) | 43 fixed (B235 checked: not a bypass) | 4 wait for Danny (Q67–Q70) + Q71; afterwards 511 unit + 207 program tests pass |
| Round 5 | 29 Nov 2026 | 13,690 random multi-Mac runs (~1.35 M steps) + 461 screen views × 2 widths + 36 register attacks + 19 version attacks | 33 (B237–B269) + 4 found while fixing (B270–B273) | 32 fixed | B250/B251 held for Q72; Q73–Q75 for Danny; afterwards 569 unit + 224 program tests pass |
| Round 6 | 29 Nov 2026 | ~250 program kills + 63 write points, a full rule review (31 proofs), 20 time attacks, 16,000 fuzz seeds | 26 rows (B274–B299, some grouping several) | 25 fixed (B289, B298 partly: forged-line limits) | B299 held for Q72; Q76 open; afterwards 634 unit + 236 program tests pass |
| Round 7 | 29 Nov 2026 | 21 rule attacks, ~95 program starts + 92 write points, 18,000 fuzz seeds, 818 screen scans + ~75 hand attacks | 26 (B300–B325) + B326 (not a bug) | 26 fixed | about half in normal use, several caused by round 6's fixes; afterwards 693 unit + 248 program tests pass |
| Round 8 | 29 Nov 2026 | 26 regression runs (guide on 3 Macs), 30,000 fuzz seeds + 133 long runs, ~60 program starts + 17 installed-program kills + 220 file checks, the guide literally on 2 Macs (~75 checks) | 20 program (B327–B346) + guide mismatches (B347) | fixed (guide text being rewritten) | trend: 47, 37, 30, 26, 20; afterwards 780 unit + 261 program tests pass |
| Round 9 | 29 Nov 2026 | 25 regression attacks (+ two attackers stopped by Danny) | 6 (B348–B353): 3 forged-line (known limits, Q76 = B), 3 normal use | 3 fixed, 3 known limits | Danny stopped the round (machine load); Q76 = B from 30 Nov |
| Answers Q67–Q75 | 30 Nov 2026 | built with tests; guide rewritten and walked on 2 Macs | 4 (B354–B357) found while building | 4 fixed | Q72: shelves from the register (fuzzers' register = shelves check with no allowance) |
| Final normal-use round 1 | 30 Nov 2026 | guide walk on 2 Macs (31 steps, 21 checkpoints), screen crawl (177 screens), 6,000 seeds without forgeries, 161 crash write points | 7 (B358–B364) | 7 fixed | only normal use counts (Q76 = B) |
| Final normal-use round 2 | 30 Nov 2026 | 3-Mac guide walk with a test clock (34 steps, a week of work), day in the life (15 steps), crawl (503 screens / 993 clicks), 15,000 seeds (77,822 synced actions) | 6 (B365–B370) + 1 flaky test (B371) | 7 fixed | |
| Final normal-use round 3 | 30 Nov 2026 | guide re-check on 2 Macs, crawl, random seeds | 4 (B372–B375) | 4 fixed | |
| Final normal-use round 4 | 30 Nov 2026 | 2 Macs with clocks apart and corrected, every Home notice, crawl; 15,000 seeds | 9 (B376–B384) | 9 fixed | clock tolerance made one rule (B383) |
| Final normal-use round 5 | 30 Nov 2026 | a month in fast-forward on 2 Macs, keyboard-only, smallest window, crawl 222 screens / 450 clicks; 15,000 seeds incl. 14,481 crashes mid-write, 3 Macs | 8 (B385–B392) | 6 fixed, 2 known limits (B391, B392) | |
| Final normal-use round 6 | 1 Dec 2026 | 4 weeks of lot work, onboarding, settings changes; crawl 222/458; 15,000 seeds, 29,851 restore predictions checked | 10 (B393–B402) | 9 fixed, 1 question (B399) | |
| Final normal-use round 7 | 1 Dec 2026 | a typical week on 2 Macs, honest restore, crawl 224/460; 10,500 seeds + replays | 7 (B403–B409) | 4 fixed, 2 known limits, 1 question (B405) | last round; fixes re-checked by replaying 2,623 seeds (0 worse) |

## Gate 7 evidence (28 Nov 2026)
- `npm audit` before: 2 critical (vitest, tinypool), 1 high (vite), 8 moderate. Parts that ship inside the program (`npm audit --omit=dev`): 0.
- Fixed: vitest 3.2.4 → 4.1.12 (official package, vitest-dev/vitest), vite 5.4.21 → 6.4.6. Unit suite 345/345 and build after the change.
- Left: 6 moderate inside electron-builder (the installer maker); npm's only offered fix is a downgrade to 25.1.0 (older, worse). Proposed: accept until electron-builder releases a fix (Danny's approval, Q59 list).

## Danny's answers on the gates (28 Nov 2026, security gates page)
- **Q56 = A** (gate 3): the real side signs out after 15 minutes without use; typed counts wait for the same person. Being built.
- **Q57 = A** (gate 5): real data opens only on a Mac with FileVault on. Being built.
- **Q58 = A** (gates 18/19): make the GitHub project private and turn on GitHub two-factor: Danny's clicks.
- **Q59 = A**: gates 12, 14, 16, 17 N/A until the server; PBKDF2 at 600,000 rounds instead of argon2/bcrypt; the spare copy is the other Mac (a full copy) plus nightly backups and Time Machine; the 6 moderate electron-builder findings accepted until a fix exists.

## MD5 Medical Library, Stage 8 (9 Dec 2026)
Gates that apply to the Library: 1, 4, 5, 8, 9, 11, 19 (and 7 for pdf.js). Attacks: packages/*/test/md5-attack*.test.ts.

| Round | Attacks | Bugs | Fixed | Note |
|---|---|---|---|---|
| 1 (Opus 5.5) | 126 that held, 23 that broke; gates 1, 4, 8, 11, 19 | 15 (B449–B463) | 15 | B463 found by reading the code, proven in the two-computer program test |
| 2 (Opus 5.5) | new attacks on the fixes, walkthrough as nurse, manager/doctor, Management; 35 held | 7 (B464–B470) | 7 | B464 fixed after Danny's choice (wipe after 3 days) |
| 3 (Opus 5.5) | 3-day wipe, germ list, pasted names and links, pane states; 15 guards held | 5 (B471–B475) | 5 | |
| 4 (Opus 5.5) | links, hidden letters on real names, words reader, rights mid-dialog, check-by, stars, editions; 14 guards held | 2 (B476, B477) | 2 | |
| 5 (Opus 5.5) | the same class as B477 on every screen: Activity, Home, sharing panel, search, shelf, backup, profile, sign-out | **0** | – | clean round |

Seen, left as they are (round 1): any Work medic's computer may make the first PDF copy or search words for another's file (needed so a Mac can serve files added on Windows); recent searches are kept on this computer unencrypted (FileVault covers it); the file shelf trusts its own screens for who may delete.

For the Stage 9 audit (seen in round 5, needs a changed program, not the normal one): a Work-level medic could add the first PDF copy of another person's Word or Apple file, so it previews and prints as something else until noticed.
