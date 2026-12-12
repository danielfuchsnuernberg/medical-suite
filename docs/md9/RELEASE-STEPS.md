# MedFieldNote: release walkthrough (filled in, 12 Dec 2026)

**Clickable page with links, one box per step:** https://claude.ai/artifact/E85YhZHPcuXDzy6P9qnBgw (source `docs/md9/release-steps.html`).

Master steps with every menu: `~/.claude/APPLE-RELEASE-STEPS.md`. This page is the same list with MedFieldNote's own values. All clicks in Apple's tools are Danny's.

| Item | Value |
|---|---|
| App name | MedFieldNote (reserve in App Store Connect; if taken, back to Danny) |
| Bundle ID | `com.danielfuchs.medfieldnote` (explicit) |
| iCloud container | `iCloud.com.danielfuchs.medfieldnote` |
| Capabilities on the App ID | iCloud (CloudKit), Push Notifications |
| SKU | `medfieldnote` |
| Team ID | `AT2R24XRL4` |
| Minimum iOS | 18 (doctor's real version still to be checked) |
| Privacy label | Data Not Collected |
| Privacy policy URL | `https://danielfuchsnuernberg.github.io/medfieldnote/privacy.html` (page not written yet; push needs Danny's yes) |
| Support URL | `https://danielfuchsnuernberg.github.io/medfieldnote/support.html` |
| Feedback and contact email | `reachflightapps@gmail.com` |
| First version / build | 1.0 (1); raise the build number before every upload |
| Testers | Danny (internal), the doctor (external, needs her Apple ID email) |
| Distribute with | **App Store Connect** (never "TestFlight Internal Testing Only") |

## What Danny does, and when
1. **Before the sync tests (F10), in the developer portal:** A1 (App ID with iCloud and Push), A2 (iCloud container), A3 (register his iPhone and iPad: UDIDs from Xcode, Window, Devices and Simulators), A4 (profile "MedFieldNote App Store").
2. **Before the first upload, in App Store Connect:** B1 (New App), B2 (privacy answers and the two URLs), B3 (Test Information).
3. **Each upload, in Xcode:** section C of the master. Claude says the version and build number first.
4. **Doctor:** section D, outside tester. Needs her Apple ID email and Beta App Review for the first build.
5. **Every 60 days** while she uses it: a fresh build (builds expire after 90 days).

Claude gives this again, with the exact clicks, right before step 1, step 2 and each upload.
