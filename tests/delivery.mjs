import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {createRequire} from 'node:module'

buildSync({entryPoints:['core/delivery.ts'],bundle:true,platform:'node',outfile:'dist/delivery.cjs'})
const {situation,spokenLead,speechPlan,shortReply}=createRequire(import.meta.url)('../dist/delivery.cjs')

test('Speak one complete sentence without reading Markdown, URLs or program listings',()=>{
  assert.equal(spokenLead('Dr. Patel recommends version 2.4',false),undefined)
  assert.equal(spokenLead('Dr. Patel recommends version 2.4. More details',false),'Dr. Patel recommends version 2.4.')
  assert.equal(spokenLead('**Ready.** See [notes](https://example.org/notes).',true),'Ready.')
  assert.equal(spokenLead('See [notes](https://example.org/notes).',true),'See notes.')
  assert.equal(spokenLead('Use '+String.fromCharCode(96)+'rm'+String.fromCharCode(96)+'.',true),'Use the code on screen.')
  assert.equal(spokenLead('~~~js\nconsole.log(42)',true),'Your reply is ready on screen.')
  assert.equal(spokenLead('x'.repeat(200),true),'Your reply is ready on screen.')
})
test('Context and selected style control timing without user-controlled markup',()=>{
  assert.equal(situation('I finally passed the test'),'success')
  assert.equal(situation('I have not passed yet'),'conversation')
  assert.equal(situation('I fixed it but I am still overwhelmed'),'support')
  const plan=(style,mood,text='All done, shall we continue?')=>speechPlan(text,{style,mood,voice:''})
  assert.match(plan('Warm','support').ssml,/-10%.*230ms/)
  assert.match(plan('Direct','conversation').ssml,/85ms/)
  assert.match(plan('Cinematic','success').ssml,/\+6%/)
  assert.match(plan('Warm','success','A check failed, try again.').ssml,/-10%/)
  const untrusted=plan('Direct','task','API & CPU: <audio src="https://example.org"/>')
  assert.match(untrusted.ssml,/A P I &amp; C P U/)
  assert.doesNotMatch(untrusted.ssml,/<audio|<voice/)
})

test('Short spoken answers keep complete sentences and exclude code and long detail',()=>{
  assert.deepEqual(shortReply('Ready. All tests passed. Try it now! More details.'),['Ready.','All tests passed.','Try it now!'])
  assert.deepEqual(shortReply('Dr. Patel checked version 2.4. Ready.\n~~~js\nsecret'),['Dr. Patel checked version 2.4.','Ready.'])
  assert.deepEqual(shortReply('Ready. '+'x'.repeat(300)),['Ready.'])
})
