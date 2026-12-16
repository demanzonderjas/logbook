#!/bin/bash
# Release helpers: build the iOS app for TestFlight and for this Mac, and check the web deploy.
#
#   scripts/release.sh bump        bump CURRENT_PROJECT_VERSION, print the new build number
#   scripts/release.sh sync        copy the web files into the iOS project (npm run ios:sync)
#   scripts/release.sh mac         build "Designed for iPad" and install it as /Applications/Logbook.app
#   scripts/release.sh testflight  archive a Release build and upload it to App Store Connect
#   scripts/release.sh web         wait until logbook.puzzel.org serves the committed app.js
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
IOS="$ROOT/ios/App"
PBX="$IOS/App.xcodeproj/project.pbxproj"
BUILD="$IOS/build"
MAC_APP="/Applications/Logbook.app"
SITE="https://logbook.puzzel.org"

quiet_xcodebuild() {
  # xcodebuild is very chatty; keep errors and the final verdict.
  local log="$BUILD/$1.log"; shift
  mkdir -p "$BUILD"
  if xcodebuild "$@" >"$log" 2>&1; then
    grep -E '^\*\* .* SUCCEEDED' "$log" | tail -1
  else
    grep -E ': error:|^error:|\*\* .* FAILED' "$log" | cut -c1-400 | tail -20
    echo "Full log: $log" >&2
    return 1
  fi
}

case "${1:-}" in
  bump)
    current=$(grep -m1 -o 'CURRENT_PROJECT_VERSION = [0-9]*' "$PBX" | grep -o '[0-9]*$')
    next=$((current + 1))
    sed -i '' "s/CURRENT_PROJECT_VERSION = $current;/CURRENT_PROJECT_VERSION = $next;/g" "$PBX"
    echo "$next"
    ;;

  sync)
    cd "$ROOT" && npm run --silent ios:sync >/dev/null && echo "iOS project synced with web files"
    ;;

  mac)
    quiet_xcodebuild mac -project "$IOS/App.xcodeproj" -scheme App -configuration Debug \
      -destination 'platform=macOS,arch=arm64,variant=Designed for iPad' \
      -derivedDataPath "$BUILD/mac-dd" -allowProvisioningUpdates build
    # Quit the running copy before replacing it.
    osascript -e 'tell application id "org.puzzel.logbook" to quit' 2>/dev/null || true
    for _ in 1 2 3 4 5; do pgrep -f 'Wrapper/App.app/App' >/dev/null || break; sleep 1; done
    pkill -f 'Wrapper/App.app/App' 2>/dev/null || true
    # macOS runs iPad apps from a wrapper bundle; opening App.app directly fails.
    rm -rf "$MAC_APP"
    mkdir -p "$MAC_APP/Wrapper"
    cp -R "$BUILD/mac-dd/Build/Products/Debug-iphoneos/App.app" "$MAC_APP/Wrapper/"
    ln -s Wrapper/App.app "$MAC_APP/WrappedBundle"
    open "$MAC_APP"
    echo "Installed and opened $MAC_APP"
    ;;

  testflight)
    rm -rf "$BUILD/Logbook.xcarchive" "$BUILD/export"
    quiet_xcodebuild archive -project "$IOS/App.xcodeproj" -scheme App -configuration Release \
      -destination 'generic/platform=iOS' -archivePath "$BUILD/Logbook.xcarchive" \
      -allowProvisioningUpdates archive
    quiet_xcodebuild upload -exportArchive -archivePath "$BUILD/Logbook.xcarchive" \
      -exportOptionsPlist "$IOS/ExportOptions.plist" -exportPath "$BUILD/export" \
      -allowProvisioningUpdates
    echo "Uploaded build $(grep -m1 -o 'CURRENT_PROJECT_VERSION = [0-9]*' "$PBX" | grep -o '[0-9]*$') to App Store Connect"
    ;;

  web)
    want=$(git -C "$ROOT" show HEAD:app.js | shasum | cut -d' ' -f1)
    for i in $(seq 1 30); do
      got=$(curl -fsS -H 'Cache-Control: no-cache' "$SITE/app.js?v=$(date +%s)" | shasum | cut -d' ' -f1 || true)
      if [ "$got" = "$want" ]; then echo "$SITE serves the committed app.js"; exit 0; fi
      sleep 10
    done
    echo "After 5 minutes $SITE still serves a different app.js" >&2
    exit 1
    ;;

  *)
    sed -n '2,9p' "$0"; exit 2
    ;;
esac
