/* Turnkit • load once as a classic script or a side-effect import */
(() => {
  'use strict'
  const fields = ['term', 'heard', 'say']
  const modes = [
    ['think', 'Think aloud'], ['research', 'Research'], ['screen', 'Ask screen'],
    ['team', 'Agent team'], ['dictionary', 'Pronunciation']
  ]
  function normalize(entries) {
    if (!Array.isArray(entries) || entries.length > 500) throw new RangeError('Use up to 500 entries.')
    return entries.map(row => Object.fromEntries(fields.map(key => {
      const value = row?.[key] ?? ''
      if (typeof value !== 'string' || value.length > 160 || /[\r\n]/.test(value))
        throw new TypeError('Use one line of up to 160 characters per field.')
      return [key, value.trim()]
    })))
  }

  function replace(text, entries, from, to) {
    const rules = new Map()
    for (const row of normalize(entries)) {
      if (row[from] && row[to]) rules.set(row[from].toLowerCase(), row[to])
    }
    if (!rules.size) return text
    const patterns = [...rules.keys()].sort((a,b) => b.length - a.length)
      .map(key => key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    const token = '[\\p{L}\\p{M}\\p{N}_]'
    const matcher = new RegExp('(?<!' + token + ')(?:' + patterns.join('|') + ')(?!' + token + ')','giu')
    return text.replace(matcher, match => rules.get(match.toLowerCase()) ?? match)
  }
  globalThis.Turnkit = Object.freeze({
    correct: (text, entries = []) => replace(text, entries, 'heard', 'term'),
    pronounce: (text, entries = []) => replace(text, entries, 'term', 'say')
  })
  if (!globalThis.customElements) return

  const style = `
    :host { display:block; color:var(--turn-ink,inherit); font:inherit; font-size:13px;
      --accent:var(--turn-accent,#9460ef); --line:color-mix(in srgb,currentColor 19%,transparent) }
    :host([hidden]) {display:none!important}
    * {box-sizing:border-box}
    input,button {min-width:0; color:inherit; font:inherit; border:1px solid var(--line);
      border-radius:8px; padding:7px 9px; background:transparent}
    button {cursor:pointer; font-weight:500; line-height:1.25}
    button:hover {background:color-mix(in srgb,var(--accent) 14%,transparent);border-color:var(--accent)}
    :focus-visible {outline:2px solid var(--accent);outline-offset:1px}
  `
  function mount(host, css, markup) {
    const root = host.attachShadow({mode:'open'})
    root.innerHTML = '<style>' + style + css + '</style>' + markup
    return root
  }
  function emit(host, name, detail) {
    host.dispatchEvent(new CustomEvent(name,{detail,bubbles:true,composed:true}))
  }

  class Wave extends HTMLElement {
    constructor() {
      super()
      this.levels = Array(7).fill(0)
      this.bars = mount(this,`
        :host {display:inline-flex;gap:2px;height:18px;align-items:center;vertical-align:middle}
        i {width:3px;height:3px;background:var(--accent);border-radius:3px;transition:height 70ms linear}
        @media(prefers-reduced-motion:reduce){i{transition:none}}
      `, '<i></i>'.repeat(7)).querySelectorAll('i')
    }
    get value() { return this.levels[6] }
    set value(n) {
      this.levels.shift()
      this.levels.push(Number.isFinite(n) ? Math.max(0,Math.min(1,n)) : 0)
      this.bars.forEach((bar,i) => bar.style.height = 3 + Math.round(Math.sqrt(this.levels[i])*12) + 'px')
    }
  }

  class Modes extends HTMLElement {
    constructor() {
      super()
      const root = mount(this,`
        :host {font:inherit; font-size:13px}
        button {display:flex;align-items:center;gap:11px;width:100%;height:36px;
          border:none;padding:0 11px;text-align:left;letter-spacing:-.01em;
          transition:background-color .14s,box-shadow .14s}
        button:is(:hover,:focus-visible) {background:color-mix(in srgb,var(--tint) 11%,transparent);
          box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--tint) 8%,transparent)}
        button:active {background:color-mix(in srgb,var(--tint) 19%,transparent)}
        button:focus-visible {outline-offset:-2px}
        svg {flex:none;display:block}
        .icon {color:color-mix(in srgb,var(--tint) 72%,currentColor);transition:color .14s}
        .next {margin-left:auto;opacity:.27;transition:opacity .14s,transform .14s}
        button:is(:hover,:focus-visible) .next {opacity:.8;transform:translateX(2px)}
        button:is(:hover,:focus-visible) .icon {color:var(--tint)}
        h3 {display:flex;align-items:center;height:35px;margin:4px 10px 0;gap:8px;
          font:inherit;font-size:11px;font-weight:600;letter-spacing:.04em;
          color:color-mix(in srgb,currentColor 66%,transparent)}
        h3::after {content:"";flex:1;height:1px;background:var(--line)}
        @media(prefers-reduced-motion:reduce){.next,.icon,button{transition:none}}
      `, '')
      const icons = {
        think: ['#9273df','M3 10v4m4-8v12M12 3v18m5-14v10m4-7v4'],
        research: ['#4e9bc7','M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6M7 10a3 3 0 0 1 3-3'],
        screen: ['#529f96','M4 4h16q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM12 17v4m-4 0h8M6 11V8h4'],
        team: ['#9873c6','M12 8a3 3 0 1 1 0-6 3 3 0 1 1 0 6Zm0 0v4m-7 3v-3h14v3M5 21a3 3 0 1 1 0-6 3 3 0 1 1 0 6Zm14 0a3 3 0 1 1 0-6 3 3 0 1 1 0 6Z'],
        dictionary: ['#708ab5','M3 9h4l6-5v16l-6-5H3ZM17 9q3 3 0 6m3-9q5 6 0 12'],
        debate: ['#6f90ce','M4 3h10q2 0 2 2v6q0 2-2 2H8l-5 4v-4q-1 0-1-2V5q0-2 2-2Zm15 5q3 0 3 2v6q0 2-2 2v4l-5-4h-5q-2 0-2-2'],
        devil: ['#c66a87','M5 8 3 3l6 3a10 10 0 0 1 6 0l6-3-2 5a8.5 8.5 0 1 1-14 0ZM8 11l2 1m6-1-2 1m-5 4q3 2 6-1'],
        roast: ['#d98950','M9 21a8 8 0 0 1-4-12l2 3q6-5 4-10 6 3 6 10l2-4q5 9-4 13m-6 0q-2-3 3-7 5 4 3 7'],
        founder: ['#499e8e','M3 6h18v13H3ZM8 6V3h8v3M3 11q9 4 18 0m-9 1v3']
      }
      const arcade = [['debate','Debate'],['devil','Devil’s advocate'],['roast','Roast my code'],['founder','Honest cofounder']]
      for (const [key,label] of [...modes,...arcade]) {
        if (key === 'debate') {
          const heading = document.createElement('h3')
          // A tiny calico cat, drawn on a 12 by 10 grid.
          heading.innerHTML = `<svg aria-hidden="true" width="18" height="15" viewBox="0 0 12 10" shape-rendering="crispEdges">
            <path fill="#d79056" d="M1 0h2v1h1v1h4V1h1V0h2v4h1v4h-2v1H2V8H0V4h1Z"/>
            <path fill="#ffe2ba" d="M5 2h2v3h1v1h2v2H9v1H3V8H2V6h2V5h1Z"/>
            <path fill="#513f58" d="M2 4h2v2H2zm6 0h2v2H8zM5 6h2v1H5z"/>
          </svg>Arcade`
          root.append(heading)
        }
        const [tint,path] = icons[key]
        const button = document.createElement('button')
        button.dataset.mode = key
        button.type = 'button'
        button.style.setProperty('--tint',tint)
        button.innerHTML = `<svg class="icon" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>
          ${label}
          <svg class="next" aria-hidden="true" width="12" height="12" viewBox="0 0 12 12"><path d="m4.5 3 3 3-3 3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`
        button.onclick = () => emit(this,'turn-mode',key)
        root.append(button)
      }
    }
  }

  class Dictionary extends HTMLElement {
    constructor() {
      super()
      this.root = mount(this,`
        form {display:grid;gap:9px}
        #rows {max-height: min(40vh,320px); overflow:auto; padding:3px}
        .row {display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) auto;align-items:end;gap:4px}
        .row+.row {margin-top:9px}
        label {font-size:11px}
        input {display:block;margin-top:3px;width:100%;font-size:13px;padding:7px 5px}
        footer {display:flex;justify-content:space-between;gap:5px}
        [type=submit] {background:color-mix(in srgb,var(--accent) 20%,transparent)}
        #rows:empty {display:none}
        @container (max-width:255px) {.row {grid-template-columns:1fr}}
        form {container-type:inline-size}
      `, `<form><div id="rows"></div><footer><button type="button">+ Add word</button>
          <button type="submit">Save</button></footer></form>`)
      this.rows = this.root.querySelector('#rows')
      this.add = this.root.querySelector('footer button')
      this.add.onclick = () => this.appendRow({}).focus()
      this.root.querySelector('form').onsubmit = event => {
        event.preventDefault()
        const invalid = this.entries.findIndex(row => !row.heard && !row.say)
        if (invalid !== -1) {
          const input = this.rows.children[invalid].querySelector('[name=heard]')
          input.setCustomValidity('Enter what you heard or how to say this word.')
          input.reportValidity()
          return
        }
        emit(this,'turn-save',this.entries)
      }
      this.entries = []
    }
    set entries(rows) {
      const data = normalize(rows)
      this.rows.replaceChildren()
      this.add.disabled = false
      for (const row of data) this.appendRow(row)
    }
    get entries() {
      return normalize(Array.from(this.rows.children, row =>
        Object.fromEntries(Array.from(row.querySelectorAll('input'),input => [input.name,input.value]))))
    }
    appendRow(data) {
      const row = document.createElement('div')
      row.className = 'row'
      row.innerHTML = `<label>Term<input name="term" required pattern=".*\\S.*"></label>
        <label>Heard<input name="heard"></label><label>Say<input name="say"></label>
        <button type="button" aria-label="Remove word">×</button>`
      for (const field of row.querySelectorAll('input')) {
        field.maxLength = 160
        field.value = data[field.name] || ''
      }
      row.oninput = () => row.querySelector('[name=heard]').setCustomValidity('')
      row.querySelector('button').onclick = () => {
        row.remove()
        this.add.disabled = false
      }
      this.rows.append(row)
      this.add.disabled = this.rows.childElementCount >= 500
      return row.querySelector('input')
    }
  }

  for (const [name, component] of [['turn-wave',Wave],['turn-modes',Modes],['turn-dictionary',Dictionary]]) {
    if (!customElements.get(name)) customElements.define(name,component)
  }
})()
