#!/bin/bash
OUT=test-out; mkdir -p $OUT; PKG=vn.baixep.hse
adb install -r hse/HSE.apk 2>&1 | tee $OUT/install.txt
adb shell settings put global window_animation_scale 0
(cd hse/test && npm install --silent --no-save ws@8 >/dev/null 2>&1)
adb shell am start -n $PKG/.MainActivity
node hse/test/emu.js 2>&1 | tee $OUT/emu-log.txt
adb logcat -d | grep -iE "baixep|AndroidRuntime|Capacitor|chromium" | tail -400 > $OUT/logcat.txt
node -e 'const r=require("./test-out/result.json");const f=r.filter(x=>!x.ok);console.log(r.length-f.length+"/"+r.length+" bước đạt");process.exit(f.length||r.length<25?1:0)'
