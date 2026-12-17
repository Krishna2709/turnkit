const {test} = require('node:test')
const assert = require('node:assert/strict')
require('./turnkit.js')
const {correct,pronounce} = globalThis.Turnkit
test('both directions are case insensitive and single pass',()=>{
  const rules = [{term:'β',heard:'a',say:'b'},{term:'b',heard:'β',say:'bee'}]
  assert.equal(correct('A β A',rules),'β b β')
  assert.equal(pronounce('Β B',rules),'b bee')
})
test('whole tokens, longer phrases and exact punctuation',()=>{
  const rules = [{term:'$&',heard:'c++'},{term:'Z',heard:'c++ api'},{term:'X',heard:'π'}]
  assert.equal(correct('C++ API. c++, xc++ ππ π2 _π π.',rules),'Z. $&, xc++ ππ π2 _π X.')
})
test('safe fallback and limits',()=>{
  assert.equal(correct('hey',[{term:'hey'}]),'hey')
  assert.throws(()=>correct('',Array(501).fill({})),RangeError)
  assert.throws(()=>pronounce('',[{term:'a'.repeat(161)}]),TypeError)
  assert.throws(()=>pronounce('',[{say:'a\nb'}]),TypeError)
  assert.equal(correct('b',Array(500).fill({term:'a'.repeat(160),heard:'b'})),'a'.repeat(160))
})
