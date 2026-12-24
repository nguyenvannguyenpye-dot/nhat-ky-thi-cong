"""Khai báo máy ảnh, nhận giọng nói, gửi file. Tắt sao lưu lên Google để ảnh và hợp đồng không rời khỏi máy."""
import sys
p = sys.argv[1]
s = open(p, encoding='utf-8').read()
s = s.replace('<application', '''<queries>
        <intent><action android:name="android.media.action.IMAGE_CAPTURE" /></intent>
        <intent><action android:name="android.speech.action.RECOGNIZE_SPEECH" /></intent>
        <intent><action android:name="android.intent.action.SEND" /><data android:mimeType="*/*" /></intent>
    </queries>
    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />
    <application''', 1)
assert 'android:allowBackup="true"' in s
s = s.replace('android:allowBackup="true"', 'android:allowBackup="false"')
open(p, 'w', encoding='utf-8').write(s)
