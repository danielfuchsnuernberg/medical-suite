# PLAN — REACH Medical Suite (medical-suite; called REACH Inventory until Q21, 27 Nov 2026)

## Original brief (verbatim, 26 Nov 2026)

> This is my Inventory program: the stock app for REACH's medical side (medication and medical supplies). It is partly built, outside Claude Code until now. I'm bringing it in to turn it into a real app.
>
> Context:
> - REACH ("Reach the most remote through Aviation") is a future aviation organisation, built to a professional, commercial standard. Papua New Guinea first; other countries such as Peru may follow, so anything country-specific is a setting, not built into the code.
> - This app belongs to a family of REACH apps. Aviation side: EDP (the dispatch Command Center, in ~/Documents/GitHub/edp), NM Plotter and others. Medical side: this Inventory is the only one built so far.
> - EDP will later send "medication used on a case" to this app, which takes it off stock (EDP feature F79, open question Q41: where that data comes from). Don't build that connection now; just write down what it would need.
> - Look: medical apps get their own colours and their own look. Something common still pulls every REACH app together. That is decided later, together with EDP's F53. Don't restyle anything now.
>
> What I want in this chat, in this order:
> 1. Set up the project: create the standard project files from my rule book (PLAN, CHECKLIST with the Now line, ARCHITECTURE, DECISIONS, BUGS, AUDIT, CHANGELOG, HANDOVER) and a short CLAUDE.md with this app's facts. Make the folder a Git repo if it isn't one, with a .gitignore that keeps out real data, secrets and build output. Set the chat title as usual.
> 2. Stock-take only, no rebuilding: read every file and run the app if possible. Then write down what exists, what works, what's broken or half-done, what tech it uses, and where its data lives. Record what you measured.
> 3. Show me the stock-take visually: a map of the app's screens and data, with what works in green, half-done in amber and missing in red.
> 4. Ask me your questions (illustrated, as always), including: who uses it, on which devices, what "a real app" means for it (iPhone, iPad, desktop, web), and what it must share with EDP and the other apps.
>
> Rules for this chat:
> - Nothing gets rebuilt, restyled or deleted until I've seen the stock-take and said GO.
> - No real stock or patient data goes into Git.
> - Commit only when I ask, then push.
> - Write down every idea that belongs to EDP or another app instead of building it here.
>
> Search my computer for the latest Version of the Inventory Program. Set it up with folders or whatever you need to do.

## Which version was taken (26 Nov 2026)

The newest version is `medical-suite.html` from 26 Jun 2026, 17:05 (368,540 bytes, md5 `b065284d…`). The identical file exists in four places:
- iCloud › AI Projects › Medical Suite › Inventory › `medical-suite.html`
- Downloads › `medical-suite_14.html` and `medical-suite_15.html` (`_1` … `_13` are older steps of the same day)
- GitHub `danielfuchsnuernberg/medical-suite` › `index.html` (3 commits, all 26 Jun, web uploads), which serves the live page
- the Dock app "Medical Suite" in `~/Applications` is a Safari web app that opens that live page

Not the Inventory: `~/Documents/GitHub/the-suite` (that is "Pilot Tools", BK117) and iCloud › `7 Checklist Template - Medics` (a separate checklist builder, see "Belongs elsewhere").

The project now lives at `~/Documents/GitHub/medical-suite`, cloned from GitHub.

