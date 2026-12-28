# Thêm vào AndroidManifest: hỏi được app máy ảnh, giọng nói; nhận file .json do app khác gửi hoặc mở bằng.
import re, sys
p = sys.argv[1]
s = open(p, encoding="utf-8").read()
q = "".join(f'        <intent>\n            <action android:name="{a}" />\n        </intent>\n' for a in ("android.speech.action.RECOGNIZE_SPEECH", "android.media.action.IMAGE_CAPTURE"))
s = s.replace("    <application", f"    <queries>\n{q}    </queries>\n\n    <application", 1)
# Zalo và Drive hay gắn kiểu octet-stream cho file .json
mime = "".join(f'                <data android:mimeType="{m}" />\n' for m in ("application/json", "application/octet-stream"))
flt = f'''            <intent-filter>
                <action android:name="android.intent.action.SEND" />
                <category android:name="android.intent.category.DEFAULT" />
{mime}            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:scheme="content" />
{mime}            </intent-filter>
'''
s, n = re.subn(r"(<activity[^>]*MainActivity[\s\S]*?)(\s*</activity>)", lambda m: m[1] + "\n" + flt.rstrip("\n") + m[2], s, count=1)
assert n == 1 and "<queries>" in s, "Không chèn được vào AndroidManifest"
open(p, "w", encoding="utf-8").write(s)
