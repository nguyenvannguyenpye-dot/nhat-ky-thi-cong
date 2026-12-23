"""Theo app Chụp lỗi nhanh: khai báo app AI và bong bóng nổi. Tắt sao lưu lên Google để khóa AI không rời khỏi máy."""
import sys
p = sys.argv[1]
s = open(p, encoding='utf-8').read()
s = s.replace('<application', '''<queries>
        <package android:name="com.anthropic.claude" />
        <package android:name="com.google.android.apps.bard" />
        <package android:name="com.openai.chatgpt" />
        <intent><action android:name="android.media.action.IMAGE_CAPTURE" /></intent>
        <intent><action android:name="android.intent.action.SEND" /><data android:mimeType="*/*" /></intent>
        <intent><action android:name="android.intent.action.VIEW" /><data android:scheme="https" /></intent>
    </queries>
    <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_SPECIAL_USE" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />
    <application''', 1)
s = s.replace('</application>', '''    <service android:name=".BubbleService" android:exported="false" android:foregroundServiceType="specialUse">
            <property android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE" android:value="Floating bubble to return to the app" />
        </service>
    </application>''', 1)
assert 'android:allowBackup="true"' in s
s = s.replace('android:allowBackup="true"', 'android:allowBackup="false"')
open(p, 'w', encoding='utf-8').write(s)
