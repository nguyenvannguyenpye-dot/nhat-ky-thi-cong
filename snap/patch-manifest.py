import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
q='''    <queries>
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
    </queries>
'''
if '<queries>' not in s: s=s.replace('<application', q+'    <application',1)
open(p,'w',encoding='utf-8').write(s)
