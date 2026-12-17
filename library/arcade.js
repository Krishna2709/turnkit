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
      palette[v] ? `<path fill="${palette[v]}" d="M${x} ${y}h1v1h-1z"/>` : '')).join('')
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
          main{max-height:208px;overflow:auto;scrollbar-width:thin;scrollbar-color:#655e96 transparent;padding:13px;background-image:radial-gradient(#8274bd29 .9px,transparent 1px);background-size:12px 12px}
          article{display:flex;align-items:flex-start;gap:12px;--ink:var(--mint)}
          article+article{margin-top:14px}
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
      clearTimeout(this.timer)
      this._reply = String(value || '').trim()
      const [title,headline,sub] = games[this.mode]
      this.shadowRoot.querySelector('header').textContent = title
      this.log.replaceChildren()
      if (!this._reply) {
        this.add(0,headline,sub,true)
        return
      }
      const lines = []
      for(const line of this._reply.split(/\r?\n/)){
        if(!line.trim()) continue
        const match = line.match(/^\s*\**(CAT|DOG)\**\s*:\**\s*(.*)/i)
        if(match) lines.push([Number(match[1].toUpperCase()==='DOG'),match[2]])
        else if(lines.length) lines.at(-1)[1] += ' '+line.trim()
        else lines.push([0,line.trim()])
      }
      const next = () => {
        const [i,text] = lines.shift()
        this.add(i,i?'Dog':'Cat',text)
        if(lines.length) this.timer=setTimeout(next,Math.min(2400,900+text.length*16))
      }
      if(matchMedia('(prefers-reduced-motion: reduce)').matches || !this.isConnected){
        for(const [i,text] of lines) this.add(i,i?'Dog':'Cat',text)
        this.log.scrollTop=0
      } else next()
    }
    add(i,label,text,intro=false){
      const pinned = this.log.scrollHeight-this.log.scrollTop-this.log.clientHeight < 12
      const row = document.createElement('article')
      row.className = intro?'intro':i?'dog':'cat'
      row.innerHTML = mascot(i)+'<div><b></b><span></span></div>'
      row.querySelector('b').textContent = label
      row.querySelector('span').textContent = text
      this.log.append(row)
      if(pinned) this.log.scrollTop = Math.min(this.log.scrollHeight,this.log.scrollHeight-row.offsetHeight-20)
    }
    disconnectedCallback(){clearTimeout(this.timer)}
  }
  customElements.define('turn-arcade',TurnArcade)
})()
