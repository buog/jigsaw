#!/bin/sh
# Makes a new version of Jigsaw and puts it in the website's folder: the Jigsaw.dmg people download, and the update that
# the Jigsaw they already have installs. Commit and push it to publish. First raise the version:
#   npm version minor --no-git-tag-version -w @jigsaw/desktop
#
# Needs a "Developer ID Application" certificate in the keychain, the key that signs updates in ~/.tauri/jigsaw.key, and
# the sign-in for Apple's check, saved once with:
#   xcrun notarytool store-credentials jigsaw
set -e
cd "$(dirname "$0")/.."

version=$(node -p 'require("./package.json").version')
site=../marketing/public
macos=src-tauri/target/release/bundle/macos
if grep -qs "\"version\": \"$version\"" "$site/update.json"; then
  echo "Version $version is already out. Raise the version first." && exit 1
fi

export CI=true
export APPLE_SIGNING_IDENTITY="${APPLE_SIGNING_IDENTITY:-Developer ID Application}"
# Leaves the name of whoever builds it out of the app.
export RUSTFLAGS="--remap-path-prefix=$HOME=~"
npx tauri build --bundles app,dmg

# Apple's check covers the app inside too. Stapling fails if Apple turned it down.
dmg="src-tauri/target/release/bundle/dmg/Jigsaw_${version}_aarch64.dmg"
xcrun notarytool submit "$dmg" --keychain-profile "${NOTARY_PROFILE:-jigsaw}" --wait
xcrun stapler staple "$dmg"
xcrun stapler staple "$macos/Jigsaw.app"
spctl --assess --type open --context context:primary-signature --verbose "$dmg"

COPYFILE_DISABLE=1 tar -czf "$macos/Jigsaw.app.tar.gz" -C "$macos" Jigsaw.app
npx tauri signer sign --private-key-path "${UPDATE_KEY:-$HOME/.tauri/jigsaw.key}" --password "" "$macos/Jigsaw.app.tar.gz"

cp "$dmg" "$site/Jigsaw.dmg"
cp "$macos/Jigsaw.app.tar.gz" "$site/Jigsaw.app.tar.gz"
cat > "$site/update.json" <<END
{
  "version": "$version",
  "platforms": {
    "darwin-aarch64": {
      "url": "https://getjigsaw.vercel.app/Jigsaw.app.tar.gz",
      "signature": "$(cat "$macos/Jigsaw.app.tar.gz.sig")"
    }
  }
}
END
echo "Jigsaw $version is ready in marketing/public. Commit and push it to publish."
