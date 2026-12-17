(() => {
  if (customElements.get('turn-arcade')) return
  const games = {
    debate: ['Debate club', 'Pick a side. We’ll argue both.', 'Give us a question worth fighting over.'],
    devil: ['Devil’s advocate', 'Think your idea holds up?', 'Tell us your plan. We’ll poke holes in it.'],
    roast: ['Roast battle', 'Put your idea in the hot seat.', 'Pitch it in one line. We’ll bring the heat.'],
    founder: ['Founder mode', 'Pitch us your next big thing.', 'Who needs it, and why would they pay?']
  }
  const sprites = [
    [
      '..kk........kk..',
      '..kmk......kmk..',
      '..kppkkkkkkppk..',
      '..kmmmmmmmmmmk..',
      '.kmmmhmmmmhmmmk.',
      '.kmmkkmmmmkkmmk.',
      '.kmmkkmmmmkkmmk.',
      'kmmppmmkkmmppmmk',
      '.kmmmhkhhkhmmmk.',
      '..kkmmmmmmmmkk..',
      '....kppppppk..kk',
      '...kmmmhhmmmk.km',
      '...kmmhhhhmmkkmk',
      '...kmmhhhhmmkmk.',
      '...khhkkkkhhkk..',
      '....kk....kk....'
    ],
    [
      '.....kkkkkk.....',
      '...kkppppppkk...',
      '..kbbppppppbbk..',
      '.kbbbppphhppbbk.',
      '.kbbpppphhppbbk.',
      'kbbkpkkppkkpkbbk',
      'kbbkpkkppkkpkbbk',
      '.kkkphhkkhhpkkk.',
      '...khhkkkkhhk...',
      '....khhbbhhk....',
      '....kmmttmmk..k.',
      '...kppphhpppk.kp',
      '...kpphhhhppkkpk',
      '...kpphhhhppkpk.',
      '...khhkkkkhhkk..',
      '....kk....kk....'
    ]
  ]
  const palette = {k:'#0b0b22',m:'#77f4ce',h:'#fff3dd',p:'#ffb184',b:'#b46559',t:'#ff708b'}
  function mascot(i) {
    const pixels = sprites[i].flatMap((row,y) => [...row].map((v,x) =>
      palette[v] ? `<path class="${y===5 && v==='k' && [4,5,10,11].includes(x) ? 'eye':''}" fill="${palette[v]}" d="M${x} ${y}h1v1h-1z"/>` : '')).join('')
    return `<svg aria-hidden="true" viewBox="0 0 16 16" shape-rendering="crispEdges">${pixels}</svg>`
  }
  class TurnArcade extends HTMLElement {
    constructor() {
      super()
      const root = this.attachShadow({mode:'open'})
      root.innerHTML = `
        <style>
          :host{display:block;color:#f6f3ff;--mint:#77f4ce;--peach:#ffb184;font:14px/1.42 ui-monospace,Menlo,monospace;container-type:inline-size}
          *{box-sizing:border-box}
          section{border:1px solid #45416d;border-radius:13px;overflow:hidden;background:radial-gradient(circle at 20% 90%,#32285c77,transparent 50%),#15152f}
          header{height:34px;display:flex;gap:9px;align-items:center;padding:0 14px;border-bottom:1px solid #413b66;background:#222042}
          header,b{font:800 11px/1.3 ui-monospace,Menlo,monospace;letter-spacing:1.3px;text-transform:uppercase;color:var(--mint)}
          header:before{content:"";height:7px;width:7px;background:var(--mint);box-shadow:0 0 9px #77f4ce99}
          header:after{margin-left:auto;content:"♥ ♥ ♥";color:var(--peach);white-space:nowrap}
          main{max-height:var(--arc-height, 50vh);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#655e96 transparent;padding:clamp(12px,3cqw,25px);background-image:radial-gradient(#8274bd29 .9px,transparent 1px);background-size:12px 12px}
          article{display:flex;align-items:flex-start;gap:12px;--ink:var(--mint)}
          main>*+*{margin-top:16px}
          span{white-space:pre-wrap}
          .question,.verdict,.failure{overflow-wrap:anywhere}
          .question{margin-left:auto;max-width:84%;width:fit-content;border-radius:16px 16px 3px 16px;background:#383257;color:#f9f7ff;font:500 15px/1.5 system-ui;padding:10px 16px}
          .question:not(:first-child){margin-top:28px}
          .verdict{background:linear-gradient(100deg,#38315b,#242344);border-radius:12px;border-color:#63568d;padding:14px 16px;max-width:none;--ink:#d2baff}
          .failure{color:#ffbdad;--ink:#ffbdad}
          .thinking{display:flex;gap:12px;align-items:center}
          .thinking svg:last-child{margin-left:auto}
          .thinking div{padding:12px 14px;display:flex;gap:5px}
          i{width:5px;height:5px;background:var(--mint);border-radius:50%}
          .thinking div+div{margin-left:auto;background:#35273e;border-color:#60435a;border-radius:12px 2px 12px 12px}
          .thinking div+div i{background:var(--peach)}
          .thinking div+div+svg{margin-left:0}
          article.dog{flex-direction:row-reverse;--ink:var(--peach)}
          svg{flex:none;width:44px;filter:drop-shadow(0 3px #09091d)}
          div{padding:8px 12px;background:#282648;border:1px solid #494469;border-radius:2px 12px 12px;overflow-wrap:anywhere;max-width:86%}
          .dog div{border-radius:12px 2px 12px 12px;background:#35273e;border-color:#60435a}
          b{display:block;color:var(--ink);margin-bottom:3px}
          .intro{align-items:center;min-height:102px;gap:20px;padding:0 10px}
          .intro svg{width:72px}
          .intro div{padding:0;background:none;border:0;color:#c9c4e7;font:13px/1.45 system-ui}
          .intro b{font:900 clamp(16px,4cqw,22px)/1.15 ui-monospace,Menlo,monospace;text-transform:none;letter-spacing:-.7px;margin-bottom:6px}
          @container(max-width:360px){main{padding:10px}.intro{padding:0;gap:11px}.intro svg{width:48px}svg{width:32px}article{gap:6px}div{padding:6px 9px}header:after{content:"♥"}}
          @media(prefers-reduced-motion:no-preference){
            article{animation:arrive .21s ease-out}
            article:last-child svg{animation:hop .35s steps(3) 2}
            .intro:last-child svg{animation:hop 2s steps(4) infinite}
            .thinking svg{animation:hop 1.3s steps(4) infinite}
            .thinking svg:last-child{animation-delay:-.65s}
            .thinking i{animation:hop .95s infinite}
            .thinking i:nth-child(2){animation-delay:.13s}
            .thinking i:nth-child(3){animation-delay:.26s}
            .eye{animation:blink 3s steps(1) infinite}
            .dog .eye,.thinking svg:last-child .eye{animation-delay:-1.2s}
            @keyframes blink{94%{opacity:0}98%{opacity:1}}
            @keyframes hop{50%{transform:translateY(-4px)}}
            @keyframes arrive{from{opacity:.1;transform:translateY(6px)}}
          }
        </style>
        <section><header></header><main role="log" aria-live="polite" aria-label="Arcade conversation"></main></section>`
      this.log = root.querySelector('main')
      this._mode = 'debate'
      this.reply = ''
    }
    get mode(){return this._mode}
    set mode(value){
      this._mode = Object.hasOwn(games,value) ? value : 'debate'
      this.reply = ''
    }
    get reply(){return this._reply}
    set reply(value){
      this.active = false
      this.rows = []
      this._reply = String(value || '').trim()
      const [title,headline,sub] = games[this.mode]
      this.shadowRoot.querySelector('header').textContent = title
      this.log.replaceChildren()
      if (this._reply) {
        this.draw(this._reply, true, false)
        this.log.scrollTop = 0
      } else {
        const intro = this.row('intro',headline)
        intro.querySelector('span').textContent = sub
        this.log.append(intro)
      }
    }
    row(kind,label){
      const actor = ['cat','dog','intro'].includes(kind)
      const row = document.createElement(actor ? 'article' : 'div')
      row.className = kind
      row.innerHTML = actor ? mascot(Number(kind==='dog'))+'<div><b></b><span></span></div>' : '<b></b><span></span>'
      row.querySelector('b').textContent = label
      return row
    }
    begin(topic){
      this.log.querySelector('.intro')?.remove()
      this.log.querySelector('.thinking')?.remove()
      this.rows = []
      this.active = true
      this._reply = ''
      this.lastCue = -Infinity
      const question = document.createElement('div')
      question.className = 'question'
      question.textContent = topic
      const thinking = document.createElement('aside')
      thinking.className = 'thinking'
      thinking.setAttribute('role','status')
      thinking.setAttribute('aria-label','Waiting for Cat and Dog')
      const dots = '<div><i></i><i></i><i></i></div>'
      thinking.innerHTML = mascot(0)+dots+dots+mascot(1)
      this.log.append(question,thinking)
      this.log.scrollTop = this.log.scrollHeight
    }
    stream(text){
      if(this.active && text && text!==this._reply){
        this._reply = text
        this.draw(text,false,true)
      }
    }
    finish(text){
      if(!this.active)return
      this._reply = String(text || '').trim()
      if(!this._reply)return this.fail('No dialogue returned.')
      this.draw(this._reply,true,true)
      this.active = false
    }
    fail(message){
      if(!this.active)return
      this.active = false
      this.log.querySelector('.thinking')?.remove()
      const row = this.row('failure','Round interrupted')
      row.querySelector('span').textContent = message
      this.log.append(row)
      this.log.scrollTop = this.log.scrollHeight
    }
    draw(text,final,sound){
      const pinned = this.log.scrollHeight-this.log.scrollTop-this.log.clientHeight < 24
      // Providers can stream partial labels or collapse the four lines into one.
      const labels = [...text.matchAll(/(?:^|\s)\*{0,2}(CAT|DOG|VERDICT)\*{0,2}[ \t]*:\*{0,2}/gi)]
      const parts = []
      if(!labels.length && !final)return
      const preface = text.slice(0,labels[0]?.index ?? text.length).trim()
      if(preface)parts.push(['reply',preface])
      for(const [i,label] of labels.entries()){
        let body = text.slice(label.index+label[0].length,labels[i+1]?.index)
        if(!final && i===labels.length-1)body=body.replace(/\s\*{0,2}(?:C|CA|CAT|D|DO|DOG|V|VE|VER|VERD|VERDI|VERDIC|VERDICT)\*{0,2}\s*$/,'')
        if(body.trim())parts.push([label[1].toLowerCase(),body.trim()])
      }
      if(!parts.length && !final)return
      if(!parts.length)parts.push(['reply',text])
      this.log.querySelector('.thinking')?.remove()
      let cue
      for(const [index,[kind,body]] of parts.entries()){
        let row = this.rows[index]
        if(!row || row.className!==kind){
          const next = this.row(kind,kind)
          if(row)row.replaceWith(next)
          else this.log.append(next)
          row = this.rows[index] = next
          if(kind==='cat'||kind==='dog')cue=kind
        }
        const span = row.querySelector('span')
        if(span.textContent!==body){
          span.textContent = body
          if(!final && !cue && (kind==='cat'||kind==='dog'))cue='tick'
        }
      }
      while(this.rows.length>parts.length)this.rows.pop().remove()
      if(pinned)this.log.scrollTop = this.log.scrollHeight
      const now = performance.now()
      if(sound && cue && this.isConnected && (cue!=='tick'||now-this.lastCue>170)){
        this.lastCue = now
        this.dispatchEvent(new CustomEvent('turn-cue',{detail:cue}))
      }
    }
  }
  customElements.define('turn-arcade',TurnArcade)
})()
