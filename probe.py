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
    with (dist/'renderer/voice.js').open('a') as f:
        f.write("""
;(()=>{
  const old=window.craftVoiceBind
  let current,started=false
  const report=msg=>window.reportVoice(msg)
  report('bridge '+!!window.craftSpeech)
  window.craftVoiceBind=b=>{
    old(b)
    current=b
    if(!b || started)return
    started=true
    report('composer '+!!b.anchor.querySelector('div')+' reply '+!!b.replyText+' sendable '+b.canSend)
    ;(async()=>{
      const {text}=await craftSpeech.run({op:'stt',audio:'"""+audio+"""'})
      report('stt '+text.startsWith('after early nightfall'))
      if(!current || current.draft || !current.canSend)return
      const original=current.sessionId
      if(!current.setDraft(text))return
      await new Promise(r=>setTimeout(r,300))
      if(current?.sessionId===original && current.draft===text) {
        report('draft '+Array.from(document.querySelectorAll('textarea,[contenteditable=true]')).some(e=>(e.value||e.textContent).includes(text)))
        current.setDraft('')
        await new Promise(r=>setTimeout(r,450))
        report('restored '+(current.draft===''))
      }
    })().catch(e=>report('ERROR '+e.message.slice(0,180)))
  }
})()
""")
    with (dist/'bootstrap-preload.cjs').open('a') as f:
        f.write(";require('electron').contextBridge.exposeInMainWorld('reportVoice',msg=>require('electron').ipcRenderer.send('probe',msg))")
    with (dist/'main.cjs').open('a') as f:
        f.write("""
;const probeRecord=s=>require('fs').appendFileSync(__dirname+'/probe.log',s+'\\n')
probeRecord('main')
require('electron').ipcMain.on('probe',(_,s)=>probeRecord(s))
setTimeout(()=>probeRecord('windows '+require('electron').BrowserWindow.getAllWindows().map(w=>w.webContents.getURL().split('?')[0].split('/').pop())),9000)
require('electron').app.on('web-contents-created',(_,wc)=>wc.on('console-message',(e,level,msg)=>{ e={message:msg||e.message,level:e.level};
  if(e.message?.startsWith('VOICE_PROBE'))require('fs').appendFileSync(__dirname+'/probe.log',e.message+'\\n')
  else if(e.level==='error')require('fs').appendFileSync(__dirname+'/probe.log','VOICE_PROBE renderer error '+e.message.match(/(?:ReferenceError|TypeError|SyntaxError)[^\\n]{0,90}/)?.[0]+'\\n')
}))
setTimeout(()=>require('electron').app.quit(),14000)
""")
    ent=Path(tmp)/'ent.plist'
    ent.write_bytes(subprocess.check_output(['codesign','-d','--entitlements',':-',src]))
    subprocess.run(['codesign','--force','--sign','-','--entitlements',ent,app],check=True)
    p=subprocess.Popen([app/'Contents/MacOS/Craft Agents'],stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
    for line in p.stdout:
        if b"FATAL" in line or b"dyld" in line or b"Check failed" in line: print(line[:350])
        if b'VOICE_PROBE' in line: print(line.decode().strip(),flush=True)
        elif b'Error:' in line: print('startup error',line.split(b'Error:')[0][-30:],flush=True)
    print("exit", p.wait(), (dist/"probe.log").read_text()[:700] if (dist/"probe.log").exists() else "no renderer events")
