# HANDOVER — REACH Medical Suite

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
- **Installers:** `npm run dist:mac -w apps/desktop` → `apps/desktop/release/REACH Medical Suite-0.3.3-arm64.dmg` (Apple chip) and `…-0.3.3.dmg` (Intel), built 5 Dec 2026 08:48; `npm run dist:win -w apps/desktop` → `REACH Medical Suite Setup 0.1.0.exe`. Unsigned and with Electron's default icon (see Known limits).
- **Signing in:** any DEMO person with the password **demo**. Cara Demo and Dr Ben Sample are Manage level (Settings › People and access); Anna Example and Dina Test are Work level; Finn Former is archived. Dr Ben is the DEMO doctor and Head Doctor: PIN **1234** until he sets his own, medical code DEMO-MD-0001.
- **A new, empty computer:** the first Management person sets it up (name, office, own password); everyone else gets a one-time password from Settings › People and access.

- **The real-data trial (this Mac only):** `npm run trial` in this folder, or open ~/Applications › REACH Medical Suite – real trial (it runs the last build). Its own data folder: ~/Library/Application Support/REACH Medical Suite – real trial (delete that folder to throw the trial away). First start: set yourself up as Management; then Settings › Backup and import › Check a stock list (the two files in iCloud › REACH Inventory › Source data (real)) and Load people from the June app (iCloud › REACH Inventory › Archive – June 2026 prototype › 1 Final app › medical-suite.html). Give each person a one-time password; set Professions (only doctors and nurses change stock).

- **The trial on two Macs (A10, version 0.2.0):** install `apps/desktop/release/REACH Medical Suite-0.2.0-arm64.dmg` (Apple chip) or `-0.2.0.dmg` (Intel), “Open Anyway” once, then “Use real data…” on the sign-in screen. Settings › Sharing with other computers: pick the shared folder (one per Mac, the same folder). Guide: https://claude.ai/artifact/KmxewCatv5nryVCoFRzmdp. The DEMO side of the built app keeps its data in ~/Library/Application Support/@md/desktop (the same as `npm start`).

## How to test it
- **Unit tests:** `npx vitest run` → 968 tests in 119 files (rules, stores, the three permanent random testers hostile5-chaos, chaos2, chaos3), 3 Dec 2026.
- **Program tests, in the real program:** `npm run test:app` → 305 tests (3 Dec 2026) (every Master Checklist line, the Stage 7 and 8 bugs, Danny's requests A1–A10, the hostile pass B81–B115, and the installed Mac app when one is built). They run in test mode (MD_TEST=1: a stand-in server and a second "computer") with their own data folder (MD_USER_DATA), so they run even while the program is open. Never set test mode by hand.
- **Real Excel files:** Settings › Backup and import › Check a stock list. The check lists every problem; loading is refused while a row must be fixed.
- How the tests were proven able to fail (each rule broken on purpose): `CHECKLIST.md` › Stage 6–8 and `AUDIT.md`.

## Current state
**5 Dec 2026: version 0.3.3 built (B420–B423: search box ring, columns that moved or squeezed in a narrow window; Q84 = B). Last full run 5 Dec: 968 unit + 306 program tests pass; 23 on the installed 0.3.3. 3 Dec 2026: version 0.3.2 built (Q82, Q83: edit items, put items in categories, doctors rename controlled drugs). 1 Dec: 0.3.1 installed for the trial (0.3.0 first, then 0.3.1 with Q80).** Updating: quit, drag the new version into Applications (Replace), Open Anyway if asked; data stays; update both Macs the same day. Seven final normal-use rounds (Q76 = B) after nine hostile rounds; every normal-use bug found is fixed except the known limits below. Last full run: 962 unit + 303 program tests pass; the 23 tests against the installed program pass. Q77–Q79 answered (all A) and built. Final report: see CHANGELOG 2026-12-01.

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
