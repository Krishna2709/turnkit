// Drive the actual capture state machine with 32 ms PCM frames.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
let port
const window={addEventListener(){}}
const document={currentScript:{src:'audio.js'},addEventListener(){}}
class AudioContext {
  sampleRate=16000
  audioWorklet={addModule:async()=>{}}
  async resume(){}
  async close(){}
  createMediaStreamSource(){return {connect(target){return target},disconnect(){}}}
}
class AudioWorkletNode {
  constructor(){this.port=port={close(){}}}
  connect(){}
  disconnect(){}
}
const navigator={mediaDevices:{getUserMedia:async()=>({getTracks:()=>[],getAudioTracks:()=>[{}]})}}
vm.runInNewContext(fs.readFileSync('audio.js','utf8'),{AudioContext,AudioWorkletNode,window,document,navigator,setTimeout,clearTimeout,TextEncoder,btoa})
async function test(){
  let completed=[]
  const start=()=>window.voiceAudio.record(true,(audio,limit)=>completed.push(limit),msg=>assert.fail(msg))
  const feed=(n,level)=>{for(let i=0;i<n;i++)port.onmessage?.({data:new Float32Array(512).fill(level)})}
  await start()
  feed(16,0.1)
  feed(63,0)
  assert.equal(completed.length,0)
  feed(16,0.1)
  feed(156,0)
  assert.equal(completed.length,0)
  feed(1,0)
  assert.deepEqual(completed,[false])
  await start()
  feed(1875,0.1)
  assert.deepEqual(completed,[false,true])
  await start()
  feed(10,0.1)
  window.voiceAudio.finish()
  assert.deepEqual(completed,[false,true,false])
  console.log('Passed 2.016 s pause, speech reset, 4.992 s hold, 5.024 s endpoint, 60 s limit and manual finish')
  const {record, monitor, cancel, stopMonitor, finish}=window.voiceAudio
  const bytes=audio=>Buffer.from(audio,'base64').length
  const segments=[], ends=[]
  const thinking=()=>record('thinking',(audio,limit)=>ends.push([bytes(audio),limit]),assert.fail,null,a=>segments.push(bytes(a)))
  await thinking()
  feed(938,0.1)
  assert.deepEqual(segments,[960044])
  feed(938,0)
  finish()
  assert.deepEqual(ends,[[0,false]])
  await thinking()
  feed(18750,0)
  assert.deepEqual(ends[1],[0,true])
  await thinking()
  feed(5,0.1)
  finish()
  assert.deepEqual(ends[2],[5164,false])
  assert.equal(segments.length,1)
  let interrupts=0
  const listen=()=>monitor(()=>interrupts++,assert.fail)
  await listen()
  feed(9,0.1)
  assert.equal(interrupts,0)
  feed(4,0.1)
  assert.equal(interrupts,1)
  const before=port
  await thinking()
  assert.equal(port,before)
  stopMonitor()
  finish()
  assert.deepEqual(ends[3],[44+13*1024,false])
  await listen()
  stopMonitor()
  feed(15,0.1)
  assert.equal(interrupts,1)
  await listen()
  feed(15,0.1)
  cancel()
  await thinking()
  finish()
  assert.deepEqual(ends[4],[0,false])
  console.log('Passed 30s chunks, silent segments, final tail, 10min limit, monitor trigger, handoff, stop and cancel')
}
test()
