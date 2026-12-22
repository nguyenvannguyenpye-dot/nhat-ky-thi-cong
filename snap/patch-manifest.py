import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
q='''    <queries>
        <package android:name="com.anthropic.claude" />
        <package android:name="com.google.android.apps.bard" />
        <package android:name="com.openai.chatgpt" />
        <intent>
            <action android:name="android.speech.action.RECOGNIZE_SPEECH" />
        </intent>
        <intent>
            <action android:name="android.media.action.IMAGE_CAPTURE" />
        </intent>
        <intent>
            <action android:name="android.intent.action.SEND" />
            <data android:mimeType="*/*" />
        </intent>
        <intent>
            <action android:name="android.intent.action.VIEW" />
            <data android:scheme="https" />
        </intent>
    </queries>
'''
if '<queries>' not in s: s=s.replace('<application', q+'    <application',1)
perm='''    <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_SPECIAL_USE" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
'''
svc='''        <service
            android:name=".BubbleService"
            android:exported="false"
            android:foregroundServiceType="specialUse">
            <property
                android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE"
                android:value="Floating bubble to return to the app" />
        </service>
'''
if 'SYSTEM_ALERT_WINDOW' not in s: s=s.replace('<application', perm+'    <application',1)
if 'BubbleService' not in s: s=s.replace('</application>', svc+'    </application>',1)
recv='''            <intent-filter>
                <action android:name="android.intent.action.SEND" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="application/json" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="content" />
                <data android:mimeType="application/json" />
            </intent-filter>
'''
if 'application/json' not in s:
    import re
    m=re.search(r'<activity[^>]*MainActivity[\s\S]*?</activity>', s)
    if m:
        blk=m.group(0); s=s.replace(blk, blk.replace('</activity>', recv+'        </activity>',1),1)
open(p,'w',encoding='utf-8').write(s)
