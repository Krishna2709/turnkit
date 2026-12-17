// Temporary test copy only. Keep the real Composer completely outside the send path.
;(()=>{
  const bind=window.craftVoiceBind
  window.probeMic={cancel(){}}
  let started=false
  window.craftVoiceBind=b=>{
    if(!b || !b.canSend || b.draft.trim())return
    if(started){bind(b);return}
    started=true
    const report=window.reportVoice
    const test=b
    window.probeSubmit=text=>{
      report('composer submitted '+text.startsWith('after early nightfall')+' edited '+text.includes('extra thought')+' appended '+(text.split('after early nightfall').length===3))
      setTimeout(()=>bind({...test,busy:true}),50)
      setTimeout(()=>bind({...test,busy:false,replyId:null,replyText:''}),200)
      setTimeout(()=>bind({...test,replyText:'Hello, your voice is ready.',replyId:'reply'}),500)
    }
    bind(test)
    const root=b.anchor.firstChild.shadowRoot
    const button=id=>root.getElementById(id)
    const click=id=>button(id).click()
    let count=0
    const fakeMic={
      cancel(){},
      async record(auto,done){
        count++
        report('listen '+count)
        if(count<=(window.testReview?2:1))setTimeout(()=>done('AUDIO_SAMPLE'),150)
        else if(count===(window.testReview?3:2)) setTimeout(()=>{
          bind({...test,sessionId:'different'})
          report('session stopped '+button('live').hidden)
          click('dictate')
          click('stop')
          report('cancel '+button('live').hidden)
          window.reportVoice('finished')
        },100)
        return true
      }}
    window.probeMic=fakeMic
    const observer=new MutationObserver(()=>report('status '+button('status').textContent.slice(0,20)))
    observer.observe(button('status'),{childList:true})
    window.focus()
    click('chat')
    if(window.testReview){
      click('review')
      let steps=0
      const watch=setInterval(()=>{
        if(button('send').hidden)return
        if(!steps++){
          button('transcript').value+=' extra thought'
          button('transcript').dispatchEvent(new Event('input'))
          click('more')
        } else {
          clearInterval(watch)
          setTimeout(()=>{
            report('manual hold '+!button('send').hidden)
            click('send')
          },2500)
        }
      },100)
    } else click('start')
  }
})()
