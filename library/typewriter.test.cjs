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

test('letter keys land in the first 6 ms and settle quickly',()=>{
  for(const rate of [44100,48000]){
    const ctx=new Context()
    ctx.sampleRate=rate
    for(let variant=0;variant<4;variant++){
      const data=strike(ctx).buffer.getChannelData(0)
      const peak=Math.max(...data.map(Math.abs))
      const rms=(a,b)=>{
        const segment=data.slice(Math.round(rate*a),Math.round(rate*b))
        return Math.sqrt(segment.reduce((sum,x)=>sum+x*x,0)/segment.length)
      }
      assert.ok(data.map(Math.abs).indexOf(peak)<rate*0.006)
      assert.ok(rms(0,0.005)>0.075)
      assert.ok(rms(0.035,0.060)<0.012)
    }
  }
})

test('reply cues are soft, cached, and distinguish speakers from completion',()=>{
  const {cue} = globalThis.TurnKeys
  const ctx = new Context()
  assert.throws(()=>cue(ctx,'constructor'),TypeError)
  for (const rate of [44100,48000]){
    const audio = new Context()
    audio.sampleRate = rate
    const samples = {}
    for(const kind of ['cat','dog','tick','done']){
      const source = cue(audio,kind)
      assert.equal(source.at,audio.currentTime)
      assert.equal(source.dest,audio.destination)
      assert.equal(cue(audio,kind).buffer,source.buffer)
      const data = samples[kind] = source.buffer.getChannelData(0)
      const peak = Math.max(...data.map(Math.abs))
      assert.ok(peak > .01 && peak < .1)
      assert.ok(data.slice(-8).every(x=>Math.abs(x)<.0001))
    }
    const crossings = data=>data.slice(1,Math.floor(rate*.03)).reduce(
      (n,x,i)=>n+Number(x>0 && data[i]<=0),0)
    assert.ok(crossings(samples.cat)>crossings(samples.dog))
    assert.ok(samples.tick.length<rate*.025)
    const peakAt=t=>Math.max(...samples.done.slice(rate*t,rate*(t+.01)).map(Math.abs))
    assert.ok(peakAt(.01)>.04 && peakAt(.11)>.04 && peakAt(.08)<.03)
  }
})
