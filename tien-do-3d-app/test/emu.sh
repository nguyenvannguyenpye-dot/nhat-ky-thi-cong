#!/bin/bash
# Thử app Tiến độ 3D trên máy Android giả lập (GitHub Actions), chỉ dùng số liệu giả
OUT=test-out; mkdir -p $OUT; PKG=vn.baixep.tiendo3d.app
adb install -r TienDo3D.apk > $OUT/install.txt 2>&1
adb shell settings put global window_animation_scale 0
adb shell am start -n $PKG/.MainActivity; sleep 10
(cd tien-do-3d-app/test && npm install --silent --no-save ws@8 >/dev/null 2>&1)
node tien-do-3d-app/test/emu.js 2>&1 | tee $OUT/nhat-ky-thu.txt
adb logcat -d | grep -iE "tiendo3d|AndroidRuntime|Capacitor|chromium" | tail -400 > $OUT/logcat.txt
node -e 'const r=JSON.parse(require("fs").readFileSync("test-out/ket-qua.json"));const f=r.filter(x=>!x.ok);console.log(r.length-f.length+"/"+r.length+" bước đạt");process.exit(f.length||r.length<14?1:0)'
