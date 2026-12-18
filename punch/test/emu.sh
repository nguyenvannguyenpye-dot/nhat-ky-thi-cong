#!/bin/bash
# Thử app Defect list trên máy Android giả lập (GitHub Actions).
OUT=test-out; mkdir -p $OUT
PKG=vn.baixep.punchlist
adb install -r DefectList.apk > $OUT/install.txt 2>&1
adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS || true
adb shell settings put global window_animation_scale 0
adb shell am start -n $PKG/.MainActivity
sleep 12
adb exec-out screencap -p > $OUT/01-mo-app.png
(cd punch/test && npm install --silent ws@8 >/dev/null 2>&1)
node punch/test/emu.js 2>&1 | tee $OUT/emu-log.txt
adb logcat -d | grep -iE "punchlist|AndroidRuntime|Capacitor|chromium" | tail -400 > $OUT/logcat.txt
node -e 'const r=require("./test-out/result.json");const f=r.filter(x=>!x.ok);console.log(r.length-f.length+"/"+r.length+" bước đạt");process.exit(f.length||r.length<10?1:0)'
