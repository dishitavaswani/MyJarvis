import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createRequire} from 'node:module'
import {buildSync} from 'esbuild'
import {_electron as electron} from 'playwright-core'

test('Main and project chat answer from the live build record with no model requests',async()=>{
  mkdirSync('.test-run',{recursive:true})
  const profile=mkdtempSync(resolve('.test-run','progress-'))
  const outfile=join(profile,'seed.cjs')
  buildSync({entryPoints:['core/store.ts'],bundle:true,platform:'node',outfile})
  const {Chat}=createRequire(import.meta.url)(outfile)
  const chat=new Chat(join(profile,'chat.sqlite'))
  const project=chat.create('Counter')
  chat.mute(true)
  chat.db.prepare('INSERT INTO runs VALUES(?,?,?)').run(project,1,JSON.stringify({
    project,revision:1,state:'Checked',tasks:[{attempts:[{}]}],index:1,reviewable:true,updated:Date.now()
  }))
  chat.db.close()
  const app=await electron.launch({executablePath:process.env.MYJARVIS_TEST_EXE,args:['--user-data-dir='+profile]})
  try{
    const page=await app.firstWindow()
    await page.waitForSelector('textarea:not([readonly])')
    await app.evaluate(()=>{
      const original=globalThis.fetch
      globalThis.generations=0
      globalThis.fetch=(url,options)=>{
        if(options?.method==='POST'){
          globalThis.generations++
          throw Error('Test blocked generation')
        }
        return original(url,options)
      }
    })
    const times=[]
    for(const scope of [1,project]){
      await page.evaluate(id=>window.jarvis.open(id),scope)
      for(let n=0;n<3;n++){
        const start=performance.now()
        const reply=await page.evaluate(q=>window.jarvis.ask(q),scope===1?'Status of Counter?':'Project status')
        times.push(Math.round(performance.now()-start))
        assert.match(reply.at(-1).content,/Counter .*Checked.*1 of 1.*review/)
      }
    }
    assert.equal(await app.evaluate(()=>globalThis.generations),0)
    console.log('Six round trips in ms',times)
  }finally{await app.close()}
})
