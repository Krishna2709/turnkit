"""Transient integration probe. Never submits a message or starts a microphone."""
import os
os.environ.pop("ELECTRON_RUN_AS_NODE",None)
from pathlib import Path
import base64, subprocess, tempfile, plistlib
src=Path.home()/'Applications/Craft Voice.app'
with tempfile.TemporaryDirectory() as tmp:
    app=Path(tmp)/'Voice Probe.app'
    subprocess.run(['cp','-cR',src,app],check=True)
    dist=app/'Contents/Resources/app/dist'
    audio=base64.b64encode(Path('asr/test_wavs/0.wav').read_bytes()).decode()
    bundle=dist/'renderer/assets/FileLinkActionMenu-BHYfoT2b.js'
    js=bundle.read_text()
    submit="return s(He.trim(),_t.length"
    assert js.count(submit)==1
    js=js.replace(submit,"return window.probeSubmit(He.trim(),_t.length")
    js=js.replace("async send(text,image,valid){\n      if(!live()", """async send(text,image,valid){
      window.reportVoice('guard '+JSON.stringify([live(),voiceSendable,He.length,He.trim().length,!!text.trim(),text.startsWith('/')]))
      if(!live()""")
    bundle.write_text(js)
    voice=dist/'renderer/voice.js'
    code=voice.read_text().replace('window.voiceAudio','window.probeMic').replace('await speech.microphone()', 'true').replace('document.hasFocus()', 'true').replace('src.connect(ctx.destination)','const gain=ctx.createGain();gain.gain.value=0;src.connect(gain).connect(ctx.destination)')
    code=code.replace("window.addEventListener('blur'", "window.addEventListener('probeBlur'").replace("src.start(until)", "window.reportVoice('scheduled '+buffer.duration);src.start(until)")
    background=os.getenv('BACKGROUND_PROBE')
    code=code.replace("function hold() {","function hold() { window.reportVoice('hold '+(new Error().stack.split('\\n')[2]||'').trim().slice(0,26))")
    if background:
        code=code.replace('window.probeMic','window.voiceAudio').replace("'probeBlur'", "'blur'")
    if os.getenv('VOICE_FIXTURE'):
        fixture=Path(tmp)/'fixture.py'
        fixture.write_text('''import sys,json,base64,io,wave

buf=io.BytesIO()
with wave.open(buf,'wb') as w:
    w.setparams((1,2,24000,0,'NONE',''))
    w.writeframes(bytes(24000))
for line in sys.stdin:
    if json.loads(line)['op']=='warm':
        print(json.dumps({'ready':True}),flush=True)
    elif json.loads(line)['op']=='stt':
        from stt import transcribe
        print(json.dumps({'text':transcribe(base64.b64decode(json.loads(line)['audio']))}),flush=True)
    else:
        for i in range(3):print(json.dumps({'chunk':base64.b64encode(buf.getvalue()).decode()}))
        print(json.dumps({'count':3}),flush=True)
''')
        main=dist/'main.cjs'
        main.write_text(main.read_text().replace("['-u', 'worker.py']", "['-u','-c',"+repr("exec(open("+repr(str(fixture))+").read())")+"]"))
    feature=os.getenv('FEATURE_PROBE')
    if feature:
        assert feature in ['think','research','screen','team','interrupt','dictionary','debate','devil','roast','founder']
        if feature=='dictionary':
            main=dist/'main.cjs'
            old="join(app.getPath('userData'), 'voice-dictionary.json')"
            assert main.read_text().count(old)==1
            main.write_text(main.read_text().replace(old,"join(__dirname, 'probe-words.json')"))
        code=code.replace("const speech = window.craftSpeech", "const speech = {...window.craftSpeech, pasteContext:async()=>({image:window.testImage})}")
        code=code.replace("if(document.hidden) background()", "if(false) background()")
        code+=';window.feature='+repr(feature)+';'
    voice.write_text(code+';window.testReview='+('true' if os.getenv('REVIEW_PROBE') else 'false')+';'+Path('feature_probe.js' if feature else 'background_probe.js' if background else 'loop_probe.js').read_text().replace('AUDIO_SAMPLE',audio))
    with (dist/'bootstrap-preload.cjs').open('a') as f:
        f.write(";require('electron').contextBridge.exposeInMainWorld('reportVoice',msg=>require('electron').ipcRenderer.send('probe',msg))")
    with (dist/'main.cjs').open('a') as f:
        f.write("""
;const probeRecord=s=>require('fs').appendFileSync(__dirname+'/probe.log',s+'\\n')
probeRecord('main')
require('electron').ipcMain.on('probe',(_,s)=>{probeRecord(s);if(s==='finished')require('electron').app.quit()})
setTimeout(()=>probeRecord('windows '+require('electron').BrowserWindow.getAllWindows().map(w=>w.webContents.getURL().split('?')[0].split('/').pop())),9000)
require('electron').app.on('web-contents-created',(_,wc)=>wc.on('console-message',(e,level,msg)=>{ e={message:msg||e.message,level:e.level};
  if(e.message?.startsWith('VOICE_PROBE'))require('fs').appendFileSync(__dirname+'/probe.log',e.message+'\\n')
  else if(e.level==='error')require('fs').appendFileSync(__dirname+'/probe.log','VOICE_PROBE renderer error '+e.message.match(/(?:ReferenceError|TypeError|SyntaxError)[^\\n]{0,90}/)?.[0]+'\\n')
}))
setTimeout(()=>require('electron').app.quit(),45000)
""")
    ent=Path(tmp)/'ent.plist'
    ent.write_bytes(subprocess.check_output(['codesign','-d','--entitlements',':-',src]))
    subprocess.run(['codesign','--force','--sign','-','--entitlements',ent,app],check=True)
    p=subprocess.Popen([app/'Contents/MacOS/Craft Agents'],stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
    for line in p.stdout:
        if b"FATAL" in line or b"dyld" in line or b"Check failed" in line: print(line[:350])
        if b'VOICE_PROBE' in line: print(line.decode().strip(),flush=True)
        elif b'Error:' in line: print('startup error',line.split(b'Error:')[0][-30:],flush=True)
    print("exit", p.wait(), (dist/"probe.log").read_text()[:1500] if (dist/"probe.log").exists() else "no renderer events")
