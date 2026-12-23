"""Thêm quyền máy ảnh; tắt sao lưu lên Google để khóa AI không rời khỏi máy."""
import sys
p = sys.argv[1]
s = open(p, encoding='utf-8').read()
s = s.replace('<application', '''<uses-permission android:name="android.permission.CAMERA" />
    <uses-feature android:name="android.hardware.camera" android:required="false" />
    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />
    <application''', 1)
assert 'android:allowBackup="true"' in s
s = s.replace('android:allowBackup="true"', 'android:allowBackup="false"')
open(p, 'w', encoding='utf-8').write(s)
