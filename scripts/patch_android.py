"""Ajoute au projet Android généré par Capacitor ce qu'il faut pour CVN :
autorisations, notifications Firebase, popup Wizz, icône de notification."""
import os, re, shutil, sys

APP = 'android/app/src/main'
PKG_DIR = os.path.join(APP, 'java', 'fr', 'cvnconversation', 'app')
os.makedirs(PKG_DIR, exist_ok=True)

for f in os.listdir('android-extra/java'):
    shutil.copy(os.path.join('android-extra/java', f), os.path.join(PKG_DIR, f))
    print('copié', f)
# Icône : on retire l'icône Capacitor par défaut pour qu'elle ne reprenne jamais le dessus
for old in ['drawable-v24/ic_launcher_foreground.xml', 'drawable/ic_launcher_foreground.xml']:
    f = os.path.join(APP, 'res', old)
    if os.path.exists(f):
        os.remove(f)

for root, _, files in os.walk('android-extra/res'):
    for f in files:
        rel = os.path.relpath(os.path.join(root, f), 'android-extra/res')
        dst = os.path.join(APP, 'res', rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copy(os.path.join(root, f), dst)
        print('copié', rel)

path = os.path.join(APP, 'AndroidManifest.xml')
m = open(path, encoding='utf-8').read()
if 'xmlns:tools=' not in m:
    m = m.replace('<manifest xmlns:android="http://schemas.android.com/apk/res/android"',
                  '<manifest xmlns:android="http://schemas.android.com/apk/res/android"\n    xmlns:tools="http://schemas.android.com/tools"', 1)
perms = ['CAMERA', 'RECORD_AUDIO', 'MODIFY_AUDIO_SETTINGS', 'VIBRATE', 'POST_NOTIFICATIONS', 'SYSTEM_ALERT_WINDOW', 'WAKE_LOCK']
add = ''
for p in perms:
    if f'android.permission.{p}"' not in m:
        add += f'    <uses-permission android:name="android.permission.{p}" />\n'
if 'android.hardware.camera"' not in m:
    add += '    <uses-feature android:name="android.hardware.camera" android:required="false" />\n'
m = m.replace('</manifest>', add + '</manifest>')
services = '''
        <!-- Notifications CVN : remplace le service par défaut du plugin -->
        <service android:name="com.capacitorjs.plugins.pushnotifications.MessagingService" tools:node="remove" />
        <service android:name=".CvnMessagingService" android:exported="false">
            <intent-filter>
                <action android:name="com.google.firebase.MESSAGING_EVENT" />
            </intent-filter>
        </service>
        <meta-data android:name="com.google.firebase.messaging.default_notification_channel_id" android:value="cvn_messages2" />
        <meta-data android:name="com.google.firebase.messaging.default_notification_icon" android:resource="@drawable/ic_stat_cvn" />
'''
if 'CvnMessagingService' not in m:
    m = re.sub(r'(\s*)</application>', services + r'\1</application>', m, count=1)
open(path, 'w', encoding='utf-8').write(m)
print(m)

# Le code CVN utilise Firebase Messaging directement : il faut le déclarer dans l'appli
gradle = 'android/app/build.gradle'
g = open(gradle, encoding='utf-8').read()
if 'firebase-messaging' not in g:
    g = re.sub(r'(\ndependencies\s*\{)', r'\1\n    implementation "com.google.firebase:firebase-messaging:25.0.1"', g, count=1)
    open(gradle, 'w', encoding='utf-8').write(g)
    print('firebase-messaging ajouté à app/build.gradle')

if not os.path.exists('android/app/google-services.json'):
    print('ATTENTION : google-services.json absent, les notifications ne marcheront pas dans cet APK.', file=sys.stderr)


# ---------- Signature fixe : permet d'installer chaque nouvel APK par-dessus l'ancien ----------
ks_b64 = os.environ.get('CVN_KEYSTORE', '').strip()
ks_pw = os.environ.get('CVN_KEYSTORE_PASSWORD', '').strip()
if ks_b64 and ks_pw:
    import base64
    with open('android/app/cvn-release.keystore', 'wb') as f:
        f.write(base64.b64decode(ks_b64))
    g = open('android/app/build.gradle').read()
    if 'cvn-release.keystore' not in g:
        block = (
            "    signingConfigs {\n"
            "        debug {\n"
            "            storeFile file('cvn-release.keystore')\n"
            "            storePassword System.getenv('CVN_KEYSTORE_PASSWORD')\n"
            "            keyAlias 'cvn'\n"
            "            keyPassword System.getenv('CVN_KEYSTORE_PASSWORD')\n"
            "        }\n"
            "    }\n"
        )
        g = g.replace('android {\n', 'android {\n' + block, 1)
        open('android/app/build.gradle', 'w').write(g)
    print('Signature CVN fixe activée')
else:
    print("::warning::Secrets CVN_KEYSTORE / CVN_KEYSTORE_PASSWORD absents : signature de test aléatoire (il faudra désinstaller avant chaque mise à jour).")
