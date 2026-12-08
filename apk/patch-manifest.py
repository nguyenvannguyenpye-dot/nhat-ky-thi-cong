import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
add='''    <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />
    <queries>
        <package android:name="com.google.android.apps.bard" />
        <package android:name="com.anthropic.claude" />
        <package android:name="com.openai.chatgpt" />
        <intent>
            <action android:name="android.intent.action.SEND" />
            <data android:mimeType="text/plain" />
        </intent>
    </queries>
'''
if 'SYSTEM_ALERT_WINDOW' not in s:
    s=s.replace('</manifest>', add+'</manifest>')
# reopening from the bubble must reuse the running activity
s=s.replace('android:launchMode="singleTask"','android:launchMode="singleTask"')
open(p,'w',encoding='utf-8').write(s); print('manifest ok')
