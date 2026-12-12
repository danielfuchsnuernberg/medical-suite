# HANDOVER: MD9 MedFieldNote (Medical Dictionary), written 12 Dec 2026, end of chat 4.0 Dictionary (MD9)

**Stage:** [Stage 7: Execution: F1, F2 and F3 built and checked]. Stages 1 to 6 signed off. Master Checklist is locked (CHECKLIST.md, section "MD9 MedFieldNote").

## Done in chat 4.0
F3 Rows: `Model/DraftStore.swift`, `Model/RowStore.swift`, `DesignSystem/LongTextField.swift`, `Features/EditRowView.swift`, `Features/RowsView.swift`. Fresh checker (Opus, own simulator, real keys and own screen tests): F3.1, F3.3, F3.5, F3.6 passed; F3.2 and F3.4 wait for F9 and F7; F1.4 and F1.6 now pass. After the check: hyphens in long words removed (MD9-B11, seen by the builder only). Danny then asked for a draft of unsaved text (F3.7): built and checked; the first version missed typed characters (MD9-B16), fixed. Tests: 19 package, 25 app, 18 screen, 0 failures. F3 committed and pushed 12 Dec (Danny asked); F1 and F2 by chat 3.0 (commit c5d29a8).

## Waiting for Danny
Nothing.

## Next step: F4 Category screen and search (its own chat)
`RowsView.swift` still has the skeleton's search (names only, prompt "Search <category> by name"; F4.1 wants "Search names"). Tapping a row opens the edit form; F5 puts the card in between. Never write text back into a UIKit field that is being typed in (MD9-B8), and do not rely on `.onChange` to save what is typed (MD9-B16). The checker must type with real keys. At F10, decide MD9-B19 (draft against a newer synced row).

## Other open items
- Minor bugs MD9-B4 to B7, B9, B10, B13, B14, B18, B19, the one-off freeze B15 to watch, and two F1 screen remarks: BUGS.md.
- Before release (security gate 6): the test launch arguments (`-uitest…`, `-selftest`) need checking that a release build ignores them.
- F1.5 needs a real device. VoiceOver never observed.
- A deleted name can be re-added; restore proposal "Name (2)" (PLAN.md "MD9 F1: open points").

## Apple steps (Danny's release sheet, https://claude.ai/artifact/E85YhZHPcuXDzy6P9qnBgw)
Done up to B3 as he reports it. Checked from the downloaded profile: "MedFieldNote App Store", team AT2R24XRL4, the right app ID and iCloud container, production push, expires 12 Oct 2027. Device registration (iPhone 13 mini and iPad mini; identifiers are kept out of this public repo) cannot be confirmed from it; needed before F10. Next sheet section: C, once there is a build to test (app icon and iCloud first). The privacy and support pages entered in B2 are not written or online yet; pushing them needs Danny's yes.

## Good to know
Run everything: `apps/fieldnote/init.sh`; own build folder, never Xcode's DerivedData. Test launch arguments: `-uitest`, `-uitest-persist`, `-uitest-reset`, `-uitest-seed N`, `-uitest-sample`, `-uitest-long`, `-uitest-columns`, `-selftest`. Made-up data only. Commit only when Danny asks; the Inventory chat edits the same shared documents. Release steps master: `~/.claude/APPLE-RELEASE-STEPS.md`. The tester's details are kept outside this public repo.

## Start prompt (paste into the new chat)
```
Project: medical-suite, MD9 MedFieldNote (chat 5.0 Dictionary (MD9)).
Read docs/md9/HANDOVER.md and the MD9 section of CHECKLIST.md and BUGS.md.
Stage 7, F4 Category screen and search.
```
