#!/usr/bin/env bash
# ANKH | Android release and preview builds for Ubuntu.
set -Eeuo pipefail
umask 077
cd -- "$(dirname -- "$0")"
root="$PWD"
fail() { printf 'ANKH: %s\n' "$*" >&2; exit 1; }
trap 'printf "ANKH: build stopped at line %s\n" "$LINENO" >&2' ERR
mode=production
prebuilt=0
case "${1:-}" in
  --preview) mode=preview ;;
  --unsigned) mode=unsigned ;;
  --from-package) prebuilt=1 ;;
  --help) echo 'bash build.sh [--unsigned | --preview | --from-package]'; exit 0 ;;
  '') ;;
  *) fail "Unknown option $1" ;;
esac
for program in python3 java keytool sha256sum; do
  command -v "$program" >/dev/null || fail "Missing $program. Install OpenJDK 17 JDK and Python 3."
done
if command -v jarsigner >/dev/null; then
  signjar=(jarsigner -J-Duser.language=en)
else
  signjar=(java -Duser.language=en -m jdk.jartool/sun.security.tools.jarsigner.Main)
fi
if command -v javac >/dev/null; then
  compiler=(javac)
else
  compiler=(java -m jdk.compiler/com.sun.tools.javac.Main)
fi
sdk="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-$HOME/Android/Sdk}}"
bt="${ANKH_BUILD_TOOLS:-}"
if [[ -z "$bt" ]]; then
  for try in "$sdk" "$HOME/Android/Sdk" "$HOME/Android/sdk" /opt/android-sdk /usr/lib/android-sdk; do
    if [[ -d "$try/build-tools" ]]; then
      while IFS= read -r v; do
        if [[ -x "$try/build-tools/$v/apksigner" ]]; then
          sdk="$try"; bt="$sdk/build-tools/$v"; break 2
        fi
      done < <(ls -1 "$try/build-tools" | grep -E '^[0-9]+\.[0-9]+\.[0-9]+$' | sort -Vr)
    fi
  done
