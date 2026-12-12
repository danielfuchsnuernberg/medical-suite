#!/bin/bash
# MedFieldNote: tests, builds, launches in the simulator and checks the skeleton round trip.
# Uses its own build folder, never Xcode's DerivedData (Danny may be running the app there).
set -euo pipefail
cd "$(dirname "$0")"
DD="${TMPDIR:-/tmp}/medfieldnote-dd"
DEVICE="${1:-iPhone 17 Pro}"

echo "1/4 FieldNoteCore tests"
(cd Packages/FieldNoteCore && swift test 2>&1 | grep -E "Executed [0-9]+ tests" | tail -1)

echo "2/4 Build ($DEVICE)"
UDID=$(xcrun simctl list devices available | grep -F "$DEVICE (" | head -1 | sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/')
[ -n "$UDID" ] || { echo "No simulator called $DEVICE"; exit 1; }
xcodebuild -project MedFieldNote.xcodeproj -scheme MedFieldNote -configuration Debug \
  -destination "id=$UDID" -derivedDataPath "$DD" CODE_SIGNING_ALLOWED=NO build 2>&1 | grep -E "error:|BUILD" || true
[ -d "$DD/Build/Products/Debug-iphonesimulator/MedFieldNote.app" ] || { echo "Build failed"; exit 1; }

echo "3/4 Launch"
xcrun simctl boot "$UDID" 2>/dev/null || true
xcrun simctl bootstatus "$UDID" -b >/dev/null
xcrun simctl install "$UDID" "$DD/Build/Products/Debug-iphonesimulator/MedFieldNote.app"
APPDATA=$(xcrun simctl get_app_container "$UDID" com.danielfuchs.medfieldnote data)
rm -f "$APPDATA/Documents/selftest.txt"
xcrun simctl launch --terminate-running-process "$UDID" com.danielfuchs.medfieldnote -selftest >/dev/null
for i in 1 2 3 4 5 6 7 8 9 10; do [ -f "$APPDATA/Documents/selftest.txt" ] && break; sleep 1; done
OUT=$(cat "$APPDATA/Documents/selftest.txt" 2>/dev/null || true)

echo "4/4 Smoke check"
[ -n "$OUT" ] || { echo "No self-test result"; exit 1; }
echo "$OUT"
echo "$OUT" | grep -q "Round trip OK" && echo "SMOKE CHECK PASSED" || { echo "SMOKE CHECK FAILED"; exit 1; }
