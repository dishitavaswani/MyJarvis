import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {DatabaseSync} from 'node:sqlite'
import {buildSync} from 'esbuild'
import {createHash} from 'node:crypto'
buildSync({stdin:{contents:"export * from './core/connections';export * from './core/storage'",resolveDir:process.cwd()},
  bundle:true,platform:'node',outfile:'dist/accounts-test.cjs'})
const {Connections,Storage}=createRequire(import.meta.url)('../dist/accounts-test.cjs')
const google={service:'Google',client:'demo.apps.googleusercontent.com',rights:['drive','inbox','snapshots']}
const linkedin={service:'LinkedIn',client:'example',rights:['profile']}
function fixture(scope){
  const db=new DatabaseSync(':memory:')
  db.exec('CREATE TABLE facts(id INTEGER PRIMARY KEY,text TEXT)')
  const storage=new Storage(db,assert.fail)
  const keys=new Map(),requests=[]
  let now=1000,challenge,slow
  async function open(url,code){
    const target=new URL(url)
    if(code){
      assert.equal(code,'DEMO')
      assert.equal(url,'https://github.com/login/device')
      return
    }
    const params=target.searchParams
    const callback=params.get('redirect_uri')
    assert.equal(new URL(callback).hostname,'127.0.0.1')
    assert.equal(params.get('code_challenge_method'),'S256')
    challenge=params.get('code_challenge')
    assert.equal((await fetch(callback+'?state=incorrect&code=test')).status,403)
    assert.equal((await fetch(callback+'?state='+params.get('state')+'&code=verified')).status,200)
  }
  const secrets=async(action,id,token)=>{
    if(action==='save')keys.set(id,token)
    if(action==='delete')keys.delete(id)
    return keys.get(id)
  }
  async function request(url,options){
    requests.push(url)
    assert.equal(options.redirect,'error')
    assert.equal(options.credentials,'omit')
    const json=Response.json.bind(Response)
    if(url.endsWith('/device/code'))return json({user_code:'DEMO',device_code:'device',interval:5})
    if(options.method==='POST'){
      if(url.startsWith('https://github.com/'))assert.equal(options.body.get('device_code'),'device')
      else{
        assert.equal(options.body.get('code'),'verified')
        assert.equal(createHash('sha256').update(options.body.get('code_verifier')).digest('base64url'),challenge)
      }
      return json({access_token:'fixture-bearer',expires_in:3600,scope})
    }
    assert.equal(options.headers.Authorization,'Bearer fixture-bearer')
    if(url.endsWith('/userinfo'))return json({sub:'account',name:'Example',email:'test@example.invalid'})
    if(url.endsWith('/user'))return json({id:3,login:'example'})
    if(url.includes('/user/repos?'))return json([{full_name:'example/demo'}])
    if(url.includes('/about?'))return json({user:{permissionId:'drive-id'}})
    if(url.includes('/INBOX?'))return json({messagesUnread:8})
    if(url.includes('/events?'))return json({items:[{summary:'Visit',start:{date:'2026-10-10'}}]})
    if(url.includes('/files?'))return slow?await slow:json({files:[{name:'example.txt'}]})
    assert.fail(url)
  }
  const restart=()=>new Connections(db,storage,secrets,request,()=>now)
  return {connections:restart(),restart,open,keys,requests,db,storage,advance:ms=>{now+=ms},hold:promise=>{slow=promise}}
}

test('Google PKCE, explicit approval, individual revocation and a temporary Drive grant',async()=>{
  const {connections,open,requests,advance,storage,restart}=fixture()
  const pending=await connections.begin(google,open)
  assert.deepEqual(connections.list(),[])
  await assert.rejects(connections.read(pending.id,'inbox'))
  await assert.rejects(connections.approve('stale',false))
  await connections.approve(pending.id,false)
  assert.deepEqual(restart().list(),[])
  const {id}=pending
  assert.deepEqual(await connections.read(id,'inbox'),['8 unread inbox messages'])
  assert.deepEqual(await connections.read(id,'drive'),['example.txt'])
  await connections.read(id,'snapshots')
  assert.equal(storage.status().drive,'drive-id')
  await connections.revoke(id,'snapshots')
  assert.equal(storage.status().drive,undefined)
  await connections.revoke(id,'inbox')
  const before=requests.length
  for(const right of ['inbox','calendar','repos','send','__proto__'])await assert.rejects(connections.read(id,right))
  advance(900000)
  await assert.rejects(connections.read(id,'drive'))
  assert.equal(requests.length,before)
  await connections.revoke(id)
  assert.deepEqual(connections.list(),[])
})

test('Saved grant survives restart, provider expiry is enforced and disconnect removes credential',async()=>{
  const {connections,open,restart,keys,db,advance}=fixture()
  const {id}=await connections.begin({...google,rights:['calendar','drive']},open)
  await connections.approve(id,true)
  assert.equal(keys.get(id),'fixture-bearer')
  assert.ok(!db.prepare('SELECT grant_json FROM connections').get().grant_json.includes('fixture-bearer'))
  await connections.revoke(id,'drive')
  const reopened=restart()
  assert.deepEqual(await reopened.read(id,'calendar'),['2026-10-10 · Visit'])
  await assert.rejects(reopened.read(id,'drive'))
  advance(3600000)
  await assert.rejects(reopened.read(id,'calendar'))
  await reopened.revoke(id)
  assert.equal(keys.size,0)
  assert.deepEqual(restart().list(),[])
})

test('LinkedIn permits only the signed-in profile and cancellation invalidates pending approval',async()=>{
  const {connections,open,requests}=fixture()
  await assert.rejects(connections.begin({...linkedin,rights:['post']},open))
  assert.equal(requests.length,0)
  const previous=await connections.begin(linkedin,open)
  connections.cancel()
  await assert.rejects(connections.approve(previous.id,true))
  const {id}=await connections.begin(linkedin,open)
  await connections.approve(id,false)
  assert.deepEqual(await connections.read(id,'profile'),['Example'])
  for(const action of ['messages','apply','edit','calendar'])await assert.rejects(connections.read(id,action))
})

test('Revocation discards an in-flight reply',async()=>{
  const {connections,open,hold}=fixture()
  const {id}=await connections.begin(google,open)
  await connections.approve(id,false)
  let release
  hold(new Promise(resolve=>{release=resolve}))
  const reply=connections.read(id,'drive')
  await connections.revoke(id)
  release(Response.json({files:[{name:'private'}]}))
  await assert.rejects(reply)
})

test('GitHub device flow authorizes only the approved repository operation',async()=>{
  const {connections,open}=fixture()
  const {id}=await connections.begin({service:'GitHub',client:'test-client',rights:['repos']},open)
  await connections.approve(id,false)
  assert.deepEqual(await connections.read(id,'repos'),['example/demo'])
  await assert.rejects(connections.read(id,'issues'))
  await assert.rejects(connections.read(id,'push'))
})

test('A partial provider grant cannot activate a broader request',async()=>{
  const {connections,open}=fixture('openid email https://www.googleapis.com/auth/drive.file')
  await assert.rejects(connections.begin(google,open),/permissions/)
  assert.deepEqual(connections.list(),[])
})