fi
[[ -x "$bt/apksigner" ]] || fail "Set ANDROID_HOME to the Android SDK or ANKH_BUILD_TOOLS to the Build-Tools directory."
platform="$sdk/platforms/android-36/android.jar"
ver="$(python3 -c 'import xml.etree.ElementTree as e; m=e.parse("AndroidManifest.xml").getroot(); print("_".join(m.attrib["{http://schemas.android.com/apk/res/android}"+v] for v in ("versionName","versionCode")))')"
[[ "$ver" =~ ^[a-zA-Z0-9._-]+$ ]] || fail 'Invalid version.'
name="ANKH_${ver}_Play"
[[ "$mode" == preview ]] && name="ANKH_${ver}_Preview"
mkdir -p out
work="$(mktemp -d "$root/.work.XXXXXXXX")"
stage=""
trap 'rm -rf -- "$work"; if [[ -n "$stage" && -d "$stage" ]]; then rm -rf -- "$stage"; fi' EXIT
printf 'Project   %s\nTools     %s\nMode      %s\n' "$root" "$bt" "$mode"
bundle=""
check_bundletool() {
  [[ -f "$bundle" ]] && [[ "$(sha256sum "$bundle" | cut -d ' ' -f1)" == 378b5434cd1378bef6b2bc527b8c7f0ff2584b273830335bce54d6d0813c8584 ]]
}
if (( prebuilt )); then
  [[ -f prebuilt/SHA256SUMS ]] || fail "Prebuilt files are absent. Run bash build.sh"
  sha256sum --quiet -c prebuilt/SHA256SUMS || fail 'Files have changed. Rebuild with bash build.sh'
  cp prebuilt/base.apk "$work/base.apk"
  cp prebuilt/base.aab "$work/base.aab"
else
  python3 database/catalog.py export
  python3 database/catalog.py verify
  [[ -f "$platform" ]] || fail "Install Android SDK platform 36 ($platform)"
  for bin in zip unzip; do command -v "$bin" >/dev/null || fail "Install $bin"; done
  if [[ "$mode" != preview ]]; then
    bundle="${BUNDLETOOL_JAR:-$HOME/.cache/ankh/bundletool-all-1.18.2.jar}"
    if ! check_bundletool; then
      [[ ! -e "$bundle" ]] || fail "Expected bundletool-all-1.18.2.jar with the pinned checksum."
      command -v curl >/dev/null || fail 'Install curl or set BUNDLETOOL_JAR.'
      mkdir -p "$(dirname -- "$bundle")"
      curl -fL --retry 3 --connect-timeout 30 --proto '=https' --proto-redir '=https' -o "$work/tool.jar" \
        'https://github.com/google/bundletool/releases/download/1.18.2/bundletool-all-1.18.2.jar'
      (bundle="$work/tool.jar"; check_bundletool) || fail 'Wrong bundletool checksum.'
      cp "$work/tool.jar" "$bundle"
    fi
  fi
  mkdir -p "$work"/{classes,dex}
  cp AndroidManifest.xml "$work/AndroidManifest.xml"
  if [[ "$mode" == preview ]]; then
    sed -i -e 's/package="com.atumss.ankh.hieroglyphs"/package="com.atumss.ankh.hieroglyphs.preview2"/' \
      -e 's/android:label="عَنخ"/android:label="عَنخ ١٫١ تجريبي"/' "$work/AndroidManifest.xml"
  fi
  "$bt/aapt2" compile --dir res -o "$work/res.zip"
  link=(-I "$platform" --manifest "$work/AndroidManifest.xml" -A assets -0 mp3 -0 ttf "$work/res.zip")
  "$bt/aapt2" link -o "$work/raw.apk" "${link[@]}"
  "${compiler[@]}" -encoding UTF-8 -source 8 -target 8 -Xlint:-options -classpath "$platform" -d "$work/classes" src/*.java
  mapfile -d '' compiled < <(find "$work/classes" -type f -name '*.class' -print0)
  "$bt/d8" --release --min-api 26 --lib "$platform" --output "$work/dex" "${compiled[@]}"
  zip -qj "$work/raw.apk" "$work"/dex/*.dex
  "$bt/zipalign" -f 4 "$work/raw.apk" "$work/base.apk"
  "$bt/zipalign" -c 4 "$work/base.apk"
  if [[ "$mode" != preview ]]; then
    "$bt/aapt2" link --proto-format -o "$work/proto.zip" "${link[@]}"
    unzip -q "$work/proto.zip" -d "$work/module"
    mkdir -p "$work/module"/{manifest,dex}
    mv "$work/module/AndroidManifest.xml" "$work/module/manifest/"
    cp "$work"/dex/*.dex "$work/module/dex/"
    (cd "$work/module" && zip -q -r ../base.zip .)
    java -jar "$bundle" build-bundle --modules="$work/base.zip" --output="$work/base.aab"
    java -jar "$bundle" validate --bundle="$work/base.aab" >"$work/report.txt"
    cat "$work/report.txt"
  fi
fi
if [[ "$mode" == unsigned ]]; then
  mkdir -p prebuilt
  cp "$work/base.apk" "$work/base.aab" prebuilt/
  find AndroidManifest.xml assets src res prebuilt/base.apk prebuilt/base.aab -type f -print0 | sort -z | xargs -0 sha256sum > prebuilt/SHA256SUMS
  echo "Validated unsigned files in $root/prebuilt"
  exit 0
fi
if [[ "$mode" == preview ]]; then
  keys="$HOME/.local/share/atumss/ankh-preview"
else
  keys="${ANKH_KEY_DIR:-$HOME/.local/share/atumss/ankh}"
fi
[[ "$keys" == /* ]] || fail 'Key directory must be an absolute path.'
store="$keys/upload.p12"
secret="$keys/password.txt"
if [[ ! -e "$keys" ]]; then
  if [[ -n "${ANKH_KEY_DIR:-}" && "$mode" == production ]]; then fail "Missing custom key directory $keys"; fi
  mkdir -p "$(dirname -- "$keys")"
  stage="$(mktemp -d "$keys.new.XXXXXXXX")"
  python3 -c 'import secrets; print(secrets.token_hex(32))' > "$stage/password.txt"
  keytool -genkeypair -noprompt -alias ankh -storetype PKCS12 -keystore "$stage/upload.p12" \
    -storepass:file "$stage/password.txt" -keypass:file "$stage/password.txt" \
    -dname "CN=ANKH $mode, OU=Mobile" -keyalg RSA -keysize 4096 -sigalg SHA256withRSA -validity 12000
  mv -Tn -- "$stage" "$keys"
  [[ ! -d "$stage" ]] || fail 'Another signing setup is running. Retry when it finishes.'
  stage=""
fi
[[ -s "$store" && -s "$secret" ]] || fail "Incomplete key directory. Restore your backup to $keys. No key was replaced."
keytool -exportcert -alias ankh -keystore "$store" -storepass:file "$secret" -file "$work/upload.der"
fingerprint="$(sha256sum "$work/upload.der" | cut -d' ' -f1)"
printf 'Signing certificate SHA-256  %s\n' "$fingerprint"
"$bt/apksigner" sign --ks "$store" --ks-key-alias ankh --ks-pass "file:$secret" \
  --v4-signing-enabled false --out "$work/$name.apk" "$work/base.apk"
"$bt/apksigner" verify --verbose --print-certs "$work/$name.apk" >"$work/verified.txt"
grep -F "$fingerprint" "$work/verified.txt" >/dev/null || fail 'APK certificate mismatch.'
if [[ "$mode" == production ]]; then
  "${signjar[@]}" -keystore "$store" -storetype PKCS12 -storepass:file "$secret" -keypass:file "$secret" \
    -sigalg SHA256withRSA -digestalg SHA-256 -signedjar "$work/$name.aab" "$work/base.aab" ankh
  "${signjar[@]}" -verify "$work/$name.aab" >"$work/aab-check.txt"
  grep -F 'jar verified.' "$work/aab-check.txt" >/dev/null || fail 'AAB verification failed.'
  if [[ -n "$bundle" ]]; then java -jar "$bundle" validate --bundle="$work/$name.aab"; fi
fi
dest="$(mktemp -d "$root/out/$name.XXXXXXXX")"
cp "$work/$name.apk" "$work/verified.txt" "$dest/"
if [[ "$mode" == production ]]; then
  cp "$work/$name.aab" "$work/aab-check.txt" "$dest/"
  printf '\nGoogle Play  %s/%s.aab\n' "$dest" "$name"
  printf 'Private key  %s\nBack up the entire private directory offline. Never upload or share it.\n' "$keys"
fi
printf 'Install APK  %s/%s.apk\n' "$dest" "$name"
(cd "$dest" && sha256sum "$name".* > SHA256SUMS)
echo "Signatures verified. Nothing was uploaded."
