# HANDOVER: MD9 MedFieldNote (Medical Dictionary), written 12 Dec 2026, end of chat 7.0 Dictionary (MD9)

**Stage:** [Stage 7: Execution: F1 to F6 built and checked]. Stages 1 to 6 signed off. Master Checklist is locked (CHECKLIST.md, section "MD9 MedFieldNote").

## Done in chat 7.0
F6 Search on the first screen: `Features/CategoriesView.swift`, `Features/SearchParts.swift` (new, shared with the category search). Fresh checker (Opus, iPhone 17e simulator, real keys): F6.1 to F6.5 passed; its one serious find (MD9-B31) fixed afterwards. Tests: Smoke check and 25 logic tests passed; full scheme run on the iPhone 17 Pro simulator 69 passed, 0 failed (13 Dec). On the iPhone 17e one older screen test fails (MD9-B36, also on the F5 version).

## Choices Claude made that Danny can change
- The switch shows once the search bar is tapped, not on the resting first screen (as in the demo).
- First-screen searches are not kept as recent searches (F6 does not ask for it).

## Waiting for Danny
Nothing.

## Next step: F7 Recently deleted (its own chat)
Read F7.1 to F7.6 in CHECKLIST.md. Clear the recent searches of a category removed for good (MD9-B24). The first-screen search re-reads when categories change (B31); a restore must do the same for rows.

## Other open items
- Minor bugs MD9-B4 to B7, B9, B10, B13, B14, B18, B19, B24, B25, B28, B29, B33, B34, B35, B36 (a screen test), the one-off freeze B15 to watch, and two F1 screen remarks: BUGS.md.
- The category screen reads its list when it opens and after an edit; the first screen when a search starts, on coming back and when categories change. At F10 (iCloud) both must also re-read when changes arrive from the other device.
- Before release (security gate 6): the test launch arguments (`-uitest…`, `-selftest`) need checking that a release build ignores them.
- F1.5 needs a real device. VoiceOver never observed.
- A deleted name can be re-added; restore proposal "Name (2)" (PLAN.md "MD9 F1: open points").

## Apple steps (Danny's release sheet, https://claude.ai/artifact/E85YhZHPcuXDzy6P9qnBgw)
Done up to B3 as he reports it. Checked from the downloaded profile: "MedFieldNote App Store", team AT2R24XRL4, the right app ID and iCloud container, production push, expires 12 Oct 2027. Device registration (iPhone 13 mini and iPad mini; identifiers are kept out of this public repo) cannot be confirmed from it; needed before F10. Next sheet section: C, once there is a build to test (app icon and iCloud first). The privacy and support pages entered in B2 are not written or online yet; pushing them needs Danny's yes.

## Good to know
Run everything: `apps/fieldnote/init.sh`; own build folder, never Xcode's DerivedData. Test launch arguments: `-uitest-search`, `-uitest-second`, `-uitest-many N`, `-uitest`, `-uitest-persist`, `-uitest-reset`, `-uitest-seed N`, `-uitest-sample`, `-uitest-long`, `-uitest-columns`, `-selftest`. Made-up data only. Commit only when Danny asks; the Inventory chat edits the same shared documents. Other chats use the simulators too: take a free one. Release steps master: `~/.claude/APPLE-RELEASE-STEPS.md`. The tester's details are kept outside this public repo.

## Start prompt (paste into the new chat)
```
Project: medical-suite, MD9 MedFieldNote (chat 8.0 Dictionary (MD9)).
Read docs/md9/HANDOVER.md and the MD9 section of CHECKLIST.md and BUGS.md.
Stage 7, F7 Recently deleted.
```
