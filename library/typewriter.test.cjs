const {test} = require('node:test')
const assert = require('node:assert/strict')
require('./typewriter.js')
const {strike, bind} = globalThis.TurnKeys
class Context {
  sampleRate = 48000
  currentTime = 1
  destination = {}
  createBuffer(_,n) {
    const data = new Float32Array(n)
    return {getChannelData: () => data}
  }
  createBufferSource() {
    return {connect(dest){this.dest=dest}, start(at){this.at=at}}
  }
}

test('scheduled sounds have bounded peaks, distinct attacks and a fading tail',()=>{
  const ctx = new Context()
  const attacks = new Set()
  const bus = {}
  for (const kind of ['key','space','backspace','return']) {
    for(let i=0;i<4;i++){
      const source = strike(ctx,kind,2,bus)
      assert.equal(source.at,2)
      assert.equal(source.dest,bus)
      const data=source.buffer.getChannelData(0)
      const peak=Math.max(...data.map(Math.abs))
      assert.ok(peak>0.1 && peak<1)
      assert.ok(data.slice(-64).every(x=>Math.abs(x)<0.002))
      if (!i) attacks.add(data[650])
    }
  }
  assert.equal(attacks.size,4)
})

test('editable fields only, lazy context, no passwords or shortcuts and cleanup', t=>{
  let opened=0,closed=0,played=0
  const old=globalThis.AudioContext
  t.after(()=>{globalThis.AudioContext=old})
  globalThis.AudioContext=class extends Context {
    constructor(){super();opened++}
    createBufferSource(){return {connect(){},start(){played++}}}
    async close(){closed++}
  }
  let down
  const unbind=bind({addEventListener(_,fn){down=fn},removeEventListener(){down=null}})
  const target={tagName:'TEXTAREA'}
  down({target:{tagName:'INPUT',type:'password'},key:'a'})
  down({target:{tagName:'DIV'},key:'a'})
  down({target,key:'a',ctrlKey:true})
  down({target,key:'Shift'})
  down({target,key:'a',isComposing:true})
  assert.equal(opened,0)
  down({target,key:' '})
  down({target:{isContentEditable:true},key:'Enter'})
  down({target:{tagName:'INPUT',type:'text'},key:'x'})
  assert.equal(played,3)
  assert.equal(opened,1)
  unbind()
  unbind()
  assert.equal(closed,1)
  assert.equal(down,null)
})
