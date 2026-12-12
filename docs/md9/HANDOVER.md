# HANDOVER: MD9 MedFieldNote (Medical Dictionary), written 12 Dec 2026, end of chat 3.0 Dictionary (MD9)

**Stage:** [Stage 7: Execution: F1 and F2 built and checked]. Stages 1 to 6 signed off. Master Checklist is locked (CHECKLIST.md, section "MD9 MedFieldNote").

## Done in chat 3.0
Column name field rebuilt (`DesignSystem/NameField.swift`, `Features/ColumnsView.swift`, `FieldNoteCore/Validation.swift` `oneLine`). Fixed MD9-B1, B2 and B8 (lost letters, found by the checker). F2.6 passed a fresh checker by real keys and paste: 9 long names exact, Return/Done 13 of 13, paste 6 of 6. F2: 4 of 6 lines ✅; F2.2 and F2.4 wait for later features. Tests: 19 + 3 package, 16 app, 13 screen, 0 failures. Committed and pushed 12 Dec (Danny asked). Not tried: survival after restart for this field, fast typing on the on-screen keyboard, drag-and-drop; no real device.

## Next step: F3 Rows (its own chat)
If a later name or text field needs Return/paste handling, reuse `NameField`; never write text back into a UIKit field that is being typed in (MD9-B8). The screen tests did not catch B8, so the checker must type with real keys.

## Other open items
- Minor bugs MD9-B4 to B7, B9, B10 and two F1 screen remarks: BUGS.md.
- Before release (security gate 6): the test launch arguments (`-uitest…`, `-selftest`) need checking that a release build ignores them.
- F1.4 and F1.6 can be completed after F3; F1.5 needs a real device. VoiceOver never observed.
- A deleted name can be re-added; restore proposal "Name (2)" (PLAN.md "MD9 F1: open points").

## Apple steps (Danny's release sheet, https://claude.ai/artifact/E85YhZHPcuXDzy6P9qnBgw)
Done up to B3 as he reports it. Checked from the downloaded profile: "MedFieldNote App Store", team AT2R24XRL4, the right app ID and iCloud container, production push, expires 12 Oct 2027. Device registration (iPhone 13 mini and iPad mini; identifiers are kept out of this public repo) cannot be confirmed from it; needed before F10. Next sheet section: C, once there is a build to test (app icon and iCloud first). The privacy and support pages entered in B2 are not written or online yet; pushing them needs Danny's yes.

## Good to know
Run everything: `apps/fieldnote/init.sh`; own build folder, never Xcode's DerivedData. Test launch arguments: `-uitest`, `-uitest-persist`, `-uitest-reset`, `-uitest-seed N`, `-uitest-sample`, `-uitest-long`, `-uitest-columns`, `-selftest`. Made-up data only. Commit only when Danny asks; the Inventory chat edits the same shared documents. Release steps master: `~/.claude/APPLE-RELEASE-STEPS.md`. The tester's details are kept outside this public repo.

## Start prompt (paste into the new chat)
```
Project: medical-suite, MD9 MedFieldNote (chat 4.0 Dictionary (MD9)).
Read docs/md9/HANDOVER.md and the MD9 section of CHECKLIST.md and BUGS.md.
Stage 7, F3 Rows.
```
