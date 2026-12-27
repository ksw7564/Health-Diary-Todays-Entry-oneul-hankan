#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
android="$root/android"
sdk="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}"
: "${sdk:?ANDROID_SDK_ROOT or ANDROID_HOME must point to an SDK}"
: "${ANDROID_SIGNING_KEYSTORE:?test signing keystore required (not in Git)}"
: "${ANDROID_SIGNING_STORE_PASS:?test signing password required in environment}"
alias="${ANDROID_SIGNING_ALIAS:-oneul-pilot}"
platform="$sdk/platforms/android-35/android.jar"
tools="$sdk/build-tools/35.0.0"
work="$android/build"
mkdir -p "$work/assets" "$work/classes" "$work/dex"
# Use a distinct pilot package so old distribution and Studio apps remain intact.
version="$(python3 -c 'import sys,xml.etree.ElementTree as E; print(E.parse(sys.argv[1]).getroot().get("{http://schemas.android.com/apk/res/android}versionName"))' "$android/app/src/main/AndroidManifest.xml")"
output="$work/oneul-hankan-$version.apk"
python3 - "$android/app/src/main/AndroidManifest.xml" "$work/pilot-manifest.xml" "$android/app/src/main/res" "$work/pilot-res" <<'PYBUILD'
from pathlib import Path
import shutil, sys
src, dest, resources, out = map(Path, sys.argv[1:])
text = src.read_text()
assert 'package="com.ksw7564.oneulhankan.test"' in text
dest.write_text(text.replace('package="com.ksw7564.oneulhankan.test"', 'package="com.ksw7564.oneulhankan.test.pilot"'))
shutil.copytree(resources, out, dirs_exist_ok=True)
p = out / "values/strings.xml"
p.write_text(p.read_text().replace(">오늘한칸<", ">오늘한칸 테스트<"))
PYBUILD
rm -rf "$work/classes" "$work/dex";mkdir -p "$work/classes" "$work/dex"
python3 "$android/scripts/prepare_assets.py" "$root/dist" "$work/assets/web"
node --check "$work/assets/web/app.js"
"$tools/aapt2" compile --dir "$work/pilot-res" -o "$work/resources.zip"
"$tools/aapt2" link -o "$work/base.apk" -I "$platform" --manifest "$work/pilot-manifest.xml" -A "$work/assets" "$work/resources.zip"
if command -v javac >/dev/null; then
 javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$platform" -d "$work/classes" "$android/app/src/main/java/com/ksw7564/oneulhankan/test/MainActivity.java"
else
 : "${ECJ_JAR:?javac unavailable; set ECJ_JAR to Eclipse compiler jar}"
 java -jar "$ECJ_JAR" -encoding UTF-8 -source 1.8 -target 1.8 -bootclasspath "$platform" -d "$work/classes" "$android/app/src/main/java/com/ksw7564/oneulhankan/test/MainActivity.java"
fi
rm -f "$work/classes.jar"
(cd "$work/classes" && zip -qr "$work/classes.jar" .)
"$tools/d8" --lib "$platform" --min-api 26 --output "$work/dex" "$work/classes.jar"
cp "$work/base.apk" "$work/unsigned.apk"
zip -qj "$work/unsigned.apk" "$work/dex/classes.dex"
"$tools/zipalign" -f 4 "$work/unsigned.apk" "$work/aligned.apk"
"$tools/apksigner" sign --ks "$ANDROID_SIGNING_KEYSTORE" --ks-key-alias "$alias" --ks-pass env:ANDROID_SIGNING_STORE_PASS --key-pass env:ANDROID_SIGNING_STORE_PASS --out "$output" "$work/aligned.apk"
"$tools/apksigner" verify --verbose --print-certs "$output"
"$tools/zipalign" -c 4 "$output"
"$tools/aapt2" dump badging "$output" | sed -n '1,30p'
sha256sum "$output"
