;(()=>{
  const bind=window.craftVoiceBind, report=window.reportVoice
  let started=false
  window.craftVoiceBind=b=>{
    if(!b || started)return
    started=true
    const test={...b,replyText:'Reading in another window.',busy:false,draft:'',
      setDraft(text){report('background draft '+text.startsWith('after early nightfall')); return true}}
    bind(test)
    const ui=b.anchor.firstChild.shadowRoot
    const el=id=>ui.getElementById(id)
    const background=()=>{
      window.dispatchEvent(new Event('blur'))
      Object.defineProperty(document,'hidden',{value:true,configurable:true})
      document.dispatchEvent(new Event('visibilitychange'))
    }
    const ctx=new AudioContext({sampleRate:16000})
    navigator.mediaDevices.getUserMedia=async()=>{
      await ctx.resume()
      const src=ctx.createBufferSource(),out=ctx.createMediaStreamDestination()
      src.buffer=await ctx.decodeAudioData(Uint8Array.from(atob('AUDIO_SAMPLE'),c=>c.charCodeAt(0)).buffer)
      src.connect(out)
      src.start(ctx.currentTime+0.3)
      setTimeout(background,350)
      setTimeout(()=>{
        const heights=Array.from(ui.querySelectorAll('#level i'),i=>i.style.height)
        report('wave '+heights.length+' distinct '+new Set(heights).size)
        report('capturing '+!el('done').hidden)
      },1700)
      setTimeout(()=>el('done').click(),5500)
      return out.stream
    }
    let reading=false
    const observer=new MutationObserver(()=>{
      const label=el('status').textContent
      report('status '+label.slice(0,24))
      if(label.startsWith('Qwen')) setTimeout(background,100)
      if(!label && el('live').hidden) {
        if(reading) return report('finished')
        reading=true
        delete document.hidden
        el('read').click()
      }
    })
    observer.observe(el('status'),{childList:true})
    el('dictate').click()
  }
})()
