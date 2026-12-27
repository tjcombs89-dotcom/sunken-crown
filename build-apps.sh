#!/bin/bash
# Builds the Windows and Android apps from the game. Usage: build-apps.sh <tools dir> <out dir>
# The tools dir holds node_modules (esbuild, resedit, the two fonts) and win.zip, an Electron release for Windows.
set -e; R=$(cd "$(dirname "$0")" && pwd); T=$1; O=$2; W=$O/web; rm -rf "$W" "$O/apk"; mkdir -p "$W" "$O"
NODE_PATH=$R/node_modules "$T/node_modules/.bin/esbuild" "$R/src/main.js" --bundle --minify --format=iife --target=chrome90 --outfile="$W/game.js" --log-level=warning
for w in 400 500 700; do cp "$T/node_modules/@fontsource/alegreya-sans/files/alegreya-sans-latin-$w-normal.woff2" "$W/as$w.woff2"; done; cp "$T/node_modules/@fontsource/forum/files/forum-latin-400-normal.woff2" "$W/forum.woff2"
cp "$T/node_modules/@fontsource/forum/LICENSE" "$W/FORUM-LICENSE.txt"; cp "$T/node_modules/@fontsource/alegreya-sans/LICENSE" "$W/ALEGREYA-LICENSE.txt"; cp "$R/node_modules/three/LICENSE" "$W/THREE-LICENSE.txt"
python3 - "$R/index.html" "$W/index.html" <<'P'
import re,sys
s=open(sys.argv[1]).read(); face=''.join("@font-face{font-family:'Alegreya Sans';font-weight:%d;src:url(as%d.woff2)}"%(w,w) for w in (400,500,700))+"@font-face{font-family:Forum;src:url(forum.woff2)}"
s,a=re.subn(r'<link rel="stylesheet" href="https://fonts[^>]*>','<style>'+face+'</style>',s); s,b=re.subn(r'<script type="importmap">.*?</script>','',s,flags=re.S); s,c=re.subn(r'<script type="module" src="[^"]*main\.js"></script>','<script src="game.js"></script>',s)
assert (a,b,c)==(1,1,1),(a,b,c); assert 'https://' not in s,'still needs the network'; open(sys.argv[2],'w').write(s)
P
# ---- Android
A=$O/apk; J=/usr/lib/android-sdk/platforms/android-23/android.jar; mkdir -p "$A/assets" "$A/obj" "$A/gen"; cp "$W"/* "$A/assets/"
aapt package -f -m -J "$A/gen" -M "$R/android/AndroidManifest.xml" -S "$R/android/res" -I $J
mkdir -p "$A/stub"; javac -nowarn -source 8 -target 8 -bootclasspath $J -d "$A/stub" "$R/android/stub/android/webkit/RenderProcessGoneDetail.java" 2>/dev/null   # newer than this SDK; needed to compile, supplied by the phone
javac -nowarn -source 8 -target 8 -bootclasspath $J -cp "$A/stub" -d "$A/obj" "$A"/gen/com/sunkencrown/game/R.java "$R/android/MainActivity.java" 2>&1 | grep -v "warning\|Picked up\|^$" || true
dalvik-exchange --dex --output="$A/classes.dex" "$A/obj"
aapt package -f -M "$R/android/AndroidManifest.xml" -S "$R/android/res" -A "$A/assets" -I $J -F "$A/raw.apk"; (cd "$A" && aapt add raw.apk classes.dex >/dev/null)
zipalign -f 4 "$A/raw.apk" "$A/aligned.apk"; K=$R/android/signing.keystore; [ -f "$K" ] || keytool -genkeypair -keystore "$K" -storepass sunken -keypass sunken -alias game -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Sunken Crown" 2>/dev/null
apksigner sign --ks "$K" --ks-pass pass:sunken --min-sdk-version 24 --out "$O/SunkenCrown.apk" "$A/aligned.apk"; apksigner verify --min-sdk-version 24 --verbose "$O/SunkenCrown.apk" | head -4
# ---- Windows
P="$O/Sunken Crown"; rm -rf "$P" "$O/SunkenCrown-Windows.zip"; mkdir -p "$P"; (cd "$P" && unzip -q "$T/win.zip"); rm -f "$P/resources/default_app.asar"; find "$P/locales" -name '*.pak' ! -name 'en-US.pak' -delete
mkdir -p "$P/resources/app"; cp -r "$W" "$P/resources/app/web"; cp "$R/desktop/main.js" "$R/desktop/package.json" "$P/resources/app/"; NODE_PATH=$T/node_modules node "$R/desktop/brand.cjs" "$P/electron.exe" "$P/Sunken Crown.exe" "$R/desktop/icon.png"; rm "$P/electron.exe"
(cd "$O" && zip -q -r -9 SunkenCrown-Windows.zip "Sunken Crown"); ls -la "$O"/*.apk "$O"/*.zip
