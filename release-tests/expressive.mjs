import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdirSync,mkdtempSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {buildSync} from 'esbuild'
import childProcess from 'node:child_process'
import {_electron as electron} from 'playwright-core'

mkdirSync('.test-run',{recursive:true})
const root=mkdtempSync(resolve('.test-run','expression-'))
const outfile=join(root,'speech.cjs')
buildSync({entryPoints:['desktop/voice.ts'],bundle:true,platform:'node',outfile})
const speech=createRequire(import.meta.url)(outfile)

test('Installed Windows voices honor delivery and produce distinct local samples',async t=>{
  const names=await speech.installedSpeakers()
  assert.ok(names.length)
  console.log(root)
  const spawn=childProcess.spawn
  let file
  t.mock.method(childProcess,'spawn',(exe,args,options)=>{
    const command=args.at(-1).replace('try{$v.SpeakSsml($data.ssml)}catch{$v.Speak($data.plain)}',
      'if($v.Voice.Name -ne $data.voice){throw "Voice mismatch"}; $v.SetOutputToWaveFile($env:JARVIS_WAV); $v.SpeakSsml($data.ssml)')
    assert.ok(command.includes('SetOutputToWaveFile'))
    return spawn(exe,[...args.slice(0,-1),command],{...options,env:{...process.env,JARVIS_WAV:file}})
  })
  const samples=new Set()
  for(const [index,voice] of names.entries()){
    const durations=[]
    for(const [style,mood] of [['Direct','task'],['Warm','support'],['Cinematic','conversation'],['Warm','success']]){
      file=join(root,index+'-'+style+'-'+mood+'.wav')
      const line='The build is ready, would you like to try it now?'
      let failed=false
      await new Promise(resolve=>speech.speak(line,()=>{failed=true},resolve,{style,voice,mood}))
      assert.equal(failed,false)
      const bytes=readFileSync(file)
      assert.equal(bytes.toString('ascii',0,4),'RIFF')
      const seconds=bytes.readUInt32LE(bytes.indexOf('data')+4)/bytes.readUInt32LE(28)
      assert.ok(seconds>0.5)
      durations.push(seconds)
      samples.add(bytes.subarray(44).toString('base64'))
    }
    console.log(voice,durations.map(s=>s.toFixed(2)))
    assert.ok(durations[1]>durations[0],'Supportive reply should be slower than direct')
  }
  assert.ok(samples.size>=names.length*2)
})

test('Voice choice survives restart, rejects unknown voices and respects mute',async()=>{
  const profile=join(root,'profile')
  const launch=()=>electron.launch({executablePath:process.env.MYJARVIS_TEST_EXE,args:['--user-data-dir='+profile]})
  let app=await launch()
  try{
    const page=await app.firstWindow()
    await page.waitForSelector('textarea:not([readonly])')
    await page.getByLabel('Mute',{exact:true}).click()
    await page.getByRole('button',{name:'Personalize'}).click()
    const select=page.getByLabel('Offline voice')
    await select.locator('option').nth(1).waitFor({state:'attached'})
    const name=await select.locator('option').last().innerText()
    await select.selectOption({label:name})
    await page.waitForFunction(name=>document.querySelector('[aria-label="Offline voice"]').value===name,name)
    await page.getByText('Preview voice',{exact:true}).click()
    await page.getByText('Unmute Jarvis to hear the preview.').waitFor()
    await assert.rejects(page.evaluate(()=>window.jarvis.speakers('not installed')))
    await app.close()
    app=await launch()
    const reopened=await app.firstWindow()
    await reopened.waitForSelector('textarea:not([readonly])')
    assert.equal(await reopened.evaluate(async()=>(await window.jarvis.speakers()).selected),name)
    assert.equal(await reopened.evaluate(async()=>(await window.jarvis.speakers('')).selected),'')
  }finally{await app.close()}
})
