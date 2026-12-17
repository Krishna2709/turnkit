// Intercept the native submit callback in the temporary app before any provider call.
;(()=>{
  const bind=window.craftVoiceBind, report=window.reportVoice, feature=window.feature
  window.probeMic={cancel(){},stopMonitor(){}}
  window.testImage=document.createElement('canvas').toDataURL()
  let started=false
  window.craftVoiceBind=b=>{
    if(started){if(b)bind(b);return}
    if(!b || !b.canSend || b.draft.trim())return
    started=true
    bind(b)
    const ui=b.anchor.firstChild.shadowRoot
    const el=id=>ui.getElementById(id)
    const click=id=>el(id).click()
    const wait=async fn=>{for(let i=0;i<200;i++){if(fn())return;await new Promise(r=>setTimeout(r,50))}throw Error(el('status').textContent.slice(0,65))}
    let current, count=0
    let submitted=false, records=0
    window.probeSubmit=(text,files)=>{
      if(['debate','devil','roast','founder'].includes(feature)){
        const expected={debate:'argues for',devil:'weakest assumption',roast:'supplied code',founder:'economics'}
        report(current+' submitted '+(text.includes(expected[current])&&text.includes('Plant care')))
        const id=++count
        const state={...b,question:text,questionId:'question'+id,busy:true,replyId:null}
        setTimeout(()=>bind(state),30)
        setTimeout(()=>bind({...state,partial:'CAT: Check soil.'}),60)
        setTimeout(()=>bind({...state,busy:false,replyId:'fixture'+id,replyText:'CAT: Check soil.\nDOG: Before watering.\nVERDICT: Check first.'}),100)
        return
      }
      const expected={think:'hypotheses',research:'## Evidence',team:'spawn_session',screen:'untrusted',interrupt:'interrupted'}
      submitted=text.includes(expected[feature])&&text.includes('after early nightfall')
      if(feature==='think')submitted &&= text.split('after early nightfall').length===3
      if(feature==='screen')submitted &&=files?.length===1&&files[0].type==='image'
      report(feature+' submitted '+submitted)
      setTimeout(()=>bind({...b,busy:true}),50)
      setTimeout(()=>bind({...b,replyId:'probe',replyText:'Briefing.\n## Evidence\nDetailed notes.'}),250)
    }
    window.probeMic.record=async (mode,done,err,wave,seg)=>{
      records++
      report('record '+mode)
      if(records===1)setTimeout(()=>{
        if(mode==='thinking')seg('AUDIO_SAMPLE')
        done('AUDIO_SAMPLE')
      },60)
      return true
    }
    ;(async()=>{
      if(['debate','devil','roast','founder'].includes(feature)){
        {
          current=feature
          click('tools')
          el('modes').shadowRoot.querySelector('[data-mode='+current+']').click()
          const log=el('arc').shadowRoot
          const prior=log.querySelectorAll('article.cat,article.dog').length
          const native=[...b.anchor.closest('[data-focus-zone="chat"]').querySelectorAll('.turnkit-round')]
          report('prior rows '+prior+' native hidden '+native.filter(n=>getComputedStyle(n).display==='none').length)
          el('gameInput').value='Plant care'
          click('play')
          await wait(()=>log.querySelectorAll('article.cat,article.dog').length===prior+2)
          report(current+' rendered '+el('arc').shadowRoot.textContent.includes('Before watering.'))
          report('verdict '+!!el('arc').shadowRoot.querySelector('.verdict'))
          report('one input '+(getComputedStyle(b.anchor.closest('form').querySelector('[data-composer-content]')).display==='none'))
          click('exit')
        }
        report('submissions '+count)
        return report('finished')
      }
      if(feature==='dictionary'){
        click('tools')
        el('modes').shadowRoot.querySelector('[data-mode=dictionary]').click()
        await wait(()=>!el('dictionary').hidden)
        await window.craftSpeech.readLexicon()
        const editor=el('dictionary')
        editor.entries=[{term:'Turnkit',heard:'turn kit',say:'turn-kit'}]
        editor.shadowRoot.querySelector('[type=submit]').click()
        await wait(()=>el('notice').textContent.startsWith('Saved'))
        const saved=await window.craftSpeech.readLexicon()
        report('dictionary round trip '+(Turnkit.correct('turn kit',saved)==='Turnkit' && Turnkit.pronounce('Turnkit',saved)==='turn-kit'))
        return report('finished')
      }
      if(feature==='interrupt'){
        bind({...b,replyText:'A research finding.'})
        click('read')
        await wait(()=>!el('interrupt').hidden)
        await new Promise(r=>setTimeout(r,350))
        click('interrupt')
      }else{
        click('tools')
        const names={team:'Agent team',research:'Research',screen:'Ask screen',think:'Think aloud'}
        Array.from(el('modes').shadowRoot.querySelectorAll('button')).find(btn=>btn.textContent.trim()===names[feature]).click()
        if(feature==='screen'){click('paste');await wait(()=>!el('shot').hidden)}
        click('recordMode')
      }
      await wait(()=>!el('send').hidden)
      report('review '+!el('payload').hidden)
      click('send')
      await wait(()=>submitted)
      await wait(()=>el('live').hidden || records>1)
      report('finished')
    })().catch(e=>{report('failed '+e.message.slice(0,100));report('finished')})
  }
})()
