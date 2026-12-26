import {test} from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {mkdtempSync,mkdirSync} from 'node:fs'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import {_electron as electron} from 'playwright-core'

mkdirSync('.test-run',{recursive:true})
const profile=mkdtempSync(resolve('.test-run','research-'))
await build({entryPoints:['core/research.ts','core/models.ts'],outdir:profile,platform:'node',bundle:true,outExtension:{'.js':'.cjs'}})
const require=createRequire(import.meta.url)
const {report,researchPlan}=require(resolve(profile,'research.cjs'))
const {chatCompletion}=require(resolve(profile,'models.cjs'))

test('Reports distinguish evidence, duplicates, unsupported citations and missing pages',async()=>{
  assert.equal(researchPlan('how are you?'),undefined)
  assert.equal(researchPlan('/demo latest news'),undefined)
  assert.equal(researchPlan('latest news').query,'latest news')
  assert.deepEqual(researchPlan('Compare https://example.org/a.').links,['https://example.org/a'])
  const a={title:'A',text:'ten items',url:'https://a.example'}
  const b={title:'B',text:'nine items',url:'https://b.example'}
  const missing={title:'C',text:'',url:'https://c.example'}
  const result=await report('compare counts',[a,b,a,missing],async (messages,format)=>{
    assert.equal(JSON.parse(messages[1].content).evidence.length,2)
    assert.deepEqual(format.required,['source1','source2','comparison'])
    return JSON.stringify({comparison:'Counts differ.',source1:'A reports ten',source2:'B reports nine'})
  })
  assert.match(result,/Counts differ\.\s+A reports ten \[1\]\s+B reports nine \[2\]/)
  assert.match(result,/Could not read\nhttps:\/\/c.example/)
  assert.doesNotMatch(await report('counts',[a,b],async()=>JSON.stringify({source1:'Fake [3]',source2:'nine',comparison:'Counts differ'})),/Fake/)
  assert.match(await report('counts',[a,a],async()=>'Ten [1]'),/only one/)
  assert.match(await report('counts',[missing],assert.fail),/couldn’t read/)
})

test('Public reader rejects private addresses and ignores executable markup',()=>{
  execFileSync('python.exe',['-I','-B','-c',String.raw`
import sys
sys.path.insert(0,'workers')
import research as r
for url in ['https://127.0.0.1/', 'https://10.1.1.1/', 'https://user:pass@example.org', 'http://example.org']:
    try: r.fetch(url)
    except ValueError: continue
    raise AssertionError(url)
assert r.Page('<script>bad</script><p>good</p>').lines == ['good']
`])
})

test('Split UTF-8 survives streaming and incomplete replies fail',async t=>{
  const bytes=Buffer.from('{"message":{"content":"Hi 🎉"}}\n{"done":true}')
  const split=bytes.indexOf(240)+1
  t.mock.method(globalThis,'fetch',async()=>new Response(new ReadableStream({
    start(c){c.enqueue(bytes.subarray(0,split));c.enqueue(bytes.subarray(split));c.close()}
  })))
  const updates=[]
  assert.equal(await chatCompletion('demo',{},undefined,s=>updates.push(s)),'Hi 🎉')
  assert.deepEqual(updates,['Hi 🎉'])
  fetch.mock.mockImplementation(async()=>new Response('{"message":{"content":"half"}}\n'))
  await assert.rejects(chatCompletion('demo',{},undefined,()=>{}),/Incomplete/)
})

test('Stop preserves typed follow-up and declined research stays local',async()=>{
  const app=await electron.launch({args:['--user-data-dir='+profile,'.']})
  try{
    const page=await app.firstWindow()
    await page.waitForSelector('textarea:not([readonly])')
    await app.evaluate(({dialog})=>{
      dialog.showMessageBox=async(_,options)=>{globalThis.preview=options.detail;return {response:0}}
      const original=globalThis.fetch
      globalThis.fetch=(url,opts)=>String(url).endsWith('/chat')?new Response(new ReadableStream({
        start(c){
          c.enqueue(new TextEncoder().encode('{"message":{"content":"Thinking aloud"}}\n'))
          opts.signal.addEventListener('abort',()=>c.error(Error('Stopped')))
        }
      })):original(url,opts)
    })
    const box=page.locator('textarea')
    await box.fill('Hello Jarvis')
    await box.press('Enter')
    await page.locator('.stream').waitFor()
    await box.fill('Research: plant growth')
    await page.getByRole('button',{name:'Stop',exact:true}).click()
    await page.waitForSelector('.composer[aria-busy="false"]')
    assert.equal(await box.inputValue(),'Research: plant growth')
    await box.press('Enter')
    await page.waitForSelector('.composer[aria-busy="false"]')
    assert.match(await app.evaluate(()=>globalThis.preview),/^plant growth/)
    const state=await page.evaluate(()=>window.jarvis.load())
    assert.equal(state.messages.length,0)
    assert.equal(state.draft,'Research: plant growth')
  }finally{await app.close()}
})
