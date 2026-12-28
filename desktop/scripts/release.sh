#!/bin/sh
# Builds the Jigsaw.dmg that people download: signed, and checked by Apple, so that their Mac opens it without a warning.
# Needs a "Developer ID Application" certificate in the keychain, and the sign-in for Apple's check, saved once with:
#   xcrun notarytool store-credentials jigsaw
set -e
cd "$(dirname "$0")/.."

export CI=true
export APPLE_SIGNING_IDENTITY="${APPLE_SIGNING_IDENTITY:-Developer ID Application}"
# Leaves the name of whoever builds it out of the app.
export RUSTFLAGS="--remap-path-prefix=$HOME=~"
npx tauri build --bundles app,dmg

dmg=$(ls -t src-tauri/target/release/bundle/dmg/Jigsaw_*.dmg | head -1)
xcrun notarytool submit "$dmg" --keychain-profile "${NOTARY_PROFILE:-jigsaw}" --wait
# Fails if Apple turned it down.
xcrun stapler staple "$dmg"
spctl --assess --type open --context context:primary-signature --verbose "$dmg"
echo "Ready: desktop/$dmg"
