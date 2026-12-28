#!/bin/sh
# Chép phần dùng chung từ bản máy tính sang app điện thoại (www/lib không lưu trong kho)
set -e; cd "$(dirname "$0")"; mkdir -p www/lib
for f in three.bundle engine khoi buoc view curve hoso phan-tich loi doc-loi dong-bo; do cp ../tien-do-3d/app/$f.js www/lib/; done
