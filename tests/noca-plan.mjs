import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {createRequire} from 'node:module'
buildSync({entryPoints:['core/nocaPlan.ts'],bundle:true,platform:'node',outfile:'dist/noca-plan-test.cjs'})
const {proposeBoard}=createRequire(import.meta.url)('../dist/noca-plan-test.cjs')
const form={kind:'form',title:'Prepare the brief'}
const list={kind:'checklist',selected:['Review draft']}
const propose=(answer,request='Save "Prepare the brief"')=>proposeBoard(request,async()=>JSON.stringify(answer))

test('Local board planning only proposes data for manual review',async()=>{
  assert.deepEqual(await propose(form),{mode:'board',...form})
  assert.deepEqual(await propose(list,'Tick Review draft'),{mode:'board',...list})
})
test('No invented titles, routes, unsupported actions, ambiguous exclusions or invalid prompts',async()=>{
  for(const answer of [{...form,title:'Something else'},{...form,target:'host'},{...list,selected:['Send mail']},
    {...list,selected:['Review draft','Review draft']},{kind:'command'},null,{}])await assert.rejects(propose(answer))
  await assert.rejects(propose(list,'Do not check Review draft'))
  for(const text of ['','a'.repeat(301),'a\nb'])await assert.rejects(proposeBoard(text,assert.fail))
  await assert.rejects(proposeBoard('Test',async()=>'not JSON'))
})
