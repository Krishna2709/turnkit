const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined})
try{
 const p=await browser.newPage({viewport:{width:960,height:830},colorScheme:'dark'})
 p.setDefaultTimeout(6500)
 const errors=[]
 p.on('pageerror',error=>errors.push(error.message))
 await p.goto(require('node:url').pathToFileURL(require('node:path').join(__dirname,'index.html')).href)
 await p.evaluate(()=>{
  window.cues=[]
  const orig=TurnKeys
  window.TurnKeys={...orig,cue(ctx,k){cues.push(k);return orig.cue(ctx,k)}}
 })
 await p.click('#tools');await p.click('[data-mode=debate]')
 await p.fill('#gameInput','Should we reward daily watering?')
 await p.press('#gameInput','Enter')
 await p.waitForSelector('.thinking')
 await p.waitForSelector('article.dog')
 await p.waitForSelector('#rounds')
 for(const name of ['Another round','Switch sides','Summarize']){
  await p.getByText(name,{exact:true}).click()
  assert.ok(await p.inputValue('#gameInput'))
  await p.click('#play');await p.waitForSelector('#rounds')
 }
 assert.equal(await p.locator('.verdict').count(),4)
 const log=await p.evaluate(()=>cues)
 console.log('four rounds',log.length,log.slice(0,16))
 assert.equal(log.filter(k=>k==='done').length,4)
 await p.click('#exit')
 await p.evaluate(()=>{
   const emit=()=>{sync();state.busy=true;state.replyId=null;sync();state.busy=false;state.replyId=String(Math.random());state.replyText='Done';sync();sync()}
   window.emit=emit
   emit()
 })
 assert.equal(await p.evaluate(()=>cues.filter(k=>k==='done').length),5)
 await p.click('#tools');await p.click('#replySound');await p.evaluate(()=>emit())
 assert.equal(await p.evaluate(()=>cues.filter(k=>k==='done').length),5)
 assert.deepEqual(errors,[])
 for(const kind of ['cat','dog','tick'])assert.ok(log.includes(kind))
 console.log('one cue for regular reply, muted reply silent')
}finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)})
