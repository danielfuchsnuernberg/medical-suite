# HANDOVER: MD9 MedFieldNote (Medical Dictionary), written 12 Dec 2026, end of chat 6.0 Dictionary (MD9)

**Stage:** [Stage 7: Execution: F1 to F5 built and checked]. Stages 1 to 6 signed off. Master Checklist is locked (CHECKLIST.md, section "MD9 MedFieldNote").

## Done in chat 6.0
F5 Card: `Features/CardView.swift` (new), `DesignSystem/ReadingText.swift` (new), `FieldNoteCore/DayText.swift` (new), `Features/RowsView.swift` (a tap opens the card). Fresh checker (Opus, iPhone Air simulator, real keys): F5.1 to F5.4, F5.6, F5.7 passed; F5.5 needs her phone. Tests: 25 logic; full scheme run 61 passed, 0 failed; smoke check passed. Committed and pushed 12 Dec (Danny said yes).

## Waiting for Danny
Nothing.

## Next step: F6 Search on the first screen (its own chat)
One search bar on the first screen over all categories, same Names | All columns switch, each result with its category; a tap opens `CardView(category:row:)`, Back returns to the results (F6.1 to F6.5). Reuse `search` in FieldNoteCore and `ScopeSwitch`. Re-read MD9-B20 before touching a searchable list. Never write text back into a UIKit field that is being typed in (MD9-B8); do not rely on `.onChange` to save what is typed (MD9-B16). The checker must type with real keys.

## Other open items
- Minor bugs MD9-B4 to B7, B9, B10, B13, B14, B18, B19, B24, B25, B28, B29, the one-off freeze B15 to watch, and two F1 screen remarks: BUGS.md.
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
Project: medical-suite, MD9 MedFieldNote (chat 7.0 Dictionary (MD9)).
Read docs/md9/HANDOVER.md and the MD9 section of CHECKLIST.md and BUGS.md.
Stage 7, F6 Search on the first screen.
```
