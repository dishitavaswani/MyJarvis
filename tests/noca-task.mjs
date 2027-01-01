import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {createRequire} from 'node:module'
buildSync({entryPoints:['core/nocaTask.ts'],bundle:true,platform:'node',outfile:'dist/board-test.cjs'})
const {runBoard,items}=createRequire(import.meta.url)('../dist/board-test.cjs')
const form={mode:'board',kind:'form',title:'Draft release notes'}
const checklist={mode:'board',kind:'checklist',selected:items.slice(0,2)}
const yes=async()=>true

function fixture(change=()=>{}){
  const sent=[],abort=new AbortController()
  const name='Jarvis local board'
  const root={root_id:'root_test',root_generation:1,title:name,active:true,provider:'linux_atspi',kind:'window',app_name:'jarvis-board.py'}
  const nodes=[name,'','Task title','Save locally','No task saved',...items].map((value,i)=>({
    name:{value},role:['window','filler','text','button','label','checkbox','checkbox','checkbox'][i],
    ref:'@e'+(i+1),parent_ref:i===1?'@e1':'@e2',states:i?[]:['active'],visible:true,protected:false,enabled:true,
    actions:i===2?['set_text']:['press'],text:{status:'present',value:i===4?value:''}
  }))
  let version=0
  async function send(args){
    if(args[0]==='sandbox')return JSON.stringify({sandboxes:[{name:'jarvis-lite',state:'ready',interface:'lite',linked_vm:'jarvis-lab'}]})
    const arg=k=>args[args.indexOf(k)+1]
    const path=arg('--path')
    const mutating=path.endsWith('/action')
    const res={status_code:200,service:'computer',method:arg('--method'),path,mutating,session_id:'one',body:{ok:true}}
    if(mutating){
      const {state_id,action}=JSON.parse(arg('--json'))
      assert.equal(state_id,'s'+version)
      sent.push(action)
      const i=Number(action.target.ref.slice(2))-1
      if(i===2)nodes[i].text.value=action.text
      else if(i===3){
        nodes[4].text.value='Saved '+nodes[2].text.value
        nodes[2].text.value=''
      }else nodes[i].states.push('checked')
    }else if(path.endsWith('/windows'))res.body.data={roots:[root],truncated:false}
    else res.body.data={retained:true,state:{header:{...root,lane:'semantic',service_instance_id:'a',state_id:'s'+ ++version},
      counts:{truncated_nodes:0},outline:nodes}}
    change({res,nodes,abort,version})
    return JSON.stringify(res)
  }
  return {sent,run:task=>runBoard(task,abort.signal,send,yes)}
}

test('No calls for denied, malformed or unapproved actions',async()=>{
  for(const request of [form,{...form,title:'one\ntwo'},{...checklist,selected:['other']}])
    await assert.rejects(runBoard(request,new AbortController().signal,assert.fail,async()=>false),/Unexpected/)
})
test('Verify text before saving and skip completed items',async()=>{
  const f=fixture()
  await f.run(form)
  assert.deepEqual(f.sent.map(a=>a.action),['set_text','press'])
  const c=fixture(({nodes})=>{nodes[5].states=['checked']})
  await c.run(checklist)
  assert.deepEqual(c.sent.map(a=>a.target.ref),['@e7'])
})
test('Stop before input on a protected, changed or occupied board',async()=>{
  for(const alter of [n=>n[2].protected=true,n=>n[3].name.value='Send',n=>n[2].text.value='Existing',n=>n[0].states=[]]){
    const f=fixture(({nodes})=>alter(nodes))
    await assert.rejects(f.run(form))
    assert.equal(f.sent.length,0)
  }
})
test('No second action on cancellation, changed session or failed verification',async()=>{
  for(const alter of [x=>x.abort.abort(),x=>x.res.session_id='other',x=>x.nodes[2].text.value='wrong']){
    const f=fixture(x=>{if(x.res.mutating)alter(x)})
    await assert.rejects(f.run(form))
    assert.equal(f.sent.length,1)
  }
})
