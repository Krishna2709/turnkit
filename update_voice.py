"""Refresh only the local voice extension in a previously built copy."""
import json,subprocess,tempfile
from pathlib import Path
import bridge, hooks
root=Path(__file__).resolve().parent
app=Path.home()/'Applications/Craft Voice.app'
rel='Contents/Resources/app/dist'
dist=app/rel
original=Path('/Applications/Craft Agents.app')/rel
assert not subprocess.run(['pgrep','-x','Craft Agents'],capture_output=True).stdout
assert app.resolve()==app and json.loads((dist.parent/'package.json').read_text())['version']=='0.16.4'
changes={}
for name,addon in [('main.cjs',bridge._MAIN.replace('__VOICE_ROOT__',json.dumps(str(root)))),('bootstrap-preload.cjs',bridge._PRELOAD)]:
    base=(original/name).read_bytes().replace(b'import_electron_updater.autoUpdater.checkForUpdates()',b'Promise.resolve(null)')
    old=(dist/name).read_bytes()
    assert old.startswith(base) and b'localVoice:run' in old[len(base):]
    changes[dist/name]=(len(base),old[len(base):],addon.encode())
for name in ['voice.js','audio.js']:
    path=dist/'renderer'/name
    data=(root/name).read_bytes()
    if name=='voice.js': data=b'\n;'.join((root/'library'/f).read_bytes() for f in ['turnkit.js','typewriter.js','arcade.js'])+b'\n;'+data
    changes[path]=(0,path.read_bytes(),data)
with tempfile.TemporaryDirectory() as tmp:
    relative='renderer/assets/FileLinkActionMenu-BHYfoT2b.js'
    path=dist/relative
    staged=Path(tmp)/relative
    staged.parent.mkdir(parents=True)
    staged.write_bytes((original/relative).read_bytes())
    hooks.patch(Path(tmp)/'renderer')
    old=path.read_bytes()
    new=staged.read_bytes()
    assert b'window.craftVoiceBind' in old and not path.is_symlink()
    changes[path]=(0,old,new)
    ent=Path(tmp)/'ent.plist'
    ent.write_bytes(subprocess.check_output(['codesign','-d','--entitlements',':-',app]))
    def apply(index):
        for path,values in changes.items():
            with path.open('r+b') as f:
                f.seek(values[0])
                f.write(values[index])
                f.truncate()
        subprocess.run(['codesign','--force','--sign','-','--entitlements',ent,app],check=True)
        subprocess.run(['codesign','--verify','--deep','--strict',app],check=True)
    try: apply(2)
    except Exception:
        apply(1)
        raise
