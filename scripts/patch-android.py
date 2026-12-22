import re, sys, pathlib

man = pathlib.Path('android/app/src/main/AndroidManifest.xml')
s = man.read_text()
perm = '<uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />'
if perm not in s:
    s = s.replace('</manifest>', '    ' + perm + '\n</manifest>')
    man.write_text(s)
    print('manifest: permission added')

g = pathlib.Path('android/app/build.gradle')
s = g.read_text()
if 'KEYSTORE_PATH' in s:
    print('build.gradle already patched'); sys.exit(0)
s, n1 = re.subn(r'versionCode\s+\d+', "versionCode (project.findProperty('appVersionCode') ?: '1').toInteger()", s, 1)
s, n2 = re.subn(r'versionName\s+"[^"]*"', "versionName (project.findProperty('appVersionName') ?: '1.0.0')", s, 1)
signing = """    signingConfigs {
        release {
            if (System.getenv('KEYSTORE_PATH')) {
                storeFile file(System.getenv('KEYSTORE_PATH'))
                storePassword System.getenv('KEYSTORE_PASSWORD')
                keyAlias System.getenv('KEY_ALIAS')
                keyPassword System.getenv('KEY_PASSWORD')
            }
        }
    }
"""
s, n3 = re.subn(r'(\n\s*)buildTypes\s*\{', lambda m: '\n' + signing.rstrip('\n') + m.group(0), s, 1)
s, n4 = re.subn(r'(buildTypes\s*\{\s*release\s*\{)', r"\1\n            if (System.getenv('KEYSTORE_PATH')) { signingConfig signingConfigs.release }", s, 1)
if not (n1 and n2 and n3 and n4):
    print('PATCH FAILED', n1, n2, n3, n4); sys.exit(1)
g.write_text(s)
print('build.gradle patched')