## Newest data — checked 26 Nov 2026 (Danny: "the most up-to-date version is the one we imported an Excel sheet into")
- **App:** there is only one final app version (26 Jun 17:05). It has both spreadsheets built in: the Store from `Stock Take 2026.xlsx`, the 8 bags from `Medevac Bag Check List.xlsx`. No later app file exists on this Mac (searched by content with Spotlight, plus iCloud, Downloads, Desktop and GitHub). A version that only exists in a claude.ai chat can't be seen from here.
- **But the bag numbers in the app are the March count.** MAMA's Bag: 112 of 127 lines equal March, 98 equal May. P2-ICU: 106 of 108 equal March, 60 equal May.
- **Newest real data:** `~/Downloads/Medevac Bag Check List.xlsx`, last saved in Excel on 26 Jun 2026 15:19 PNG (downloaded 13 Aug). It adds the **April and May** counts for all 8 bags (e.g. MAMA's Bag: 122 lines counted in Apr and May). The iCloud copy stops at Mar/Apr.
- **Store:** `Stock Take 2026.xlsx` exists in one version only.
- **For the new app:** stock is loaded from the newest spreadsheets (bags: the Downloads copy; Store: Stock Take 2026), not from the June app's built-in list. Which month counts as "now" is a question for the data import (Stage 2).

## Brief confirmed
28 Nov 2026, Danny: “Nothing missing” (Stage 1 sign-off, asked at the Stage 9 handover).

## Q&A

Asked on the illustrated questions page (26 Nov 2026). Answers read back from the page on 26 Nov 2026.

| # | Question | Proposed default | Answer |
|---|---|---|---|
| Q1 | The live app is public and contains the real stock list and 5 real staff names. What do we do? | Take the real data out of the app and load it from a backup file kept outside Git. Make the repo private, or purge its history (needs Danny's OK, since it means a force-push). | **Leave it (c).** Then on 26 Nov in chat: archive everything, so the June app file came off GitHub (the page no longer shows it). History stays untouched: no force-push. |
| Q2 | Who uses it? | Medics and nurses at the base (several people), plus Danny as admin | **b** — a few medics and nurses at the base, Danny as admin |
| Q3 | On which devices? | iPad at the base and iPhone in the field, Mac for admin | **All five:** iPhone, iPad, Mac, Windows PC, Android phone |
| Q4 | What does "a real app" mean here? | One installable web app (works on iPhone, iPad and Mac, offline), with no App Store at first | **Not sure** at first, with a note: "A real App for Mac and Windows, depending on the user's machine. Needs a server because a doctor uses it on her Mac and makes changes while the nurses use a Windows computer and also make changes." Re-asked 26 Nov (Q4 again); new note: "Does not have to be in the App Store. Just a real app, not a web page. We are turning every other app as well into the same system." **Danny 26 Nov in chat: "B, go straight to the real program."** → one shared code base (same as EDP), shipped as **real installed programs for Mac and Windows** (outside the App Store), with no installable-web-link step first. iPhone, iPad and Android (Q3) follow the same path as EDP (its P5). |
| Q5 | Does everyone see the same stock (shared data / sync)? | Yes: one shared stock, synced through a server, and still working offline | **b** — one shared stock, synced through a server |
| Q6 | Which parts of the Medical Suite belong to this app? | Inventory only. Personnel moves to a shared REACH people list; Patient Archive, Roster, Calendar and Library become later apps or EDP features. | **Not sure** at first (note: "Medical Suite" was meant as the parent app; now everything grows into one REACH system). 26 Nov in chat, after the explanation: users want **one app with everything in it**, and Danny likes **one list of people** shared with EDP. → Proposed **C: one medical app outside (menu: Inventory first, then Staff, Roster, Patients), shared REACH foundation inside (one people list, one sign-in, roster owned by EDP, server)**. *(Corrected in Stage 3, 26 Nov: the duty roster lives in this app; EDP reads who is on duty.)* **Danny 26 Nov: "Yes, take C".** Knock-on: app name may be "REACH Medical" with Inventory as its first section (Q10, with F53). |
| Q7 | What does it share with EDP and the other apps? | Sign-in and people, the item catalogue, bags (and which aircraft carries them), the "used on a case" message, the activity log | **Sign-in and people, item list, bags ↔ aircraft, "used on a case" message, activity log** (common look not picked here; it stays with F53) |
| Q8 | Controlled drugs (13 items): is stricter recording needed? | Yes: a register with witness, balance and reason for every movement | **a** — full register: reason, witness, running balance |
| Q9 | Must it work with no internet? | Yes, fully. Sync when back in coverage. | **a** — fully offline, sync later |
| Q10 | Name and branding: "MAMA MedEvac" or REACH? | Name decided with F53. Until then the name is a setting. | **b** — "REACH Inventory" |
| Q11 | Is the June app used for real counts? | No | Page: **a** (yes). Then in chat, later: "No one uses the app or webpage." **The chat answer counts: nobody uses it.** |
| Q12 | (Stage 4, 27 Nov) What goes into the first release? | **A:** release 1 = F1–F15 (everything the June app had, plus sign-in, offline and the register); release 2 = the roster F16, together with EDP reading it. B: roster in release 1 too. C: inventory first (F1–F13), people in release 2. | **A** (Stage 4 page, 27 Nov 2026): release 1 = F1–F15, release 2 = the roster F16 together with EDP reading it |
| Q13 | (Stage 4, 27 Nov, from Danny's batch 2 note) How does the doctor approve when a nurse takes out a controlled drug? | **A:** both: doctor signs with own PIN on the nurse's screen when in the room, or approves a request on their own phone/Mac when away. B: only in the room. C: only from the doctor's device. | **A** (27 Nov): both — doctor signs with own PIN in the room, or approves a request on own phone/Mac when away |
| Q14 | What if no doctor can be reached and it can't wait? | **A:** allowed as an emergency (reason + witness), booked at once, flagged red "waiting for doctor" until a doctor approves or queries it. B: never without a doctor. | **A** (27 Nov): emergency allowed with reason + witness, booked at once, flagged red until a doctor approves or queries it |
| Q15 | Is the doctor's approval also the witness? | **A:** keep both: doctor approves and a second person who was there witnesses (Q8). B: approval counts as the witness. | **A** (27 Nov): keep both — doctor approves, a second person who was there witnesses |
| Q16 | Who decides who may approve controlled drugs? | **B:** only a doctor can make someone else a doctor (never themselves); the first doctor is set once at setup; Admins can't change it. A: Admin ticks it, all doctors told. | **B** (27 Nov): only a doctor makes someone else a doctor, never themselves; first doctor set once at setup; Admins can't change it |
| Q17 | (Stage 4 batch 4) Who may archive and delete? | **B:** everyone archives stock; deleting stock for good needs a Manager or Admin; people: only Admins archive and delete. A: as June (stock: everyone; people: Admins). C: only Admins, everything. | **B** (27 Nov): everyone archives stock; deleting stock for good needs a Manager or Admin; people: only Admins |
| Q18 | What does one roster entry look like? | **A:** Day / Night / On call / Off, shift times set in Settings. B: on duty / off, whole days. C: start and end times per person. | **Parked** (27 Nov, "Not sure"): “I didn't start the Roster Feature / App yet, since that has to follow a set of other rules.” Decided when F16 gets its own run through the stages, with those rules, before release 2 |
| Q19 | Who may change the roster? | **A:** Managers and Admins. B: everyone, each change logged. C: only Admins. | **A** (27 Nov): Managers and Admins |
| Q20 | (Stage 5, REACH Core R3) How do Staff / Manager / Admin map onto REACH's View / Work / Manage? | **A:** Staff → Work; Manager and Admin → Manage; View for look-only access; levels set by Management (REACH Q11). B: keep Admin as a fourth level (needs a REACH rule change). C: Staff → View, Manager → Work, Admin → Manage. | **A** (27 Nov): Staff → Work, Manager and Admin → Manage; View for look-only; levels set by Management |
| Q21 | (Stage 5, REACH D4) Program name and parts | **A:** “REACH Medical Suite” (code MD), Inventory = MD1; Patient Archive, Roster, Calendar, Medical Library, SOPs as later parts (new F19–F21). B: keep “REACH Inventory”, add the parts. C: keep “REACH Inventory”, no Calendar/Library/SOPs. | **A** (27 Nov): “REACH Medical Suite” (MD), Inventory = MD1; MD2–MD6 later (F18, F16, F19–F21) |
| Q22 | (Stage 6, before F2) Until the server exists, how does a person get a password on a computer, and who makes the first account? | **A:** first start: the first Management person sets up the computer with their own account; after that a Manage-level person gives each person a one-time starting password, changed at first sign-in; forgotten → new one-time password. B: each person sets their own the first time they pick their name. C: no passwords until the server. | **A** (27 Nov, on the page): first Management person sets up the computer; one-time passwords from a Manage-level person, changed at first sign-in |
| Q26 | (found 28 Nov while building F13) How are the medics' Excel stock lists read? Three parts: (1) which month column is “now”; (2) what happens to each sheet (one place each); (3) controlled drugs in the lists. | 1 **A (proposed)**: per row, the last month with a number; B: one month for the file; C: the first count column. 2 **A (proposed)**: match each sheet to a bag by name, a new name becomes a new bag (shown in the preview); B: only matching sheets. 3 **A (proposed)**: tick them in the preview, they load with an opening register line a doctor confirms with a witness; B: leave them out. Page: https://claude.ai/artifact/7kAfkVHZnQhMK6PKY28iie (source `docs/stage6/import-question.html`, answers in its `q26` collection) | **A, A, A** (28 Nov, in chat: “go with your proposed answers”; the page saved only part 1, see B28). Part 3 now meets Danny's new idea below (only a doctor marks a controlled drug): how the import's tick fits is part of that change |
| Q27 | (Stage 7, B31) Two computers offline dispense the same stock; back online it is below zero. What then? | **A:** red flag on the line, Overview and Home until someone counts it; both dispenses stay. B: undo the later dispense. C: show 0, say nothing. | **A** (Danny, 28 Nov, on the Stage 7 page; GO for all 29 fixes the same time) |
| Q28 | (Stage 7, B33) A comma in an amount (“1,000”, “12,0”) | **A:** refuse commas and points, with the example 1000. B: comma = thousands. C: comma = decimal point (today, the bug). | **A** (Danny, 28 Nov, on the Stage 7 page; GO for all 29 fixes the same time) |
| Q29 | (Stage 7, B57) A bag line with required 0 | **A:** required 0 means nothing needed (0 on hand is OK). B: 0 isn't allowed; leave it empty. | **A** (Danny, 28 Nov, on the Stage 7 page; GO for all 29 fixes the same time) |
| Q30 | (Stage 7, found while fixing B29) Once there is a server: should a restore undo everyone's changes since the backup (roll back on every computer), or only bring back what was lost (today's fix: every computer gets the backup's messages and keeps its own)? | proposed later, with SD2 | **answered by Q32 = B (28 Nov):** a restore sets records back with new changes, so with a server every computer rolls back too |
| Q31 | (Stage 8, B63) Management can take a doctor off the doctors' list by changing the profession, even the last one. Who may? | **A:** a doctor removes them first (✕); Management names a first doctor only once ever. B: the Head Doctor confirms. C: leave it. | **A** (Danny, 28 Nov, on the Stage 8 page; GO for all 12 gap fixes) |
| Q32 | (Stage 8, B66) A restore removes the Activity entries made since the backup. What should it do? | A: replace, but log the restore. **B:** set records back with new changes, every entry stays (also answers Q30). | **B** (Danny, 28 Nov, on the Stage 8 page; GO for all 12 gap fixes) |
| Q33 | (A7, B76) The 77 must-fix rows: how to load them into the trial? | A: read what is safe, mark the rest “to check” · B: leave them out · C: wait for the medics | **A** (28 Nov 2026, https://claude.ai/artifact/VLufvxzcRopvZqorRhTPDb) |
| Q34 | (A7, B76) Where does the real stock live on this Mac? | A: a separate trial copy, own data folder outside Git, red “REAL DATA” stripe · B: into the normal copy | **A**, with Danny's note: “Do the same for personal. Real People. Real list. A as an Answer” → real people in the trial too (which list: Q42) |
| Q35 | (A3, B72) The look | A: own calm medical look now · B: same colours, fix the parts · C: wait for F53 | **A** |
| Q36 | (A3, B72) The medical colour | A: teal #0E7490 · B: slate blue · C: indigo (today) | **A** teal |
| Q37 | (A1, B70) Icons | A: one matching set (Lucide, ISC), one per entry · B: keep June icons, fix four | **A** |
| Q38 | (A2, B71) Sidebar | A: drag the edge 180–320 px + fold to a 56 px icon strip, remembered per computer · B: fold away completely · C: fold only | **A** |
| Q39 | (A4, B73) Back | A: back to where you came from, named, filters kept, ⌘[ / Alt+← · B: always to the parent list | **A** |
| Q40 | (A6, B75) Head Doctor shown where | A: profile and staff list · B: profile only | **A** |
| Q41 | (A5, B74) The Item list | A: one row per item with totals · B: names only · C: drop it | **A**. **GO for A1–A7 given on the page, 28 Nov 2026** (all answers A) |
| Q42 | (A7, B76) Real people in the trial: from which list? | A: the June app's list, fixed in the trial · B: a current list from Danny · C: Danny types them in | **A** (28 Nov, page) |
| Q43 | (A9, B78) Who may restock? | A: Doctor or Nurse at Work or Manage level · B: Doctor or Nurse, any level · C: plus a “may restock” tick | **A** (28 Nov, page; GO 28 Nov in chat: “Yes.”) |
| Q44 | (A9, B78) Only restock, or more? | A: restock only (and adding stock) · B: restock and take out · C: every stock change | **C**, every stock change (28 Nov, page; GO 28 Nov in chat: “Yes.”) |
| Q45 | (A9, B78) Loading the Excel list | A: stays with Management · B: Management who is also a doctor or nurse | **A** (28 Nov, page) |
| Q46 | (B82) How much should each Mac trust what arrives through the shared folder? | A: check every arriving change against the rules · B: only refuse broken or dangerous lines | **A** (28 Nov, page) |
| Q47 | (B85) How does a new Mac prove who you are? | A: one-time join code · B: notice only | **B**: notice only, no join code (28 Nov, page) |
| Q48 | (B89) Restoring a backup while two Macs share | A: no restore while sharing; DEMO refused on real; rights never restored · B: allowed with a warning | **A** (28 Nov, page) |
| Q49 | (B95) May Management that isn't a doctor or nurse book controlled drugs? | A: doctors and nurses only, in the register too · B: as now | **A** (28 Nov, page) |
| Q50 | (B98) A doctor without a medical code changing stock | A: code first · B: profession is enough | **A** (28 Nov, page) |
| Q51 | (B116) Offline work by someone who lost the right meanwhile | A: keep real events, mark for checking · B: refuse (whole saves) | **A** (built 28 Nov as proposed; Danny confirmed A and GO on the page, 29 Nov) |
| Q52 | (B134) A controlled drug's amount from Excel | A: a count · B: an addition | **A** (built 28 Nov as proposed; Danny confirmed A and GO on the page, 29 Nov) |
| Q53 | (B125) Management resetting a doctor's password | A: PIN for every controlled action, old PIN to change · B: as now | **A** (built 28 Nov as proposed; Danny confirmed A and GO on the page, 29 Nov) |
| Q54 | (B120) Folder changes aren't signed | A: accept for the trial, sign with the server · B: sign now | **A** (built 28 Nov as proposed; Danny confirmed A and GO on the page, 29 Nov) |
| Q55 | (B126) Deleting a person as a “mistake” | A: only someone who never did anything · B: as now with a confirm box | **A** (built 28 Nov as proposed; Danny confirmed A and GO on the page, 29 Nov) |
| Q56 | (Gate 3) Sign a Mac out when nobody uses it | A: 15 min · B: 60 min · C: never | **A** (28 Nov, page) |
| Q57 | (Gate 5) Real data on a Mac without FileVault | A: refuse until on · B: warn | **A** (28 Nov, page) |
| Q58 | (Gates 18/19) GitHub project public with June names in history | A: make private · B: keep public | **A** (28 Nov, page) |
| Q59 | (Gates 12–17) N/A until the server; PBKDF2; spare copy | A: approve · B: discuss | **A** (28 Nov, page) |
| Q60 | (B166) Sharing again after a restore | A: the other Mac asks · B: set both up again | **A** (28 Nov, page) |
| Q61 | (B171) Who sees emails, codes, PIN alerts | A: only who needs it · B: everyone | **A** (28 Nov, page) |
| Q62 | (B173) Management giving a doctor a new password | A: doctors reset doctors · B: as now | **B** (28 Nov, page) |
| Q63 | (B184) PIN length | A: 6 · B: 8 · C: 4 | **A** (28 Nov, page) |
| Q64 | (B179) Changing the Head Doctor | A: current Head hands over · B: as now | **A** (28 Nov, page) |
| Q65 | (B180) Who may witness | A: doctor/nurse at Work+ · B: any profession Work+ · C: as now | **A** (28 Nov, page) |
| Q66 | (B177) Time limit for kept work | A: 3 days · B: none | **A** (28 Nov, page) |
| Q67 | (B217) When the other Mac refuses a restore | A: visibly apart until settled · B: keep sharing, note only | **A** (29 Nov, page, GO); old launcher moved to the Trash 1 Dec after his yes |
| Q68 | (B218) Register lines and the 3-day limit | A: register lines always kept and marked · B: 3 days for everything | **A** (29 Nov, page, GO); old launcher moved to the Trash 1 Dec after his yes |
| Q69 | (B214) Sign-in notes about other people in Activity | A: only yourself (and Management) · B: everyone | **A** (29 Nov, page, GO); old launcher moved to the Trash 1 Dec after his yes |
| Q70 | (B227) Real data only in the installed program | A: only installed; launcher removed after Danny's yes · B: keep both | **A** (29 Nov, page, GO); old launcher moved to the Trash 1 Dec after his yes |
| Q71 | (B155 follow-up) Two Managers archive each other while apart | A: neither counts, Management decides · B: later-dated wins (built) · C: earlier-dated wins | **A** (29 Nov, page, GO); old launcher moved to the Trash 1 Dec after his yes |
| Q72 | (B250/B251) One record or two for a controlled drug | A: shelves worked out from the register · B: two records, more rules | **A** (29 Nov, page, GO); old launcher moved to the Trash 1 Dec after his yes |
| Q73 | (B253) Printing the register | A: print / PDF + spreadsheet · B: not now | **A** (29 Nov, page, GO); old launcher moved to the Trash 1 Dec after his yes |
| Q74 | (B254) The witness signs | A: witness types own password/PIN · B: as now | **A** (29 Nov, page, GO); old launcher moved to the Trash 1 Dec after his yes |
| Q75 | (B258) Who answers a request sent to a doctor | A: the doctor asked or the Head · B: any doctor | **A** (29 Nov, page, GO); old launcher moved to the Trash 1 Dec after his yes |
| Q76 | (B292 and the forged-line class) What the trial must withstand | A: sign changes now · B: keep folder trust, fake-line findings as known limits · C: as now | **B** (30 Nov: “not sure” on the page; after the explanation in chat Danny said yes to the plan: keep folder trust for the trial, count only normal-use bugs towards zero, fake-line findings as known limits, signing with the server) |
| Q77 | (B386) Two lots in one bag, each with a required amount: how much must the bag carry? | A: the larger (built) · B: added together · C: one amount per item per bag | **A** (1 Dec, page https://claude.ai/artifact/LRF5AUF8LWoKA7NViZGY3L): the larger amount; already built (B386), nothing to change |
| Q78 | (B399, B405) How a delivery of an item already on the shelf is entered | A: Restock asks for lot/expiry when new · B: separate Receive delivery · C: as now | **A** (1 Dec): Restock asks for lot and expiry when they're new; built 1 Dec |
| Q79 | (B391, B392) Controlled-drug work while a restore waits | A: warn in the take-over box · B: hold register work (emergency take-outs still allowed) · C: as now | **A** (1 Dec): the take-over box warns which work will be refused; built 1 Dec |
| Q80 | (B411) Who may make a drug controlled or not controlled, and with what check | page options A/B/C | **In Danny's words (1 Dec, chat):** "If a nurse wants to make a Drug controlled or non-controlled, it always needs permission from the Doctor. If a Doctor wants to make a drug controlled or uncontrolled, she does not need permission or a witness to do so." → a doctor marks/unmarks alone (no witness); a nurse asks, a doctor approves. Any doctor on the doctors' list, with her PIN as signature, no witness (Danny, 1 Dec). Nurses: a request a doctor approves with her PIN. Built 1 Dec (0.3.1). |
| Q81 | (B412) Witness without a password on this Mac | — | not needed for this box once Q80 drops the witness; the one-time password is the way for now |
| Q82 | (B415, B416) How to correct an item and put items in categories | A: Edit on each item + tick many in the Items list / B: Edit on each item only | **A** (Danny, on the page, 1 Dec 2026): https://claude.ai/artifact/LGCrs9iML1kiijymmy8JCh · built 3 Dec (0.3.2) |
| Q83 | (B417) Who changes a controlled drug's name, unit or category | A: any doctor with PIN / B: Head Doctor only / C: any doctor, a nurse asks | **A** (Danny, on the page, 1 Dec 2026) · built 3 Dec (0.3.2) |
| Q84 | (3 Dec, from Danny's Item list screenshot) May Management who isn't a doctor or nurse edit item details (name, category, unit) and set categories? | A: also Manage level, details only / B: doctors and nurses only | **B** (Danny, on the page, 4 Dec 2026): doctors and nurses only, as now; nothing changes: https://claude.ai/artifact/LThw5KnUqxGfQgcXXB1Lfr |
| Q85 | (7 Dec, B424/B425: 0.3.3 slow because the Intel build went into Applications) From 0.3.4 on: one installer for every Mac, or two clearly named ones? Either way the program warns in red when it runs translated, and a test checks the copy in Applications | A: one Universal installer (about 240 MB) / B: two installers, chip in the file name and the window | **A** (Danny, in chat, 7 Dec 2026: “A: one installer, GO”): one Universal installer, plus the red warning and the Applications test · https://claude.ai/artifact/3J5dF7Yp4vy9N24AsBL2Wp |
| Q86 | (7 Dec, B428: Danny wants a small ✕ on the yellow notice strips on Home) Which notices on Home get a ✕? | A: information notices only (new computer, wrong passwords/PINs typed, Head Doctor named); jobs and red warnings keep showing until done / B: every yellow notice / ?: not sure | **A** (Danny, on the page, 7 Dec 2026): information notices only · https://claude.ai/artifact/UqtyN3LL5pHJKuy3UFYSM8 |
| Q87 | (7 Dec, B428) When someone presses ✕, where does that notice stay closed? | A: on this Mac only, for that person / B: on every Mac, through the shared folder / ?: not sure | **A** (Danny, on the page, 7 Dec 2026): on this Mac only, for that person · https://claude.ai/artifact/UqtyN3LL5pHJKuy3UFYSM8 |
| Q88 | (7 Dec, screen check, layout rule L3) In a narrow window (half the screen), what gives way in a table that no longer fits? | A: less important columns give way (Category, then Place, then Required; Item, On hand, Stock, Expiry stay) / B: the table scrolls sideways / ?: not sure | **A** (Danny, on the page, 7 Dec 2026): Category, then Place (shown under the name), then Required give way · GO for part 1 (labels) on the page; GO to see part 2 (sizes, spacing, buttons) first, 7 Dec 2026 · https://claude.ai/artifact/D5HKX2vMNdspkoMurrkHp8 |
| Q89 | (7 Dec, design rules part 2) Build part 2 (6 text sizes, 4-px spacing grid, buttons 32/26 px, targets ≥ 24 px) into the program as in the After photos of all 40 screens? | GO: build part 2 / Not yet | **GO** (Danny, on the page, 7 Dec 2026) · https://claude.ai/artifact/D5HKX2vMNdspkoMurrkHp8 (answer saved as "GO-sizes-build") |
| Q90 | (7 Dec, Danny's thought: no "Fold the menu" button) Fold the menu by dragging its edge? (changes Q38 = A) | A: past 120 px it folds into the icon strip, drag right to open, ⌘\ stays, the button goes / B: drag to fold and keep the button / C: as now / ?: not sure | **A** (Danny, on the page, 7 Dec 2026) · https://claude.ai/artifact/26fPuMHTQyNxbHcT5TySF2 (source docs/requests/questions-q90-q91.html, answers in its `answers` collection, doc Q90) |
| Q91 | (7 Dec, Danny: "Where they are from" — I don't understand why it matters) Remove the row "Comes from" from a profile's Details? It names the list the record is kept in, a note for builders | A: remove it (the note stays in the plan) / B: keep it / ?: not sure | **A** (Danny, on the page, 7 Dec 2026): removed · same page, doc Q91 |
| Q92 | (7 Dec, Danny: Sign out moves down on an item page) What does the top bar show on an item page? | A: the screen ("Inventory › Item list", title "Item"); the item's name once, as the page heading; Sign out never moves / B: the name in the top bar cut with "…" / C: as now / ?: not sure | **A** (Danny, 7 Dec 2026) · https://claude.ai/artifact/EpoFvnS9JGRXdL42jF6H3c (source docs/requests/calm-review.html, photo docs/requests/calm-img/, answers in its `answers` collection) · built B436 |
| Q93 | (7 Dec, Danny: the stock-rights banner repeats what the controlled-drug pill says) Where does "only doctors and nurses change stock" appear? | A: once, on Home, as a note with ✕ (Q86/Q87 rules); no banner on stock screens; the pill stays / B: nowhere / C: as now / ?: not sure | **A** (Danny, 7 Dec 2026) · built B437 |
| Q94 | (7 Dec) Builder notes on screen (F17, F16 release 2, REACH shape, EDP F53, "Comes with F…") and the empty "Used on EDP cases" box | A: remove them; Roster and Patient Archive stay in the menu with "Later" / B: also hide those two until built / C: as now / ?: not sure | **A** (Danny, 7 Dec 2026) · built B438 |
| Q95 | (7 Dec) The "INVENTORY" tag on every line of an item's Stock movements | A: no tag on the item page; Activity keeps it / B: keep it / ?: not sure | **B** (Danny, 7 Dec 2026): the tag stays · B440 closed with no change |
| Q96 | (7 Dec, Danny: "How do we solve these kinds of issues?") GO to fix flaws 1–5 as answered and to work this way: rules D12 steady frame, D13 say it once, D14 no builder words; the screen check measures them; a walkthrough as manager, nurse and doctor before every version | GO / Not yet | **GO** (Danny, 7 Dec 2026) · rules D12–D14 in ~/.claude/DESIGN-RULES.md, R12–R14 in docs/design/LAYOUT-RULES.md, measured by tests/app/layout-rules.spec.mjs |
| Q97 | (8 Dec, B441, walkthrough as Cara) On a list screen (Item list, Count a bag), which search box does the work? Page: https://claude.ai/artifact/PmdFNFJKnmukmzwJNErmvs | A: one box, the top box filters this list there and finds staff and stock elsewhere; the list's own box goes (proposed) / B: keep both, labelled "Go to a person or item…" and "Filter this list" / C: list box only, top box hidden on list screens (breaks D12.1) / ?: not sure | **A** (Danny, 8 Dec 2026) |
| Q98 | (8 Dec, B441) The top box keeps its words when you change screen. What should happen? Page: https://claude.ai/artifact/PmdFNFJKnmukmzwJNErmvs | A: it clears when you choose another screen; Back brings the words and the filtered list back (proposed) / B: it keeps them until deleted (as today) / ?: not sure | **A** (Danny, 8 Dec 2026) |
| Q99 | (8 Dec, B444) Who may give a doctor the right to approve controlled drugs, and take it away? Page: https://claude.ai/artifact/NZYnAG8i4eSJhivQsQYqXj | A: only the Head Doctor (proposed) · B: any doctor on the list (as Q16) | **B, with a limit** (Danny, on the page, 8 Dec 2026): “any doctor can Give the right to, but can Not remove the head doctor.” |
| Q100 | (8 Dec, B444) Where does “Give the right to…” sit? | A: its own box under the list (proposed) · B: on the doctor's own line | **B** (Danny, on the page, 8 Dec 2026): “It makes more sense to add that box next to any doctors name because thats their Job, to add a doctors. The below idea is very confusing, cause it looks like Dr G. is giving the right now.” Built as: “Add a doctor…” on the signed-in doctor's own line |
| Q101 | (8 Dec, B445) A doctor without a PIN starts a controlled-drug action | A: she sets it in the same box; “Set my PIN” on her own line; Home reminds (proposed) · B: only move the button | **A** (Danny, on the page, 8 Dec 2026). His note: “that "Choose your PIN" window only comes up first time, cause she doesnt have a PIN yet, correct?” Yes: only while she has no PIN on that computer (first time, or after a reset) |
| Q25 | (found 28 Nov while building F9; to ask as an illustrated page before F12) Moving a controlled drug between the Store and a bag doesn't change its balance. Does it need its own register line (with a witness)? Until answered, a controlled drug can't be moved, edited in amount, restocked or dispensed outside the register. | A (proposed): a “Moved” register line with a witness, no doctor; balance unchanged. B: a “Moved” line without a witness. C: an Out (with a doctor) and an In (with a witness). D: not in the register, only in Activity. Page: https://claude.ai/artifact/STUm8975FUBe7zamEputZ5 (source `docs/stage6/cd-move-question.html`, answer in its `q25` collection). Found while showing it: the approved register demo gave each drug only one place | **A** (28 Nov, typed in chat; the page didn't save): moving a controlled drug between places is a “Moved” register line with a witness, no doctor; the balance doesn't change; F12.1 gains the line type “moved”, and a new line F12.11 |
| Q24 | (found 28 Nov while building F8) When all of a line is moved away, does the emptied line stay (at 0) or get archived? The checklist says nothing; demo batch 2 archived it. Archiving a bag line makes the bag forget what it must carry, so it can show “Ready” with nothing in it (B25 kind). | A: always keep it at 0 (as built for now). B: always archive it (as the demo). **C (proposed):** keep it at 0 if it has a required amount or reorder level; otherwise archive it. Page: https://claude.ai/artifact/1QgMRcRqYBihnspJahsjqF (source `docs/stage6/move-question.html`, answer in its `q24` collection) | **C** (28 Nov, on the page): an emptied line stays at 0 if it has a required amount or reorder level; otherwise it is archived, in the same save; the message says which |
| Q23 | (found 28 Nov while building F2; for F5, not blocking) F2.3 says a Work-level person “can't open Settings”; F5.7 says “only Manage changes settings; everyone else can look”. Which one? | A: locked below Manage (as F2.3, as built). B: everyone looks at all of Settings, read-only. **C (proposed):** everyone looks at the base's settings and lists; People and access stays Manage-only. Changing stays Manage-only in all three. | **C** (28 Nov, on the page): nurses look at the base's settings and lists; People and access stays Manage-only; F2.3 and F5.7 reworded |

## Stage 3 answers (Danny, on the Stage 3 page, 26 Nov 2026)
Page: https://claude.ai/artifact/LcTfsHesU2Jap8q6ajrB6E (collection `stage3`). Read 26 Nov 2026: 11 parts. **Right** on 10; "No internet" had a note but no tick. **Overall: Right, "sounds good."**

| Part | Verdict | Danny's note (verbatim) | What it changes |
|---|---|---|---|
| Big picture | Right | — | — |
| Inside the app | Right | "If you mean a Patient File, which gets stored in Patient archive, than yes. Looks good. Every Patient, from EDP or Manually added, gets his/her own file which can be updated and will be expanded over years. That file gets stored in a Patient archive. Both are not build yet. comes later." | Patients = one **Patient File** per patient (from EDP or added by hand), updated and growing over years, kept in the **Patient Archive**. Both later. |
| From the June app | Right | "The Roster shows which Nurse or doctor works when. This gets important for the EDP because the dispatcher can only assign a nurse or a doctor, who is on duty during that time." | The roster is a real duty roster (who works when), and EDP needs it for dispatch. |
| One list of people | Right | "EDP does not have its own roster. No roster funktion within EDP. Roster only exists in the Medical Suite." | **Correction:** the page said EDP owns the roster. Wrong. The duty roster lives in this app; EDP reads it. (Checked in EDP's code: its Settings has "Pilot roster" / "Medic roster", which are name lists, not duty plans.) |
| No internet | (no tick) | "App also needs to Open without Internet." | Added: the program must **start** with no internet, not only keep working once open. |
| Used on a case | Right | "sounds right to me." | — |
| Controlled drugs | Right | "good." | — |
| June mistakes → rules | Right | "good." | — |
| Country settings | Right | "good." | — |
| Not in this app | Right | — | — |
| Overall | Right | "sounds good." | Stage 3 signed off, with the three changes above applied to the page. |

## Feature list

### What the June app has (from the stock-take, 26 Nov 2026)
Called F1–F14 in the stock-take, the Stage 3 page and the 26 Nov `CHANGELOG.md` entry. **Renamed J1–J14 on 27 Nov 2026** so they can't be confused with the new app's F-numbers below.

| ID | Feature | State |
|---|---|---|
| J1 | Shell: side menu, Home cards, global search, "Acting as" switcher | works on desktop; broken on phone (B5) |
| J2 | Personnel: directory, filters, profile, add/edit, archive, delete | works |
| J3 | Training and courses: assign, mark complete, expiry badges | works |
| J4 | Inventory overview: totals, attention strip, bag readiness, soonest to expire | runs, but readiness is wrong (B1) |
| J5 | Inventory by location: filters, sort, CSV export | works |
| J6 | Item page: stock per location, add/edit/archive/delete item and lines | works |
| J7 | Restock / Dispense (+ / −) | works |
| J8 | Count stock (edit all quantities, then save) | works |
| J9 | Stock takes (frozen dated snapshots, then vs now) | works; a version upload wipes them (B3) |
| J10 | Settings: departments, courses, inventory categories, bags | works; inputs unstyled (B8) |
| J11 | Backup export / import (JSON) | export works; import breaks Inventory until reload (B2) |
| J12 | Activity log | works |
| J13 | Dispatch hook `applyDispense()` | code only: no caller, no UI, no safeguards |
| J14 | Patient Archive, Roster, Calendar, Library, Dispatch | placeholders only |

### Target feature list — APPROVED by Danny, 27 Nov 2026 (Stage 4 part 1)
Page: https://claude.ai/artifact/AKdfUCwrTn4bZ56tqzQA5F (source `docs/stage4/reach-inventory-features.html`; answers in its `stage4` collection). The screens are the June screens. "Rules" are the June bugs the feature must not repeat; each of B1–B26 sits with exactly one feature (checked on the page: 26 of 26). Release column = Q12 answer A. Danny on the page, 27 Nov 01:00–01:08: the features in the window, the full list, "Nothing lost" and the demo order all **Right**, no notes; Q12 = **A**; overall **"Yes, that's it"**.

| ID | Feature | From June | Rules | Demo batch | Release |
|---|---|---|---|---|---|
| **Foundation** | | | | | |
| F1 | Program window, menu and search (also on phone/tablet screens) | J1 | B4, B5, B7 | 1 | 1 |
| F2 | Sign-in and roles (replaces "Acting as"; shared REACH people list) | J1 | B12, B14, B23 | 1 | 1 |
| F3 | Works without internet: opens offline, saves locally, syncs, shows conflicts and failed saves | new (Q9, Stage 3) | B3, B22 | 1 | 1 |
| F4 | Activity log: REACH-wide, old → new, deletes logged | J12 | B18, B19 | 4 | 1 |
| F5 | Settings and country settings (base name, time zone, date style, controlled-drug list) | J10 | B8, B13, B21 | 4 | 1 |
| **Inventory** | | | | | |
| F6 | Inventory overview (readiness right, "not set up", Store reorder levels) | J4 | B1, B10, B25 | 2 | 1 |
| F7 | Store and bags (by location): filters, sort, CSV export | J5 | — | 2 | 1 |
| F8 | Item page; stock lines can move between bags | J6 | B24 | 2 | 1 |
| F9 | Restock and dispense; wrong amounts refused | J7 | B17 | 2 | 1 |
| F10 | Count stock; typed numbers kept, empty = not counted | J8 | B16 | 3 | 1 |
| F11 | Stock takes, kept on the server | J9 | — | 3 | 1 |
| F12 | Controlled-drug register: reason, witness, running balance; correct, never edit | new (Q8) | — | 3 | 1 |
| F13 | Backup, export and import (preview + ask; real stock only by import after the medics' clean-up) | J11 | B2, B6, B9, B15 | 3 | 1 |
| **People** | | | | | |
| F14 | Staff (from the shared REACH people list) | J2 | — | 4 | 1 |
| F15 | Training and certificates (expired ones renewable) | J3 | B20, B26 | 4 | 1 |
| F16 | Duty roster, MD3 (who is on duty when; EDP reads it) | J14 placeholder | — | 4 | later (planned release 2; own stages first) |
| **Later (own stages, no demo now)** | | | | | |
| F17 | "Used on a case" from EDP (EDP F79): counts once, flags overuse | J13 | B11 | — | later |
| F18 | Patient File and Patient Archive, MD2 | J14 placeholder | — | — | later |
| F19 | Calendar, MD4 | J14 placeholder | — | — | later |
| F20 | Medical Library, MD5 (with the medics' checklists) | J14 placeholder | — | — | later |
| F21 | SOPs, MD6 | — | — | — | later |

**Stage 4 signed off by Danny, 27 Nov 2026:** feature list, all four demo batches and the Master Checklist (`CHECKLIST.md`) approved.
**Demo batch 1 (F1–F3): approved by Danny, 27 Nov 2026** (all Right, no notes).
**Demo batch 2 (F6–F9): approved by Danny, 27 Nov 2026** (F9 and overall Right; he set off all 16 checks; overall note on controlled drugs → Additional thoughts, Q13–Q16).
**Demo batch 3 (F10–F13): approved by Danny, 27 Nov 2026** (all four and overall Right; he set off all 23 checks). F12 note: “how do you remove a person from ‘Who may approve controlled drugs’? under doctor maybe a simple ‘X’ out” → added (version 2 of the page): a doctor removes the right with ✕, logged and all doctors told; the last doctor can't be removed. Not commented on, so standing as shown: the later of two disagreeing counts is used (both kept, flagged); receiving a controlled drug needs a witness, no doctor.
**Demo batch 4 (F14, F15, F16, F5, F4): approved by Danny, 27 Nov 2026** (F14, F16, F4 and overall Right; F15 and F5 not ticked separately; 14 of 15 checks seen by him, not the EDP time view). F16 is approved as the idea (who is on duty when, EDP reads it); its details wait for Danny's roster rules (Q18 parked).

Not in this app: Dispatch (→ EDP). Calendar, Medical Library and SOPs became later parts of this program (Q21 = A, REACH D4, 27 Nov). See "Belongs elsewhere".

## EDP link — what it would need (EDP F79 / Q41, not built)

When EDP records "medication used on case X", this app has to take it off stock. For that to work safely:

1. **Same item list on both sides.** Both apps must use the same item ID (today `IT-1001` …). The catalogue should be owned in one place, by this app.
2. **Where it came from.** Which bag or location (`BG-1` … or Store), and ideally which line or lot, so the right bag drops and controlled drugs stay traceable.
3. **The message.** Case ID (EDP), item ID, quantity and unit, lot number, who gave it, when, and on which aircraft or bag.
4. **No double counting.** Each message carries its own unique ID, so a message that arrives twice only subtracts once.
5. **Corrections.** A way to undo or adjust ("wrong drug recorded"), shown in both apps.
6. **Offline.** Both apps may be offline in PNG. Messages queue up and are sent when coverage returns.
7. **Transport.** A shared server or database both apps talk to. Today neither app has one; this ties to Q5 and Q7.
8. **Never below zero, silently.** Today `applyDispense()` clips at 0 without a warning. It must flag "used more than we thought we had" instead.
9. **Controlled drugs.** If Q8 = yes, the message must also carry a witness and land in the register.

The existing hook `applyDispense({stockLineId, qty, actorId})` covers only points 2 (partly) and 3 (partly).

## Belongs elsewhere (written down, not built here)

| Idea | Belongs to | Source |
|---|---|---|
| Dispatch / MedEvac callouts (the "Dispatch APP" card in the Suite) | EDP | the Suite's nav and data model |
| "Used in MedEvacs" panel on an item, filled from callouts | EDP F79 sends; this app shows | item page placeholder |
| Patient Archive (patient records and history) | **this app, later** (Q6 = C): one Patient File per patient, from EDP or added by hand, growing over years, kept in the Patient Archive | Suite placeholder; Stage 3 answer, 26 Nov 2026 |
| ~~Roster and shift planning for medical staff~~ | **moved back: this app owns the duty roster** (who works when). EDP has no roster function; it reads who is on duty so the dispatcher only assigns a nurse or doctor on duty | Stage 3 answer, 26 Nov 2026 |
| Dispatcher sees who is on duty (reads this app's roster) | EDP; needs the shared server | Stage 3 answer, 26 Nov 2026 |
| EDP Settings "Pilot roster" / "Medic roster" are name lists | EDP: become the shared REACH people list (Q6 = C). Whether pilots also need a duty roster is EDP's question, not asked here | found in EDP code, 26 Nov 2026 |
| Personnel, training and certifications | shared REACH people / crew records (EDP has crew too) | Suite Personnel module |
| Calendar, ~~Library (documents, course materials)~~ | Calendar: shared REACH tool, to decide. **Library: decided 8 Dec 2026 (MD5 Q113 = A): one per suite, this one for medics (REACH Q22)** | Suite placeholders |
| **Shared REACH foundation** (one people list, one sign-in, server, activity log) used by EDP and the medical app | REACH family; agree with EDP | Q6, 26 Nov 2026 |
| Pre-flight medical equipment check / checklist builder | its own app (iCloud › 7 Checklist Template - Medics); could later read bag contents from here | found on disk |
| Common REACH look | EDP F53 | brief |
| Profession and medical code on a person (Core People fields?), Head Doctor and doctors' list (this app's own rights), controlled flag on items (EDP F79 needs it), backup shape extras | the REACH chat decides (R13); written up in `docs/reach-notes.md` | Danny, 28 Nov: “make sure the changes are recorded for the REACH Ecosystem” |

## Additional thoughts
- **1 Dec 2026, Danny (during the first install, Workflow B):** "A Doctor should not need a Witness to make a Drug controlled. A Nurse should need a witness to make a drug controlled." Plus the witness-without-password message on Dr L.'s Mac. → B411, B412; questions Q80, Q81.

**28 Nov 2026, after release 1 (Stage 9 done), from Danny's review of the program.** Classified: not tiny; they change existing work, so each goes through Workflow B (shown visually, GO, then built). None started.
- A1 The Settings icon looks like a sun: use proper icons (a gear for Settings, and a check of every icon).
- A2 The sidebar should be resizable and collapsible.
- A3 The drop-down menus look clunky; a senior UI designer's review of the whole program, removing anything that looks “AI-made”. (ALL.3 says no restyle before EDP F53: this is Danny's own request now; to line up with F53.)
- A4 A Back button on every screen opened from another (Danny remembers one in the demos).
- A5 The Item list (in the June menu, still a placeholder): explain it and build it. Found: it never got a Master Checklist line of its own, so the audit counted the placeholder as fine — a gap in my checklist.
- A6 Show who is Head Doctor on the person's profile too (today only in Settings › People and access and on the Controlled drugs screen).
- A7 Load the real inventory list (the June web app's list, from the medics' spreadsheets) into this program on this Mac, to test with real stock. Real data stays out of Git (hard rule); what to do with the 77 must-fix rows is to decide.
- A8 Legal and privacy: a plan of what REACH must comply with (staff personal data, controlled-drug records, later patient data; PNG and Peru; app distribution).
- Answered in chat the same day: the shared server, the Head Doctor, the Apple Developer ID certificate, Count a bag vs Stock takes vs Item list.
- **28 Nov, Workflow B steps 1–5 (chat 2.0 Medical Suite):** read against the code, written down as B70–B77 in `BUGS.md` with the fix order, shown on https://claude.ai/artifact/VLufvxzcRopvZqorRhTPDb (nine questions for A1–A7, one at a time with a live picture and a proposed answer each; answers in its `requests` collection) and https://claude.ai/artifact/Cy5EPGd4HDZ8uCQa7kGb5Z (A8 plan, review in its `a8` collection). Waiting for Danny's answers and GO.
- **28 Nov, Danny (while the fixes were tested):** “Once you are done, I want that you do do the same again. Come up with as many fake scenarios to break the code and find bugs again.” Classified: a second hostile round (Workflow B steps 1–5 for what it finds), started after round 1 is verified.
- **28 Nov, Danny:** hostile-pass answers in (Q46 A, Q47 B, Q48 A, Q49 A, Q50 A), then “GO”. Built the same day: all 34 fixed plus B115 (a new computer had no Store); see BUGS.md › Hostile pass and CHANGELOG.
- **28 Nov, Danny (after A10 was built):** “I like that you wrote a Trial set up Guide. Very good. Before I install the Program on both apps and we start to share a file, I would like to ask you to rerun and jail break once again the App. Try to find more bugs and wholes we didn't patch. For that I want that you come up with as many fake scenarios as you need, and run them and do whatever you need to do to find bugs. After that, I'll install the Programs.” Classified: a Stage 7-style hostile pass (Workflow B steps 1–3 for what it finds; fixes shown and built only after GO). Five independent testers, one area each: sharing between Macs, rights and people, real-data loading, the new screens, program protections. A10 not committed yet (Danny didn't answer the commit question).
- **28 Nov, Danny (A10 page, version 2):** “Answers are in”: 1 = **A** (shared iCloud folder as a stand-in server), 2 = **A** (Danny Manage/Other; Dr L. Manage/Doctor/Head Doctor), 3 = **B**, 4 = **A**, 5 = **A**. The page's GO not pressed: asked in chat.
- **28 Nov, Danny (A10 page, version 1):** build = **B** (one app with a DEMO / real switch; not the proposed A), sign = **A**, safe = **A**; questions 1 and 2 “Not sure”, with notes:
  > We share an iCloud Folder. Is there a way to create a file which loads into the Program automatically and refreshes everytime? Like a shared file which updates automatically?
  > I will act as Management, yet I am not a doctor nor a nurse. She will be Doctor and head doctor. She also needs to have authority to add Nurses and other doctors. Makes sense?
  “Not sure” = explain better (rule): both redrawn on the same page (version 2): 1 = the shared iCloud folder as a stand-in server (proposed; real data then in iCloud, Advanced Data Protection recommended), 2 = Danny Manage/Other, Dr L. Manage/Doctor/Head Doctor (proposed). Checked first: the program's sync works with any carrier of its change messages; passwords and PINs never leave a Mac; a second Mac can join as an existing Manage person (setUp with personId). Danny's Mac: FileVault On.
- **28 Nov, Danny:** “A8 answers are in. I think for now I just want to install the app on my Desktop and on Dr L.'s Mac. She's the real doctor. We want to trial and error the app, not to use it as the primary source, but as a second (runs along side of their inventory system) to trial and error it but with real data and real people. Makes sense?” A8 review: all 9 sections Right (page collection a8, 06:24). The two-Mac trial is A10 (B79): not tiny (installers, two computers without a server, real staff data on two laptops): Workflow B, asked on a page before building.
- **28 Nov, Danny:** “Answered "REACH Medical Suite · round 2" "Restock rights" . Yes. Commit.” A1–A6 committed and pushed (b975f0d). Round 2 GO given; the page holds only Q43 = A and Q44 = C (saved 05:41); Q45 (loading) and Q42 (which people list) did not arrive: asked in chat whether to build them as proposed.
- **28 Nov, Danny (on the A8 page):** “Also in the "REACH Medical Suite · A8 · privacy and legal plan" Include the U.S. and Europe into your deep research simply because they have the strictest privacy laws, therefore we will cover all bases.” Classified tiny (a page update, no code): done the same day: sections 8 Europe (GDPR), 9 United States (HIPAA, FTC, DEA, states) and 10 “the baseline: build to the strictest” added to https://claude.ai/artifact/Cy5EPGd4HDZ8uCQa7kGb5Z (version 2); hand-over lists now 11 lawyer, 14 leadership, 6 program items.
- **28 Nov, Danny (after the first page):** “Also I noticed that the "Manage" Position can restock items. I don't think its a good idea. Only Doctors and head doctors and nurses should be allowed to restock any item.” and “answers are in plus one comment on Q2”. Classified: A9, not tiny (it changes rights, F2.7, in more than one module): Workflow B, B78; asked as Q43–Q45 on https://claude.ai/artifact/SMKox2VzjdMtXexbohYv4q. The Q2 note (real people in the trial) widens A7: which list is Q42 on the same page. A1–A6 are built meanwhile (GO given); the trial load (A7) waits for Q42 and comes after A9.
- **28 Nov, Danny (screenshot of his own copy, Settings › People and access):** “Can't see the head doctor badge.” Read against the code: the Head Doctor tick shows only for someone whose Profession is Doctor **and** who is on the doctors' list (`mayApprove`). His copy was started before F12.12–F12.15, so every Profession says “Not set” and nobody is on the doctors' list: the known limit “your own older copy” in HANDOVER. Not a new bug; the A6 profile mark (question 8) is not built yet (waits for GO). Steps given in chat to set it up in his copy.
  > Question. If I am on “Count a bag” and take 1 Gauze out, the stock takes should change as well as the item list, correct?
  Answered in chat: Count a bag sets the counted amount (taking out is Dispense); either way the line changes at once on Overview, Store and bags, the item page and (once built) the Item list. A stock take never changes: it is a frozen record of one moment (F11, June J9); its “Then vs now” shows the difference. No change requested.

**28 Nov 2026 (Workflow B step 6, before answering the controlled-drug tick page), Danny, after talking to the medical staff:**
> If you have multiple doctors, there should be a Head Doctor, who is in charge of the other doctors. That Head doctor should be the only one who should tick and untick a controlled drug, having a little pop-up window confirming that he makes that drug controlled or uncontrolled. Now, by a little tick or something the Management or admin can make any doctor a head doctor. A Nurse can not become head doctor though.

What it means here:
- It replaces “only a doctor ticks Controlled drug” (the idea of earlier today) with “only the Head Doctor ticks or unticks it, after a confirm box”. The page https://claude.ai/artifact/XD9tDFYMWBteb9EnNto29r was drawn for “any doctor”; it is updated before Danny answers it.
- New: Management (Manage level) marks one doctor as Head Doctor. That is a new right for Manage in the controlled-drug area; until now Manage level gave no right there (F12.2, Q16 = B). It is limited to choosing which doctor is Head Doctor: Manage still can't tick drugs, approve, or change who is on the doctors' list.
- “A nurse can't become Head Doctor”: the program today only knows the doctors' list (people who may approve) and a free-text job. A nurse can be on the doctors' list (Q16 lets a doctor give the right to anyone). So the program needs a way to know who is a doctor by profession.
- Open points to show on the page: one Head Doctor or several; with a single doctor, is that doctor Head Doctor automatically; how the program knows who is a nurse; what happens when the Head Doctor is archived, loses the right, or is away (nobody can tick until Management names another?).
- Classified as “anything else” (§5): Workflow B, shown before building, together with the earlier idea.
- Redrawn 28 Nov: https://claude.ai/artifact/KHW4Hfihq7nSYKXzSF2HqG (source `docs/stage6/head-doctor-question.html`, answers in its `headdoc` collection; replaces https://claude.ai/artifact/XD9tDFYMWBteb9EnNto29r). How it looks for Anna, Cara, Dr Ben and Dr Eva (Head Doctor, with the confirm box), and six choices, proposed A each: (1) a Profession on each person (Doctor, Nurse, Other); the Head Doctor is a Doctor on the doctors' list; (2) exactly one Head Doctor, a lone doctor is it automatically; (3) without a Head Doctor nobody ticks, Management sees a red note; (4) the confirm box opens the register with a witness; (5) the Head Doctor unticks with a reason, the register history stays; (6) the importer suggests, those lines wait for the Head Doctor. Waiting for Danny's answers and GO.
- **Danny's answers, 28 Nov (in chat):**
  > Correct. Management chooses which doctor is Head Doctor. They still couldn't tick drugs, approve take-outs, or change who's on the doctors' list.
  > How does the program know someone is a nurse? If you get put into the system as a doctor, you have to type in your medical code, which only doctors will get.
  > One Head Doctor or several? And with only one doctor, is that doctor Head Doctor automatically? Several Head Doctors and with only one doctor, doctor Head Doctor automatically, correct.
  > If the Head Doctor is archived, loses the right, or is away, nobody can tick drugs until Management names another. Is that right? Correct.
  > The Excel import: suggested controlled drugs would wait for the Head Doctor, not just any doctor. Correct.

  So: Management's only new right is choosing Head Doctors (confirmed). Part 1: a doctor is someone entered with a **medical code** (Danny's own answer, not on the page). Part 2: **several** Head Doctors allowed (C); a lone doctor is Head Doctor automatically. Part 3: A. Part 6: A. Parts 4 (the confirm box opens the register with a witness) and 5 (unticking with a reason, history kept) were not answered yet. How the medical code works in detail (who types it, what is checked) is proposed back to Danny before building.
- **28 Nov, Danny:** “Yes, go. and Answers are in. … Program can't check if the code is real ... Yes Understand. There has to be a level of trust.” The page's answers: all A. Part 2 on the page is A (exactly one Head Doctor) but Danny wrote “several” in chat: built for several first, then asked. **28 Nov, Danny: “No. We just stick to one head doctor.”** Changed the same day: exactly one Head Doctor; naming another takes it from the first. Built and tested: F12.12–F12.15.

**28 Nov 2026 (Stage 6, while F13 waits for Q26), Danny:**
> Also Can we make it, that only the Doctor can turn a normal drug into a Controlled drug by ticking a little box or something? Makes sense?

What it means here:
- Today anyone who adds an item (Work level and up) could, in the data, mark it as a controlled drug, and there is no box for it on screen at all. Danny wants that one box to belong to doctors (the doctors' list, F12.6), like everything else about controlled drugs (F2.8, F12.2).
- It touches the item page, the import preview (Q26 part 3 said “tick them in the preview”, but the person importing is Manage level, not necessarily a doctor), and what happens to stock already on the shelves when a drug becomes controlled (it needs an opening register line with a witness) or stops being controlled (its register history stays).
- Classified as “anything else” (§5): it changes rights and data in more than one feature. It runs through Workflow B: written down here, shown visually with the open choices, built only after GO. F13.6 loading waits for it, because its controlled-drug step depends on it.
- Shown 28 Nov (Workflow B step 5): https://claude.ai/artifact/XD9tDFYMWBteb9EnNto29r (source `docs/stage6/cd-tick-question.html`, answers in its `cdtick` collection). The box for Anna / Cara / Dr Ben, and three choices, proposed A each: (1) ticking opens the register at once, with a witness; (2) a doctor can untick with a reason, the register history stays read-only; (3) in the import, the importer marks suspected controlled drugs and those lines wait for a doctor. Waiting for Danny's answers and GO.

**26 Nov 2026 (Stage 1, during the bug hunt), Danny:**
> The app was built before I came up with the bigger, better master prompt. This app will be part of a bigger App Family which connects to the EDP and other apps. Inventory and staff is real. I want to turn this into a real App which probably needs a server later just like a few other apps in that family.

What it means here:
- **Real data confirmed:** the 5 staff and the 784-item stock list in the public `index.html` are real. B9 / Q1 becomes the most urgent item.
- **Rebuild, not patch:** the June prototype is a reference, not the base to keep patching. Its bugs are written down so the new app doesn't repeat them. Only bugs that endanger real data now are worth patching in the prototype.
- **Server later, family-wide:** design the data layer so a shared server can be added without a rewrite (same IDs, change history, offline queue), in step with the other family apps. Feeds into Q5 (shared stock), Q7 (what's shared with EDP) and Q9 (offline).
- Classified as "anything else" (§5): it changes the scope of the whole project and runs through the normal stages, no build before GO.

**26 Nov 2026 (Workflow B step 6), Danny:**
> No one uses the app or webpage. I simply want to build it good this time and proper. Server, connected to the rest of the apps later. Build it as an App. In fact you can delete the rest of the files related to that, or archive them somewhere. I just don't want to get confused. One app, real App, I was learning back then when I worked on it. For example I did the entire app in Chats and downloaded every artifact you've made for me. Now I understand better. I only work with Claude Code, and this time do it right.

What it means here:
- **Q11 answered: nobody uses the June app.** No patches to the June app. All 26 bugs become rules for the new app.
- **One app, one place:** every old copy (Downloads, iCloud, Dock app, the repo's `index.html`) goes into one archive folder, so only the new app is left in sight. Nothing is deleted for good; the plan is listed in `CHECKLIST.md` and waits for Danny's OK.
- **"Build it as an App" + server later:** feeds Q4 (what kind of app) and Q5 (shared stock). Q4 was open here; answered 26 Nov: B, straight to the real Mac/Windows program (see Q&A).

**26 Nov 2026 (Stage 3), Danny:**
> We already have the Inventory Feature in the Medical suite. You know that, right? … I guess all I was saying. The UI is good. But you are doing the underneath leg work.

What it means here:
- **The June screens are the UI reference.** The new app keeps the June Medical Suite's look and screens (side menu, Home, Inventory views, Personnel). The new work is underneath: server, sign-in, offline, register, and the 26 bug rules. Still no restyle (F53).
- Every June feature is listed as kept / changed / not in this app on the Stage 3 page and in `CHANGELOG.md` (conformance table), so no gap has to be discovered by using the app.
- Classified tiny for Stage 3 (a page and file update); it shapes Stage 4 (demos start from the June screens) and Stage 5 (UI = the June UI, fixed).

**27 Nov 2026 (Stage 4, on the demo batch 2 page, overall note), Danny:**
> I have 2 things.
> 1. the Doctor should be the only authorized person either taking our a controlled Drug or authorizing taking out a controlled drug. Admin should not have authority to do so.
>
> Question, If a nurse need to dispense a controlled drug, the window comes up, which is very good, how does the doctor know (the authorized person) or authorize the dispense?

What it means here:
- **New rule for F12 (controlled-drug register):** only a doctor takes out a controlled drug or authorizes someone else taking it out. Being Admin gives no right here. Controlled-drug rights are separate from the Staff / Manager / Admin roles.
- **His question opens design questions Q13–Q16** (how the doctor is told and approves, what happens when no doctor can be reached, doctor vs. witness, who decides who counts as a doctor). Not settled by Claude: asked on an illustrated page before demo batch 3.
- Classified "anything else" (§5): it changes F12, which is demoed in batch 3. Batch 3 waits for the answers.

**27 Nov 2026 (Stage 4, demo batch 4, note on Q18), Danny:**
> I didn't start the Roster Feature / App yet, since that has to follow a set of other rules.

What it means here:
- **F16 (duty roster) stays in the feature list for release 2**, but its details (what one entry looks like, the rules it must follow) are not designed in this Stage 4. Q18 is parked, not answered by Claude.
- When the roster starts, it gets its own run through the stages, beginning with Danny's set of rules. (There is a separate project `~/Documents/GitHub/png-duty-time` for pilot duty and rest; whether the medical roster follows similar rules is for Danny to say then, not assumed here.)
- Q19 (Managers and Admins change the roster) stands as answered.

**27 Nov 2026 (Stage 4, Master Checklist), Danny in chat:**
> Roster I would tackle later.

What it means here: F16 moves to the "later" group with F17 and F18 in the Master Checklist. It keeps what is already decided (who is on duty when, EDP reads it, Q19 = Managers and Admins change it). Everything else waits for its own run through the stages, starting with Danny's roster rules (Q18 parked). Tiny change (§0.9): checklist and page only.

**27 Nov 2026 (Stage 5 start), found by Claude, not a Danny note:**
The REACH project (`../reach`, chat "2.0 REACH") agreed the **REACH Core data rules** (`../reach/CORE-DATA.md`, R1–R13) with Danny's GO on 27 Nov 2026, the same day Stage 4 ran here. They bind every REACH app; by R13 they change only in the REACH chat. Five places differ from what Stage 4 approved here:
1. **Deleting:** Q17 = B (Manager/Admin delete stock for good at any time) vs R4/Q38 (archive; delete only a mistake within 24 h, Manage level, logged).
2. **Roles:** Staff / Manager / Admin vs R3 levels View / Work / Manage → Q20.
3. **People list:** F2.1/F14.1 "the one shared REACH list" vs REACH Q37/Q18 (each app keeps its own list in the Core shape; Ops Management keeper later).
4. **Times:** ALL.4 "never UTC" vs R6 "stored in UTC, shown local" → proposed wording: moments in UTC, calendar dates as plain dates.
5. **Name and parts:** Q10 "REACH Inventory" vs REACH D4 (Medical Suite MD, Inventory MD1, plus MD2–MD6) → Q21.
Also: REACH Q12 asks for a REACH section in this CLAUDE.md (needs Danny's OK). Shown on https://claude.ai/artifact/S65PV6inHY3UG8h87fo3sz. Nothing changed in the feature list or Master Checklist until Danny answers. Classified "anything else" (§5): handled at the start of Stage 5, before the architecture.

**27 Nov 2026 (Stage 5), Danny's answers on the alignment page** (https://claude.ai/artifact/S65PV6inHY3UG8h87fo3sz): all five points **yes**, **Q20 = A**, **Q21 = A**, the REACH line for CLAUDE.md **yes**, overall **yes**. Applied the same day: the Master Checklist (ALL.4, ALL.8, new ALL.9, F2, F4.1, F5.7, F8.4, F12.2, F12.6, F13.2, F13.8, F14.1, F14.4, F15.6, F16.3, new F19–F21), the feature list, `CLAUDE.md` (name and REACH section), `DECISIONS.md`.

**27 Nov 2026 (Stage 6), build order:** Claude found that F2 (sign-in) must store people and "stay signed in" through the store door (REACH R7), which is F3. Proposed: build F3 before F2. Danny: "perfect. keep building." Read as yes to the swap (said so in chat). Same features and checklist lines; only the order of F2 and F3 changes.
- **28 Nov, Danny (Workflow B, after the hostile fixes):** “do the same again”: a second hostile round. 33 new bugs (B116–B148) in BUGS.md › Hostile round 2; five questions Q51–Q55 on https://claude.ai/artifact/JYju8exCaxietGYbGgey28. Nothing fixed before GO.
- **28 Nov, Danny:** “come up with as many tests as you can to break the code and find bugs, then fix them, then repeat the circle until there are no more bugs. Also … security checks: implement them and run tests as well for bugs.” The security checks are `SECURITY.md` (20 gates and a break-and-fix cycle, from Danny's Downloads, now in the project root). Taken as GO for B116–B148 (Q51–Q55 as proposed). Gate results and rounds: `SECURITY-LOG.md`.
- **29 Nov:** Q56–Q59 answered A on the gates page; Q51–Q55 confirmed A + GO on the round-2 page. Round 4: 47 findings (B190–B236), questions Q67–Q70 on https://claude.ai/artifact/WcNa2LKvaGBxFApCsoS4RG. Q56 built to the page's words (a click or a key press; scrolling doesn't count).
- **29 Nov:** round 5 (B237–B269): questions Q72–Q75 on https://claude.ai/artifact/A1JYsQp6wqhjt1uG6hSsrW. Upgrade data loss (B237) found; Danny's real trial and DEMO data untouched (old database only), a spare copy made in the trial folder (IndexedDB-spare-copy-29Nov).
- **30 Nov, Danny:** “is it worth it to keep testing or are we at a good spot to finish it up and let Dr. L. test now for the next months as secondary program … My Mac as well as Management”. Plan agreed (yes): commit a checkpoint; build Q67–Q75; fix round 9’s normal-use finding; rewrite the guide, installer 0.3.0; one final gentle normal-use round (zero normal-use bugs = done); then install on both Macs. Q76 = B.
- **1 Dec 2026, Danny (after 0.3.1, Workflow B):** “1. An Item can not be assigned to a Category currently. 2. Item can not be edited. For example change the name, because I typed it wrong. 3. If the name of a controlled drug needs to be changed only the doctor can do that.” → B415–B417, questions Q82–Q83. Nothing built before GO. GO 3 Dec ("Yes, build them"); built as 0.3.2.
- **3 Dec 2026, Danny (after installing 0.3.2):** columns jump when a nurse becomes a doctor; a second box round the search text; the Item list shifts while typing → B420–B422, fixed in 0.3.3. Noticed in his screenshots: as Base Manager (profession Other) he can't use Edit item or the tick boxes → question Q84.
- **7 Dec 2026, Danny (after installing 0.3.3, Workflow B):** “Installed REACH Medical Suite-0.3.3-arm64.dmg and its really slow. Please run a test why its so slow and come up with a plan to fix it.” Measured: the program in Applications is the Intel build (x86_64), installed 07:38 from `REACH Medical Suite-0.3.3.dmg`, translated by Rosetta on the M4 Pro: 10–60× slower. The Apple-chip build on the same data is fast. B424, B425 in BUGS.md; Q85 and the reinstall steps on https://claude.ai/artifact/3J5dF7Yp4vy9N24AsBL2Wp. Nothing built before GO.
- **7 Dec 2026, Danny:** “make sure both "Latest Version" Folders are kept up to do with the latest versions automatically.” Tiny (§0.9): scripts/latest.cjs also fills the shared trial folder's Latest Version; tested; logged.
- **7 Dec 2026, Danny (after installing 0.3.4, Workflow B):** “[the test doctor] is my "Fake doctor". I want to change a drug to a controlled drug, but it says "only a doctor changes this". [She] is a doctor though. … Screenshot also shows a constant Warning, which is unneccessary. Maybe have a little "X" in the end of that Warning Strip so people can delete that warning from their homescreen.” (His message also gave her password; it is not written here and was not used.) Found: the test doctor is a doctor by profession but not on the doctors' list, so the program is right to refuse, but its words are wrong → B427 (wording). The ✕ → B428, questions Q86–Q87 on https://claude.ai/artifact/UqtyN3LL5pHJKuy3UFYSM8. Nothing built before GO.
- **7 Dec 2026, Danny:** “Please always install the latest Version on my Computer right away as well as save the latest version in the said places. I don't want to install the latest version everytime you're fixing something.” Tiny (§0.9) build-script change: scripts/install-local.cjs; tested; logged. Same day: “the Program itself looks still a little clunky. text sometimes in 2 lines” → a screen check against written layout rules (no restyle; colours stay until F53), findings shown before any change.
- **7 Dec 2026, Danny (during design rules part 2, Workflow B):** “No need to have a button called "Fold menu". You can just make it that once you drag it to the left minus a certain pixel it automatically goes into fold mode. Also in the personal profile of people, there a section something like "Where they are from". I don't understand why it matters.” Not tiny (changes Q38 = A and removes a row): Workflow B after part 2 is finished. Found: the row is **"Comes from"** in a profile's Details; it does not say where the person is from, only which list the record lives in ("This app's people list … Ops Management keeps the one REACH list later"), a note for us. Questions Q90 (fold by dragging) and Q91 (remove the row) go on a page.
- **7 Dec 2026, Danny (after installing 0.3.7):** “Some of the Things you do make 0 Sense. For example: Item list the banner ([my name], Manager, sign out) is on the right. You click on a item, that banner goes down. … can you do some research on how you are suppose to look at these issues properly and fix them. … Also that banner "Only doctors and nurses change stock (your profession is Other). …" No point. you are repeating yourself, because it says it below next to controlled drug. You have way too many double and tripple explanations in this program. How do we solve these kinds of issues? They are not bugs, they are UI flaws, right? or Logic flaws? What do I do about these problems?” Not tiny: research + a measured audit of every screen, then a proposal (design rules part 3) on a page; nothing changes without GO.
- **8 Dec 2026, Danny (start of 7.0, Workflow B, with 6 screenshots):** “No gab between "All Categories" and "All Items". Adjust gab so it matches every other page, please.” · “Dr L. gave Dr G. the right. But now Dr L. can not give someone else the right, correct? This needs to change. It looks like that the "Give the right to" window is at the wrong spot. It should be at Dr L.'s (the head doctor) always.” · “Dr G. is trying to make a drug Controlled, has no pin set yet. So she goes to controlled drug site, and the set my pin is on top. The logic doesnt make sense.” Classified: one tiny (B443, gap) and two changes to controlled-drug rights and flow (B444, B445): Workflow B, written as bugs first, asked as Q99–Q101 before building.
- **8 Dec 2026, Danny (during Workflow B testing of 0.3.10, chat 7.0):** “an Add on, another Feature to add below the Patient archive and Roster. A Library for the Medics. It is noted in the REACH Ecosystem and I believe its nothing crazy.” Classified: not tiny, a new part (REACH MD5 Medical Library; REACH PLAN Q22: two libraries, one per desktop suite; Q24: the medics' checklist templates go into it; reach/ACCESS.md MD5 row). Runs through its own stages (Workflow A, 10 stages, from Stage 1) in chat 8.0 Inventory. 0.3.10's Workflow B (B443–B446) is paused at its evening pass, not abandoned.

---

# MD5 Medical Library (new part, Workflow A, started 8 Dec 2026, chat 8.0 Inventory)
- **9 Dec 2026, Danny (during MD5 Stage 8):** “Can you read the design-rules file and scan the entire program and see what you have to adjust. I found a few flaws, I want that you scan it and find them and fix them.” → Workflow B (his words are the GO to fix); MD5 Stage 8 waits only for the midnight pass.

## MD5 — Original brief (verbatim)
**8 Dec 2026, Danny (chat 7.0, during Workflow B testing of 0.3.10):**
> an Add on, another Feature to add below the Patient archive and Roster. A Library for the Medics. It is noted in the REACH Ecosystem and I believe its nothing crazy.

**8 Dec 2026, Danny (chat 8.0, Stage 1), verbatim:**
> Medical Suite - Library
>
> Upload / download PDF’s, powerpoint docs, word docs, exel docs, pages docs, numbers docs, keynotes docs, videos, photos, and anything else you can think of.
>
> Search option by date, name of file, kind,
>
> Be able to sort into folders, sort folders by name, alphabet and so on.
> Be able to create folders within folders.
> All for organization purposes.
>
> View each stage either as list or column or tiles.
> On tiles version size of tiles should be adjustable.

> I am open to suggestions and additions.

*(Danny's further words go here, verbatim and dated, as he gives them. His "open to suggestions and additions" is answered in Stage 2 (questions) and Stage 3 (research), not here.)*

## MD5 — What is already written down elsewhere (for reference, not new decisions)
Danny's own earlier words, from the REACH brief (`../reach/PLAN.md`, 26 Nov 2026), verbatim:
> * Library (for Quick "looking up stuff)
> No connection.

*(that line is in the aviation list; in the Medical Suite list:)*
> 1. Library
> No connection at all.

> What we need as an App for the iPhone / Ipad is:
> * Roster
> * Library

Decisions already made in REACH:
- **REACH D4** (`../reach/DECISIONS.md`): MD5 = Medical Library, "with the medics' checklists". Its aviation twin is AV5 Aviation Library (with the pilots' checklists).
- **REACH Q22:** two libraries, one in each desktop suite. One shared iPhone/iPad library app may be considered later.
- **REACH Q24:** the medics' checklist templates go into the Medical Library (the pilots' go into the Aviation Library). SOPs go into the Medical Suite as their own part (MD6).
- **`../reach/ACCESS.md`, MD5 row:** Medics = Full; Dispatch, Pilots, Engineering, Ground Crew = none; Management = not set.
- **This app:** Q21 = A (27 Nov): MD5 is a later part of REACH Medical Suite; feature list F20 "Medical Library, MD5 (with the medics' checklists)", today only a placeholder in the menu (J14).
- **Existing material on disk:** the medics' Checklist Builder, iCloud › AI Projects › `7 Checklist Template - Medics` › index.html ("MAMA MedEvac PNG — Checklist Builder", 2 Jun 2026), and three printed MAMA MedEvac PDFs (Desktop › Desktop, 17 Aug). Not opened yet.
- **To clear up in Stage 2:** "Belongs elsewhere" above still says "Calendar, Library … shared REACH tools; to decide". REACH Q22 (later) decided one library per suite. Which holds is a question for Danny, not settled here.

## MD5 — Brief confirmed
**8 Dec 2026, Danny (chat 8.0):** “Nothing missing”. Stage 1 signed off.

## MD5 — Q&A (Stage 2, opened 8 Dec 2026)
Page: https://claude.ai/artifact/1ELgSXaFZp3tg2o55XijZW (source `docs/md5/stage2-questions.html`, answers in its `answers` collection). Each question is explained in a picture (what it is about, why it matters, what goes wrong) beside a working mock of the Library; the proposed answer is marked; “Yes to all 14 proposals” is one button.

| # | Question | Options (proposed in **bold**) | Danny's answer |
|---|---|---|---|
| Q102 | What goes into the Library? | **A: reference material only, no patient files (they go to Patient Archive)** · B: anything, patient files too | **A** (8 Dec, on the page) |
| Q103 | Until the REACH server, how do files reach the other computers? | **A: the same shared iCloud folder as stock** · B: each computer its own Library · C: Library only once the server exists | **A** (8 Dec, on the page) |
| Q104 | Which files does each computer keep, for offline use? | A: every file · **B: everything except videos over 200 MB, which download when first opened; “Keep on this computer” pins one** · C: only marked files | **B** (8 Dec, on the page) |
| Q105 | Who adds files and folders; who moves, renames, removes other people's? | **A: Work adds and changes own; Manage changes anyone's** · B: everyone everything · C: only Manage adds | **A** (8 Dec, on the page) |
| Q106 | What happens when a file is removed? | **A: archived like stock (Manage brings back; delete for good only a mistake within 24 h, Manage, logged)** · B: bin 30 days · C: gone at once after asking | **A** (8 Dec, on the page) |
| Q107 | A newer edition of a file comes out | **A: replaces it, earlier versions kept behind it** · B: both side by side | **A** (8 Dec, on the page) |
| Q108 | A “check by” date on a file? | **A: optional; yellow “Check due” tag and a Home note for Manage** · B: no dates | **A** (8 Dec, on the page) |
| Q109 | Open inside the program or in its own app? | **A: preview inside first (PDF, photos, videos; Office and Apple files on a Mac), plus “Open in its own app” and “Save a copy”** · B: always its own app | **A** (8 Dec, on the page) |
| Q110 | Does search look inside documents? | **A: names, kind, date and the words inside text files** · B: names, kind, date only | **A** (8 Dec, on the page) |
| Q111 | Favourites | **A: own stars plus a shelf Manage pins for everyone** · B: own stars only · C: none | **A** (8 Dec, on the page) |
| Q112 | The medics' checklists | **A: plain files in a Checklists folder now; tick-on-screen checklists later as their own feature** · B: tick-checklists now | **A** (8 Dec, on the page) |
| Q113 | One Library for medics, or one shared with pilots? | **A: two libraries as REACH Q22 decided (the older “shared REACH tool” line is retired)** · B: one REACH library | **A** (8 Dec, on the page) |
| Q114 | May Management open the Medical Library? (REACH ACCESS MD5 row; the answer goes to the REACH chat) | **A: View (open, search, save a copy)** · B: Full · C: none | **A** (8 Dec, on the page) |
| Q115 | Which devices in the first version? | **A: desktop first; iPhone/iPad Library later, same files** · B: both together | **A** (8 Dec, on the page) |

All 14 answered by Danny on the page on 8 Dec 2026 (02:11–02:16 UTC), one at a time, no notes; every answer is the proposed one. Read back from the page's `answers` collection: 14 of 14.
- **For the REACH chat (Q114 = A):** set the MD5 row of `../reach/ACCESS.md`, Management = **View**. Not changed here (CORE-DATA R13: only the REACH chat changes the access list).
- **Later feature written down (Q112 = A):** tick-on-screen checklists for the medics, as their own feature after the Library.

## MD5 — Research decisions (Stage 3, 8 Dec 2026)
Research: `RESEARCH.md` › MD5 (50 sources). Page: https://claude.ai/artifact/14v1MRdLZDq3u3mdyeuBXn (source `docs/md5/stage3-research.html`, choices in its `picks` collection). Danny saved his picks on 8 Dec 2026 (04:41 UTC), idea by idea; every pick is the proposed one. Read back: 21 of 21 ideas, plus the Microsoft question.

- **Does REACH already use Microsoft 365 or Google Workspace?** No, neither → **build the Library inside REACH Medical Suite.**
- **Take (16):**
  1. The program keeps its own copy of each file and its own list of what is on each computer; the shared iCloud folder only carries files.
  2. Offline status in words next to the icon ("On this computer" / "Downloads when opened · 1.2 GB").
  3. An edition line on every file ("Edition 3 · date · latest"); earlier editions stamped "Superseded" on screen and in print.
  4. An owner per file (who reviews it).
  5. Check-by date suggested at 3 years from adding; can be changed or cleared.
  6. Printing adds "Uncontrolled when printed · printed <date> · Edition N".
  7. A "Source and licence" note per file (own document · WHO, free with credit · link only).
  8. Links as Library items (MSF and other protected guides linked, not copied).
  9. A PDF copy of Keynote and Pages files made on the Mac when added, so Windows can show and search them.
  10. Search as you type, recent searches, narrow to "this folder".
  11. Narrow windows fold: one "View" menu, breadcrumb "… ›", column view only on wide Mac windows.
  12. A preview pane on the right that can be closed, with edition, owner, check-by, offline status, earlier versions.
  13. A button for every drag: "Add files", and "Move to…" in each file's "…" menu.
  14. An empty folder offers Add files / New folder.
  15. Two new editions of the same file made offline: both kept, the newest current, Manage told; never a silent duplicate.
  16. Earlier versions: preview first, then bring back.
- **Later (written down, not in the first version):** 17 read-and-confirm a new edition per person; 18 small copy of big videos; 19 text recognition for scanned PDFs; 20 Seafile or Nextcloud under the REACH server (decide at the server stage).
- **Skip:** 21 "Group by".
- **Facts left blank (not blocking; asked again when files are set up):** which national guideline books and editions the team uses; who owns protocols and who owns forms.

## MD5 — Explain it back (Stage 4, 8 Dec 2026)
Page: https://claude.ai/artifact/GDonQvuuKMfTa96nfvKSgb (source `docs/md5/stage4-explain-back.html`): the screen with 9 points, a file's life in 7 steps, who opens it, what is not in the first version, what the research changed; every point traced to the brief, Q102–Q115 or ideas 1–21.
**8 Dec 2026, Danny (in chat): “Yes, that's it”.** Stage 4 signed off. (His answer saved on the page reached only his browser, not the page's store; he gave it again in chat.)

## MD5 — Feature list (Stage 5, 8 Dec 2026)
The Library is F20 in the main feature list. Its parts are F20.1–F20.10; each traces to the brief, a Stage 2 answer or a Stage 3 idea.

| ID | Part | From |
|---|---|---|
| F20.1 | The Library screen: menu entry under Patient Archive and Roster; folders in folders; breadcrumb; List / Columns / Tiles with a tile-size slider; sort by name, kind, date, size; narrow windows fold; empty folder offers the next step | brief · Q113 · ideas 11, 14 |
| F20.2 | Adding: Add files and New folder (drag too); patient-file reminder; owner, edition 1, check-by 3 years out, source and licence; links as items; PDF copy of Keynote and Pages files | Q102 · Q105 · ideas 4, 5, 7, 8, 9, 13 |
| F20.3 | Sharing and offline: the program keeps its own copies; the shared iCloud folder carries them; videos over 200 MB download when opened; “Keep on this computer”; status in words | Q103 · Q104 · ideas 1, 2 |
| F20.4 | Search: the one top box; names, kind, date and words inside; results as you type; recent searches; whole Library or this folder | brief · Q110 · idea 10 |
| F20.5 | Opening: preview pane; open in its own app; save a copy; print with “Uncontrolled when printed” | Q109 · ideas 6, 12 |
| F20.6 | Editions: a new edition replaces the file; earlier ones kept, stamped “Superseded”, previewed and brought back; two new editions at once both kept | Q107 · ideas 3, 15, 16 |
| F20.7 | Check by: yellow “Check due” tag; Home tells Manage; owner sets a new date or adds a new edition | Q108 · ideas 4, 5 |
| F20.8 | Stars and the pinned shelf | Q111 |
| F20.9 | Who may do what: Work adds and changes own; Manage changes anyone's; Management views; greyed buttons say why | Q105 · Q114 |
| F20.10 | Archive: archive instead of delete; Manage brings back; delete for good only a mistake within 24 hours, Manage, logged | Q106 |

**Demo approved (9 Dec 2026):** Danny approved all ten parts F20.1–F20.10 with no changes (“I approved all parts on the page”, said in chat; the page store stayed empty). Their “must” lists are now the MD5 Master Checklist in CHECKLIST.md (50 lines).

**Master Checklist approved (9 Dec 2026):** Danny: “Yes, approve”. Stage 5 signed off.

## MD5 — Stage 6 (UI and architecture, 9 Dec 2026)
| # | Question | Options | Answer |
|---|---|---|---|
| Q120 | How are patient photos kept out of the Library? | **A: one tick for photos/videos + name check** · B: name check only · C: a tick per photo | **A** (9 Dec, on the page) |

Screen approved, build plan approved, **GO** (9 Dec, on https://claude.ai/artifact/UmbvzPQKP57c2DUiErtjKT). Q120 adds one line to the Master Checklist (F20.2), now 51 lines.

### 11 Dec 2026, Inventory reports (during Stage 8, MD5) → Workflow B
- Danny: "A Doctor does not need a Witness to Make a Drug controlled, or take out a Controlled drug, or make a controlled drug uncontrolled." / "A Doctor should not need a Witness to take out a drug at all." / "A Doctor should be the highest Authority."
- Danny: "Doctors and nurses want to delete items, no matter how much stock they have. Maybe confirm before delete to prevent accidental delete, but keep it easy."
- Danny: the "Expires in 52 days" pill "looks awful. Very unprofessional." Question: "What does 'Take out' mean?"
- Danny: "Come up with plan, and please do not test and block my screen until later." → B504–B508, questions Q121–Q126.

**Answers (11 Dec 2026, page https://claude.ai/artifact/JnVrCqyiENWEymAseHWUn3, `answers` collection):**
- Q121 = A: "Take out" everywhere (also for ordinary stock, instead of "Dispense").
- Q122 = A: a doctor does every controlled-drug action alone with the PIN (Take out, Receive, Move, Correct, Count). Replaces Q15 for doctors; nurses unchanged.
- Q123 = A: no witness field at all for a doctor.
- Q124 = A: one "Delete item" with one confirm; it can be brought back. Danny's note: "How can it be brought back?"
- Q125 = B: deleting a controlled drug with stock takes it out in the register itself (doctor only, reason and PIN).
- Q126 = A: "52 days left", wider column. Danny's note: "This kind of issue has a name. Can you find the name for it and add a test to the test list" → content overflow (the label spills out of its box and overlaps its neighbour).

### Additional thought, 12 Dec 2026 (Workflow B, 11.0 Inventory)
Danny: change the Medical Suite colour and its main buttons to Cherry Red, the official REACH Medical Suite colour (now teal #0E7490, set by the accent tokens in apps/desktop/src/styles/tokens.css). Not built; waiting for Danny's choice A/B/C on docs/colour/index.html (red also means danger, D9.1/C5). Side effect: REACH-WORDS.md lists Medical Suite as pink; REACH chat to align.

---

# MD9 Medical Dictionary (new part, Workflow A, started 12 Dec 2026, chat 1.0 Dictionary (MD9))

## MD9 — Original brief (verbatim)
**12 Dec 2026, Danny (Stage 1), verbatim:**
> We are building the MD9 Medical Dictionary in here.
>
> It will be an iphone / ipad App. Offline use is important.
> We will put it at minimum into the App stores testflight for testing.
> The Doctor wants a simple iphone app which she opens and can search for different things.
>
> first I will explain what she wants.
> There are 2 kinds of scenarios she will use this app.
> Scenario 1: Patient comes in. Doctor knows what patient has, but doesn't know the Medicine.
> Scenario 2: Patient comes in. Doctor knows what patient has, knows the medicine but doesn't know the dosage.
> This App is like a cheat sheet for her.
> In the App She / the doctor wants to add, edit and delete new Categories, which she sees when she opens the App.
> She than clicks on a Category and a Search within each category comes up. Below the search bar can be the List of things she wrote down within that category.
>
> She started to write a Numbers spreadsheet which I will upload.
> Categories for now are Pathology, ...
> Within the Category she wants to only search names within the first column.
>
> All Categories, columns and rows should be editable, deletable, and more can be added.
>
> Names for the App:
> *MedQuivra
> *MedPocketFolio
> MedFieldIndex
> MedFieldFolio
> MedReadyBook
> *MedFieldNote
> MedJotter
> *MedTrailBook
>
> The * are the ones she like best but which do you think?
>
> The Information I am showing you and you will be working with is her own notes.
> So, in the end if another doctor uses that App, it should not read her categories and so on. Does that make sense?
>
> we can talk UI later, but Cherry Red as base color.

*(Attachment: `MD Dictionary.numbers`, in Danny's Downloads. Her real notes: they stay out of Git, like all real data. Only the structure is written here.)*

## MD9 — What the spreadsheet contains (read 12 Dec 2026, structure only)
Read from the file itself (unpacked a copy; text cells only, so counts are approximate until Stage 2 reads it properly).
- **3 sheets = 3 categories:** `Clinical Condition` (Danny wrote "Pathology"), `Antimicrobials`, `Pain Medicine`.
- **Each category has its own columns**, not one shared set:
  - Clinical Condition: first column the condition; then Treatment, Dosage, Route, Observations, Duration. About 38 condition names, most rows still empty.
  - Antimicrobials: first column the drug; Primary Use, Dosage, Route, Side Effect, Observation. About 20 drugs.
  - Pain Medicine: first column the drug (Medication); Dosage, Route, Side Effect, Observation, Primary Use. 7 drugs.
- Cells hold long free text (several lines, numbered lines, drug combinations). Scenario 1 = look up by condition, read the medicine; Scenario 2 = look up by drug, read the dosage.

## MD9 — Brief confirmed
12 Dec 2026, Danny: "Nothing missing, MedFieldNote". Stage 1 signed off. **Name decided: MedFieldNote** (App Store availability still to be checked at registration).

## MD9 — Points Claude read out of the brief (to be asked in Stage 2, not decided)
1. Her categories and rows live only on her own device. A second doctor installing the app starts empty (or with a blank example). Her data is never inside the app that goes to TestFlight or the App Store.
2. Does the first column of every category serve as the search field? (Her words: "only search names within the first column".)
3. Does she start from her spreadsheet by importing it once, or by typing in again?
4. Is dosage text her own notes only: does the app need a line "personal notes, not medical advice"?
5. Backup: if the phone is lost, are her notes lost? iCloud sync / export / none.
6. TestFlight needs an Apple developer account and a registered app name: which account?
7. Where it sits in REACH: separate app, or later joins the Medical Suite (MD9 in REACH-WORDS, contract with the Library MD5?).
8. Colour: Cherry Red base; UI discussed later (note: red also means danger, see D9.1/C5 and docs/colour/).

## MD9 — Name (Danny asked for an opinion, 12 Dec 2026)
Recommendation: **MedFieldNote**. It says what the app is (her own notes), where it is used (in the field, which is REACH's world) and it is easy to say and to spell. Second choice: MedQuivra (distinctive, easier to get as a free App Store name). Not checked: whether any name is free in the App Store; that is checked when the app is registered.

## MD9 — Q&A (Stage 2, answered by Danny 12 Dec 2026 on the questions page, https://claude.ai/artifact/Ts8PDi4WKSC8GnzACdeA7P)
| # | Question | Answer |
|---|---|---|
| Q1 | Whose notes are inside the app? | **A** Empty app. Her notes exist only on her devices. |
| Q2 | How do her spreadsheet notes get in? | **A** An Import button in the app; she loads her own file (each sheet = a category, first column = name). The same button restores a backup. |
| Q3 | Lost or changed phone? | **A** iCloud sync, private to her Apple ID (iPhone and iPad match). The export file from Q2 is a second copy. |
| Q4 | What does search look at inside a category? | **B** First column (names) by default, plus a switch for "all columns"; matches from other columns say which column. |
| Q5 | Search on the first screen too? | **B** Yes, one search on the first screen across all categories; the category is shown beside each result. |
| Q6 | What does a list line show? | **B** Name plus a short preview line; she picks the preview column per category. |
| Q7 | Personal-notes notice? | **A** Said once: first-start notice and an About page. |
| Q8 | Deleting? | **A** Asks first, then 30 days in "Recently deleted". |
| Q9 | Apple account for TestFlight? | **A** Danny's developer team; the doctor is added as tester. |
| Q10 | Linked to the Medical Suite? | **A** Stands alone: no data between the two. |
| Q11 | What version 1 does not do | **A** Confirmed: no patient data, accounts or server, sharing between doctors, built-in medical content, Android or Mac, languages other than English. |

**Details left for the Stage 5 demos (proposed defaults, Danny sees them there):** does the first-screen search (Q5) have the same "all columns" switch as Q4 (proposed: yes, same switch, same default names-only); what the preview line shows when no preview column is picked (proposed: none); how a preview is cut (proposed: one line with "…").

## MD9 — Connections (every other program, service or file format; become CONTRACTS.md in Stage 6)
1. **Numbers / Excel / CSV files:** import (Q2) and export (Q3). Untrusted input.
2. **iCloud (Apple), private to her Apple ID:** sync between her iPhone and iPad (Q3). No server of ours.
3. **Apple TestFlight and App Store Connect:** how the app reaches testers (Q9).
4. None to REACH Medical Suite, EDP or any other REACH app (Q10).

## MD9 — Which of the 20 security gates apply (Stage 2 statement; Stage 6 shows where each is handled)
No accounts, no server, no network of our own, no AI (answers Q1, Q10, Q11).
- **Apply:** 2 Secrets (nothing in the bundle or repo) · 4 Input (imported files are untrusted: type, size, no formulas run) · 5 Data protection (device file protection, iCloud private database, no plain HTTP) · 6 Safe settings (no sample data or debug in release) · 7 Borrowed parts (file-reading packages checked) · 8 Failing safely (bad file, iCloud offline) · 10 Burglar test (import files, delete and restore) · 15 Spare copy (iCloud plus export; a restore actually tested; 30-day Recently deleted) · 18 Builders' own keys (two-step login on Apple developer account and GitHub; the repo is public, so none of her notes may ever be in it) · 19 Privacy (the App Store privacy label says nothing is collected; she can delete all her data inside the app and export it; no patient data, Q11).
- **Partly:** 1 Access control (no server; her data is private to her Apple ID) · 9 Logging (no server; the app never writes note text into any log) · 11 Traffic limits (no server; caps on import size, query length and result count only) · 20 Fire drill (no forced update; update schedule for the platform and packages).
- **Do not apply (reason):** 3 Login, 12 Robot check, 13 Lost-key, 14 Wristbands (no accounts or sessions) · 16 Pocket-money (no paid cloud calls of ours) · 17 AI (no AI feature). N/A needs Danny's approval at Stage 9; this paragraph is the proposal.

## MD9 — Research decisions (Stage 3, Danny 12 Dec 2026, on the research page https://claude.ai/artifact/VF9ehYwf9AvheM9jjfhxfV; "Done, all proposed"; read back from the page's `research` collection: D1–D6 all = A)
| # | Decision |
|---|---|
| D1 | **Build MedFieldNote** (not Tap Forms first). |
| D2 | The doctor is an **external TestFlight tester by email** (no access to Danny's App Store Connect; Apple reviews the first build). |
| D3 | **TestFlight only for now**; a fresh build before day 90 (about every 60 days). App Store listing is a later decision. |
| D4 | Search starts with **names only**; the switch widens it to all columns. |
| D5 | Every card shows a **"last edited" date**. |
| D6 | Import reads **CSV only, several files at once**. (Excel later if wanted.) |
All 11 take-ideas and 6 avoid-items in RESEARCH.md are accepted with these decisions.

## MD9 — Additional thoughts
- **12 Dec 2026, Danny (Stage 7, F3): "yes, keep a draft"** (MD9-B12, shown with a before/after picture). New criterion F3.7. Paused nothing; part of F3.
- **12 Dec 2026, Danny (Stage 4):** "Sidenote. Only use SVG Icons." Classified tiny (§0.9). **Rule for MedFieldNote: every icon on every screen is an SVG, never an emoji, a text symbol (arrows, chevrons, ticks) or an icon font.** Applied the same day to the three question pages (24 glyphs replaced; checked that none is left in the rendered text). For the app itself this goes into the Stage 6 design rules (`docs/design/LAYOUT-RULES.md`) with a screen-check measure: no emoji or symbol characters in any screen's text. Danny: "All apps" (12 Dec 2026) → added to `~/.claude/DESIGN-RULES.md` as **C6** with a dated lesson.

## MD9 — Feature list (Stage 5, 12 Dec 2026; draft until Danny approves on the demo page)
| ID | Feature | From |
|---|---|---|
| F1 | Categories | her brief |
| F2 | Columns | her brief, Q6 |
| F3 | Rows | her brief |
| F4 | Category screen and search | her brief, Q4, Q6, D4, HIG |
| F5 | Card (one entry in full) | her brief, D5 |
| F6 | Search on the first screen | Q5, D4 |
| F7 | Recently deleted | Q8 |
| F8 | Import | Q2, D6, research |
| F9 | Export | Q2, Q3 |
| F10 | iCloud sync and backup | Q3, research |
| F11 | Notice, About and privacy | Q7, Apple 1.4.1, 5.1 |
| F12 | Settings screen | holds F7–F11 |
| F13 | iPad layout | her brief (iPhone / iPad) |

**Small details settled as proposals inside the criteria (Danny sees them marked `new` on the demo page):** the first-screen search has the same Names | All columns switch, starting on Names (F6.2); with no preview column picked, rows show names only (F2.5); the preview is one line cut with an ellipsis (F4.7).
**Other rules I added that Danny did not state:** the first column is the name column and cannot be deleted or moved (F2.1); two categories cannot share a name (F1.3); search order (F4.2); 5 recent searches (F4.5); no-results button (F4.6); empty columns hidden on the card (F5.1); import preview, name-clash question and a 20 MB limit (F8.3, F8.6, F8.8); export is one CSV per category and dates are not kept in it (F9.1, F9.4); About shows no plan codes such as "MD9" (F11.2, design rule D14.1).
**Still to decide in Stage 6:** the contact email shown in About (Apple asks for an easy way to contact the maker), the device list (smallest and largest iPhone, iPad). (Light and dark appearance was decided 12 Dec 2026, see Additional thoughts.)
- **12 Dec 2026, Danny (Stage 5, while he reviewed the demos):** "Can you add a dark mode?" Classified: not a tiny typo-level change (touches every screen and the colour choices), but it was already an open Stage 6 item and fits inside Stage 5, so it went through the Stage 5 mini-loop instead of a new project. Done: Appearance entry in Settings (F12.4: System, Light, Dark; System is the default and follows the device; each device keeps its own choice), new whole-app criterion A.11 (both appearances meet the contrast rule, photographed and measured in both), and the demo page has Light and Dark buttons under every phone. Colours: in dark the red text is lighter (#FF5A6E, 6.9 to 1 on black) and the red buttons a deeper cherry (#D62F4B, white text 4.8 to 1), because Cherry Red #B3122F is too dark to read on black; both are proposals for Stage 6. Measured on the demo itself: 72 states (36 light, 36 dark), 538 text elements; one miss found (light grey placeholder 4.36 to 1) and fixed (now 5.2 to 1).
- **12 Dec 2026, Danny (Stage 5, on the demo page):** "The Card layout looks good. Only thing I would change is for example the "Primary Use" "Dosage" "Route" "Side effect" can you change the color to Cherry red so it gets highlighted just a little bit. Rest looks good." Tiny change (§0.9): on the card the column names are Cherry Red (light #B3122F; dark #FF5A6E), the text under them stays normal, and the edit form's labels stay grey. Added as criterion F5.7; demo page updated. Danny pressed no Approve buttons yet (the `demos` collection is empty); "Rest looks good" is taken as his view, not as the formal approval, until he confirms.

## MD9 — Stage 5 approval (Danny, 12 Dec 2026)
"Yes, approve all": F1–F13 and the whole-app list (A.1–A.11), 81 feature criteria + 11 whole-app, including F5.7 (card labels in Cherry Red), dark mode (F12.4, A.11) and the 25 rules marked `new`. Master Checklist is in CHECKLIST.md and is **locked** from this date. Approval came in chat, not through the page's buttons (its `demos` collection is empty).

## MD9 — Stage 6 answers (Danny, 12 Dec 2026, in chat: "Done, all proposed. Email address, check in Chart Analyst. Email should be there.")
The page's `stage6` collection is empty, so the answers come from his chat message, not from the page's buttons.
| # | Question | Answer |
|---|---|---|
| 1 | Minimum iOS | **A** iOS 18 or newer. Still to check: the doctor's real iOS version (Settings, General, About). If it is older than 18, the app cannot install and this goes back to Danny. |
| 2 | Contact email in About | **reachflightapps@gmail.com**: the address on Danny's existing support and privacy pages (`danielfuchsnuernberg.github.io`, for E6B and Fuel; its README says "Contact address on all pages"). Chart Analyst's own code holds no email, so the address was taken from that site. |
| 3 | Privacy policy page | **A** a tiny separate public repo (as proposed). **Found afterwards:** Danny already has `danielfuchsnuernberg.github.io` with `/e6b` and `/fuel` pages (`privacy.html`, `support.html`). A `/medfieldnote/` folder there would match his other apps and needs no new repo. Asked Danny to confirm which. |
| 4 | Delete button | **B, Cherry Red for everything (Danny, 12 Dec 2026, confirmed in chat).** Replaces the proposed A. (Earlier text kept:) **OPEN.** Chat said "all proposed" (A), but the page saved **B, Cherry Red for everything** (12 Dec 2026, 05:29). Needs one illustrated question. Page also saved: q1 A, q3 A (separate repo; later replaced by his chat decision, existing site), q5 A, q6 A, q7 A; q2 (email) not answered on the page, address from his chat. Approvals ap_ui and ap_arch pressed OK. |
| 5 | App icon | **A** note with a magnifier on Cherry Red (sketch only; real icon drawn from it). |
| 6 | Real devices | **A** register his iPhone and iPad on the Apple team (steps given in Stage 7, before the F10 sync tests). |
| 7 | App identity | **A** `com.danielfuchs.medfieldnote`, name MedFieldNote (to be reserved in App Store Connect; if taken, back to Danny). |

## MD9 — Stage 6 approval (Danny, 12 Dec 2026)
"Yes, approve both": (1) the look and the structure (Stage 6 page sections 1–4: colours light and dark, type, spacing, the architecture, the data model, connections, security placement, decisions M1–M10); (2) the privacy and support pages go on his existing site, `danielfuchsnuernberg.github.io/medfieldnote/` (`privacy.html`, `support.html`), the same pattern as `/e6b` and `/fuel`, not in a new repo. Pushing to that site's repo needs a separate yes from Danny when the pages are ready.

**12 Dec 2026, Danny confirmed in chat:** question 2 (contact email) = `reachflightapps@gmail.com`; question 4 = B, Cherry Red for everything.

## MD9 F1: open points for later features (found by the fresh checker, 12 Dec 2026)
- **Deleted names can be used again** (add "Pain" after deleting "Pain"). When F7 (Recently deleted) restores the old "Pain" there will be two. Proposal for F7: restore renames the second to "Pain (2)" (the same rule as after a sync). To confirm with Danny when F7 is shown.
- The delete question will mention the 30 days and Recently deleted only when F7 exists.
- Rename keeping columns and rows, and row counts "1 row" and after adds/deletes, can only be proven in the app once F2 (columns) and F3 (rows) exist; the unit tests cover the data side now.
- Wrapped long names get automatic hyphens (sev 1, left as is).

**12 Dec 2026 (Danny):** the doctor's iPhone meets the iOS 18 minimum. The tester's details are kept outside this public repo.
