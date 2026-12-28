#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
android="$root/android"
sdk="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}"
: "${sdk:?ANDROID_SDK_ROOT or ANDROID_HOME must point to an SDK}"
: "${ANDROID_SIGNING_KEYSTORE:?test signing keystore required (not in Git)}"
: "${ANDROID_SIGNING_STORE_PASS:?test signing password required in environment}"
alias="${ANDROID_SIGNING_ALIAS:-oneul-pilot}"
properties="$android/build-versions.properties"
prop() { awk -F= -v key="$1" '$1 == key { print substr($0, index($0,"=")+1); exit }' "$properties"; }
platform="$sdk/platforms/android-$(prop compileSdk)/android.jar"
tools="$sdk/build-tools/$(prop buildToolsVersion)"
min_sdk="$(prop minSdk)"
test -f "$platform" && test -x "$tools/aapt2" || {
  echo "Install Android SDK Platform $(prop compileSdk) and Build-Tools $(prop buildToolsVersion)." >&2; exit 1;
}
work="$android/build"
mkdir -p "$work/assets" "$work/classes" "$work/dex"
# Use a distinct pilot package so old distribution and Studio apps remain intact.
version="$(prop versionName)-test"
output="$work/oneul-hankan-$version.apk"
python3 - "$android/app/src/main/AndroidManifest.xml" "$work/pilot-manifest.xml" "$android/app/src/main/res" "$work/pilot-res" "$properties" <<'PYBUILD'
from pathlib import Path
import shutil, sys, xml.etree.ElementTree as ET
src, dest, resources, out, properties = map(Path, sys.argv[1:])
props = dict(line.strip().split("=", 1) for line in properties.read_text().splitlines() if line.strip() and not line.lstrip().startswith("#"))
ns = "http://schemas.android.com/apk/res/android"
ET.register_namespace("android", ns)
manifest = ET.parse(src)
root = manifest.getroot()
root.set("package", props["pilotApplicationId"])
root.set(f"{{{ns}}}versionCode", props["versionCode"])
root.set(f"{{{ns}}}versionName", props["versionName"] + "-test")
root.insert(0, ET.Element("uses-sdk", {f"{{{ns}}}minSdkVersion": props["minSdk"], f"{{{ns}}}targetSdkVersion": props["targetSdk"]}))
manifest.write(dest, encoding="utf-8", xml_declaration=True)
shutil.copytree(resources, out, dirs_exist_ok=True)
p = out / "values/strings.xml"
p.write_text(p.read_text().replace(">오늘한칸<", ">오늘한칸 테스트<"))
PYBUILD
rm -rf "$work/classes" "$work/dex" "$work/generated";mkdir -p "$work/classes" "$work/dex" "$work/generated"
python3 "$android/scripts/prepare_assets.py" "$root/dist" "$work/assets/web"
node --check "$work/assets/web/app.js"
"$tools/aapt2" compile --dir "$work/pilot-res" -o "$work/resources.zip"
"$tools/aapt2" link -o "$work/base.apk" -I "$platform" --manifest "$work/pilot-manifest.xml" --java "$work/generated" --custom-package com.ksw7564.oneulhankan.test -A "$work/assets" "$work/resources.zip"
mapfile -t java_sources < <(find "$android/app/src/main/java" "$work/generated" -type f -name "*.java" | sort)
if command -v javac >/dev/null; then
 javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$platform" -d "$work/classes" "${java_sources[@]}"
else
 : "${ECJ_JAR:?javac unavailable; set ECJ_JAR to Eclipse compiler jar}"
 java -jar "$ECJ_JAR" -encoding UTF-8 -source 1.8 -target 1.8 -bootclasspath "$platform" -d "$work/classes" "${java_sources[@]}"
fi
rm -f "$work/classes.jar"
(cd "$work/classes" && zip -qr "$work/classes.jar" .)
"$tools/d8" --lib "$platform" --min-api "$min_sdk" --output "$work/dex" "$work/classes.jar"
cp "$work/base.apk" "$work/unsigned.apk"
zip -qj "$work/unsigned.apk" "$work/dex/classes.dex"
"$tools/zipalign" -f 4 "$work/unsigned.apk" "$work/aligned.apk"
"$tools/apksigner" sign --ks "$ANDROID_SIGNING_KEYSTORE" --ks-key-alias "$alias" --ks-pass env:ANDROID_SIGNING_STORE_PASS --key-pass env:ANDROID_SIGNING_STORE_PASS --out "$output" "$work/aligned.apk"
"$tools/apksigner" verify --verbose --print-certs "$output"
"$tools/zipalign" -c 4 "$output"
"$tools/aapt2" dump badging "$output" | sed -n '1,30p'
sha256sum "$output"
