# HANDOVER: MD9 MedFieldNote (Medical Dictionary), written 12 Dec 2026, end of chat 5.0 Dictionary (MD9)

**Stage:** [Stage 7: Execution: F1 to F4 built and checked]. Stages 1 to 6 signed off. Master Checklist is locked (CHECKLIST.md, section "MD9 MedFieldNote").

## Done in chat 5.0
F4 Category screen and search: `Features/RowsView.swift`, `DesignSystem/ScopeSwitch.swift` (new), `Model/RecentSearches.swift` (new), `FieldNoteCore/Search.swift`, two colour tokens in `Theme.swift`, test seeds `-uitest-search` and `-uitest-many N`. Fresh checker (Opus, iPhone Air simulator, real keys, 3 rounds): F4.1 to F4.7 and F4.9 passed; F4.8 and F4.10 need a real device. Found and fixed: title lost after a search (B20), button behind the keyboard at the largest text (B21), long search cut without "…" (B22). Tests: 23 logic, 28 app, 27 screen, 0 failures. Committed and pushed 12 Dec (Danny said yes).

## Waiting for Danny
1. MD9-B23: with All columns on, the bar still says "Search names" (that is what F4.1 asks). Keep, or change the words on All columns (changes a locked criterion)? Proposed: "Search all columns".

## Next step: F5 Card (its own chat)
A tap on a row still opens the edit form (`RowsView.rowButton`); F5 puts the card in between, with Edit at the top right. F5.6 wants the same scroll place and search text on Back: do not change the list's `.id(searching)` without re-testing B20. A search is remembered when a result is opened (`remember`), keep that when the card opens. Never write text back into a UIKit field that is being typed in (MD9-B8); do not rely on `.onChange` to save what is typed (MD9-B16). The checker must type with real keys.

## Other open items
- Minor bugs MD9-B4 to B7, B9, B10, B13, B14, B18, B19, B23 to B25, the one-off freeze B15 to watch, and two F1 screen remarks: BUGS.md.
- The list is read when the screen opens and after an edit. At F10 (iCloud) it must also be re-read when changes arrive from the other device.
- At F7: clear recent searches of a category that is removed for good (B24).
- Before release (security gate 6): the test launch arguments (`-uitest…`, `-selftest`) need checking that a release build ignores them.
- F1.5 needs a real device. VoiceOver never observed.
- A deleted name can be re-added; restore proposal "Name (2)" (PLAN.md "MD9 F1: open points").

## Apple steps (Danny's release sheet, https://claude.ai/artifact/E85YhZHPcuXDzy6P9qnBgw)
Done up to B3 as he reports it. Checked from the downloaded profile: "MedFieldNote App Store", team AT2R24XRL4, the right app ID and iCloud container, production push, expires 12 Oct 2027. Device registration (iPhone 13 mini and iPad mini; identifiers are kept out of this public repo) cannot be confirmed from it; needed before F10. Next sheet section: C, once there is a build to test (app icon and iCloud first). The privacy and support pages entered in B2 are not written or online yet; pushing them needs Danny's yes.

## Good to know
Run everything: `apps/fieldnote/init.sh`; own build folder, never Xcode's DerivedData. Test launch arguments: `-uitest-search`, `-uitest-many N`, `-uitest`, `-uitest-persist`, `-uitest-reset`, `-uitest-seed N`, `-uitest-sample`, `-uitest-long`, `-uitest-columns`, `-selftest`. Made-up data only. Commit only when Danny asks; the Inventory chat edits the same shared documents. Release steps master: `~/.claude/APPLE-RELEASE-STEPS.md`. The tester's details are kept outside this public repo.

## Start prompt (paste into the new chat)
```
Project: medical-suite, MD9 MedFieldNote (chat 6.0 Dictionary (MD9)).
Read docs/md9/HANDOVER.md and the MD9 section of CHECKLIST.md and BUGS.md.
Stage 7, F5 Card.
```
