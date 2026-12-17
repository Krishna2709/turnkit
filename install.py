"""Build a user-local voice edition from the tested Craft release."""
import json
from pathlib import Path
import plistlib
import shutil
import subprocess
import tempfile
import hooks
import bridge

root = Path(__file__).resolve().parent
source = Path('/Applications/Craft Agents.app')
target = Path.home() / 'Applications/Craft Voice.app'
rel = 'Contents/Resources/app'
if json.loads((source / rel / 'package.json').read_text())['version'] != '0.16.4':
    raise RuntimeError('Review the composer and IPC integration before updating Craft.')
if target.exists():
    raise FileExistsError(f'Move the existing {target} aside before rebuilding.')
target.parent.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
    copy = Path(tmp) / target.name
    subprocess.run(['cp', '-cR', source, copy], check=True)
    app = copy / rel
    renderer = app / 'dist/renderer'
    hooks.patch(renderer)
    bridge.patch(app, root)
    for name in ['voice.js', 'audio.js']:
        data=(root/name).read_bytes()
        if name=='voice.js': data=b'\n;'.join((root/'library'/f).read_bytes() for f in ['turnkit.js','typewriter.js','arcade.js'])+b'\n;'+data
        (renderer/name).write_bytes(data)
    index = renderer / 'index.html'
    html = index.read_text()
    assert html.count('</body>') == 1
    index.write_text(html.replace('</body>', '<script src="./audio.js"></script><script src="./voice.js"></script></body>'))
    main = app / 'dist/main.cjs'
    code = main.read_text()
    check = 'import_electron_updater.autoUpdater.checkForUpdates()'
    assert code.count(check) == 1
    main.write_text(code.replace(check, 'Promise.resolve(null)'))
    info = copy / 'Contents/Info.plist'
    data = plistlib.loads(info.read_bytes())
    data.update(CFBundleDisplayName='Craft Voice',
                CFBundleIdentifier='local.craft.voice', NSMicrophoneUsageDescription='Transcribe your voice locally into the Craft composer.')
    data.pop('CFBundleURLTypes', None)
    info.write_bytes(plistlib.dumps(data))
    ent = plistlib.loads(subprocess.check_output(['codesign','-d','--entitlements',':-',source]))
    ent['com.apple.security.device.audio-input'] = True
    path = Path(tmp) / 'entitlements.plist'
    path.write_bytes(plistlib.dumps(ent))
    subprocess.run(['codesign','--force','--sign','-','--entitlements',path,copy],check=True)
    subprocess.run(['codesign','--verify','--deep','--strict',copy], check=True)
    copy.rename(target)
print(target)
