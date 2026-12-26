import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createRequire} from 'node:module'
import {DatabaseSync} from 'node:sqlite'
import {buildSync} from 'esbuild'
buildSync({stdin:{contents:"export * from './core/store'; export * from './core/storage'; export * from './core/cloud'",resolveDir:process.cwd()},
  bundle:true,platform:'node',outfile:'dist/storage-test.cjs'})
const {Chat,Storage,connectCloud,QuotaError}=createRequire(import.meta.url)('../dist/storage-test.cjs')
const sync={action:'sync'}
const share=fact=>({action:'share',fact})
function setup(){
  mkdirSync('.test-run',{recursive:true})
  const db=join(mkdtempSync(resolve('.test-run','storage-')),'chat.sqlite')
  const chat=new Chat(db)
  const records=new Map()
  const cloud={identity:'project/owner',read:async key=>records.get(key)??null,
    write:async(key,base,value)=>{
      if((records.get(key)?.revision??'')!==base)return false
      records.set(key,value)
      return true
    }}
  return {chat,db,cloud,records}
}

test('Only shared facts leave the offline queue and forgetting removes exactly one shared record',async()=>{
  const {chat,db,cloud,records}=setup()
  chat.complete(1,'I prefer jasmine','okay',[])
  assert.deepEqual(chat.facts(),[])
  chat.remember('jasmine',1)
  chat.remember('bicycle',null)
  chat.remember('private',null)
  assert.equal(chat.storage.status().records.length,0)
  await chat.storage.act(share(1))
  await chat.storage.act(share(2))
  assert.match((await chat.storage.act(sync)).notices[0],/disconnected/)
  const reopened=new Chat(db)
  reopened.storage.connect(cloud)
  assert.equal(records.size,0)
  assert.ok((await reopened.storage.act(sync)).records.every(r=>r.state==='Synced'))
  assert.deepEqual([...records.values()].map(r=>r.text),['jasmine','bicycle'])
  await reopened.storage.act({action:'disconnect'})
  reopened.revise(1,null)
  assert.equal(reopened.storage.status().records[0].state,'Removing')
  assert.deepEqual(reopened.facts().map(f=>f.text),['private','bicycle'])
  assert.doesNotMatch(JSON.stringify(reopened.forChat(1,'tea')),/jasmine/)
  const last=new Chat(db)
  assert.throws(()=>last.storage.connect({...cloud,identity:'wrong'}))
  last.storage.connect(cloud)
  await last.storage.act(sync)
  assert.deepEqual([...records.values()].map(r=>r.text),[null,'bicycle'])
  assert.deepEqual(last.storage.status().records.map(r=>r.fact),[2])
  await last.storage.act({action:'stop',fact:2})
  await last.storage.act(sync)
  assert.equal(last.facts()[1].text,'bicycle')
  assert.deepEqual(last.storage.status().records,[])
})

test('Lost acknowledgement, offline edits and concurrent remote edits require explicit resolution',async()=>{
  const {chat,db,cloud,records}=setup()
  chat.remember('first',null)
  await chat.storage.act(share(1))
  chat.storage.connect({...cloud,write:async(...args)=>{await cloud.write(...args);throw Error('lost')}})
  const status=await chat.storage.act(sync)
  assert.equal(status.records[0].state,'Queued')
  assert.equal(records.size,1)
  const [key]=records.keys()
  const next=new Chat(db)
  next.storage.connect(cloud)
  next.revise(1,'second')
  await next.storage.act(sync)
  assert.equal(records.get(key).text,'second')
  next.revise(1,'third')
  records.set(key,{revision:'r1',text:'cloud edit'})
  let result=await next.storage.act(sync)
  assert.equal(result.records[0].state,'Conflict')
  assert.equal(result.records[0].remote,'cloud edit')
  assert.equal(next.facts()[0].text,'third')
  await next.storage.act({action:'local',fact:1})
  records.set(key,{revision:'r2',text:'changed again'})
  result=await next.storage.act(sync)
  assert.equal(result.records[0].state,'Conflict')
  await next.storage.act({action:'local',fact:1})
  await next.storage.act(sync)
  assert.equal(records.get(key).text,'third')
  records.set(key,{revision:'r3',text:'new cloud'})
  await next.storage.act(sync)
  await next.storage.act({action:'remote',fact:1})
  assert.equal(next.facts()[0].text,'new cloud')
  assert.equal(next.storage.status().records[0].state,'Synced')
  records.set(key,{revision:'r4',text:'different'})
  await next.storage.act(sync)
  next.revise(1,null)
  assert.equal(next.storage.status().records[0].remote,null)
  await assert.rejects(next.storage.act({action:'remote',fact:1}))
  await next.storage.act({action:'local',fact:1})
  await next.storage.act(sync)
  assert.equal(records.get(key).text,null)
})

test('Quota stops excess work, Drive retries use the same handle and release snapshot bytes',async()=>{
  const {chat,db}=setup()
  const sqlite=new DatabaseSync(db)
  const queue=new Storage(sqlite,assert.fail,{files:6,single:5,memory:3})
  chat.remember('long',null)
  await assert.rejects(queue.act(share(1)),QuotaError)
  assert.throws(()=>queue.queueFile('large.txt',Buffer.alloc(6)),QuotaError)
  const content=Buffer.from('hello')
  queue.queueFile('note.txt',content)
  content.fill(0)
  assert.throws(()=>queue.queueFile('extra.txt',Buffer.alloc(2)),QuotaError)
  let reserves=0,trash=''
  const files={identity:'drive-user',reserve:async()=>String(++reserves),
    upload:async()=>{throw new QuotaError()},trash:async id=>{trash=id}}
  queue.connect(files)
  assert.match((await queue.act(sync)).notices[0],/limit/)
  const reopened=new Chat(db).storage
  reopened.connect({...files,upload:async(id,name,data)=>{
    assert.equal(name,'note.txt')
    assert.equal(id,'1')
    assert.equal(Buffer.from(data).toString(),'hello')
  }})
  const uploaded=await reopened.act(sync)
  assert.equal(reserves,1)
  assert.equal(uploaded.files[0].state,'Uploaded')
  assert.equal(sqlite.prepare('SELECT data FROM snapshots').get().data,null)
  await reopened.act({action:'remove',id:uploaded.files[0].id})
  await reopened.act(sync)
  assert.equal(trash,'1')
  assert.equal(reopened.status().usage.files,0)
})

test('Transport restricts hosts and credentials, compares revisions and checks Drive quota',async()=>{
  const config={service:'Supabase',project:'abcdefghijk',publishable:'sb_publishable_test',token:'temporary'}
  const requests=[]
  await assert.rejects(connectCloud({...config,project:'bad.example'},assert.fail))
  const supa=await connectCloud(config,async(url,options)=>{
    requests.push(url)
    assert.equal(options.redirect,'error')
    assert.equal(options.headers.Authorization,'Bearer temporary')
    if(url.endsWith('/user'))return Response.json({id:'owner'})
    return Response.json([])
  })
  assert.equal(await supa.read('item'),null)
  assert.equal(await supa.write('item','before',{revision:'after',text:'update'}),false)
  assert.match(requests.at(-1),/id=eq.item&revision=eq.before/)
  let free=false,uploaded=false
  const drive=await connectCloud({service:'Drive',token:'test'},async(url,options)=>{
    assert.equal(new URL(url).hostname,'www.googleapis.com')
    if(url.includes('about?'))return Response.json({user:{permissionId:'account'},storageQuota:{usage:9,limit:free?30:10}})
    if(url.includes('generateIds'))return Response.json({ids:['handle']})
    if(url.includes('uploadType')){
      assert.match(options.body.toString(),/sample text/)
      uploaded=true
      return Response.json({id:'handle'})
    }
    assert.fail(url)
  })
  const args=[await drive.reserve(),'file.txt',Buffer.from('sample text')]
  await assert.rejects(drive.upload(...args),QuotaError)
  assert.equal(uploaded,false)
  free=true
  await drive.upload(...args)
  assert.ok(uploaded)
})

test('Cancel an unshared request, detect a write race and never resurrect a forgotten fact',async()=>{
  const {chat,cloud,records}=setup()
  chat.remember('private',null)
  chat.remember('shared',null)
  await chat.storage.act(share(1))
  await chat.storage.act({action:'stop',fact:1})
  assert.equal(chat.storage.status().records.length,0)
  await chat.storage.act(share(2))
  chat.storage.connect(cloud)
  await chat.storage.act(sync)
  const [key]=records.keys()
  chat.revise(2,'update')
  chat.storage.connect({...cloud,write:async(k,base,value)=>{
    records.set(k,{revision:'new',text:'other'})
    return cloud.write(k,base,value)
  }})
  assert.equal((await chat.storage.act(sync)).records[0].state,'Queued')
  chat.storage.connect(cloud)
  assert.equal((await chat.storage.act(sync)).records[0].state,'Conflict')
  assert.equal(records.get(key).text,'other')
  chat.revise(2,null)
  await assert.rejects(chat.storage.act({action:'remote',fact:2}))
  await chat.storage.act({action:'local',fact:2})
  await chat.storage.act(sync)
  assert.equal(records.get(key).text,null)
  assert.deepEqual(chat.facts().map(f=>f.text),['private'])
})

test('Missing Drive copy keeps removal visible until acknowledged',async()=>{
  const {chat}=setup()
  const queue=chat.storage
  queue.queueFile('small.txt',Buffer.from('sample'))
  queue.connect({identity:'account',reserve:async()=>'id',upload:async()=>{},trash:async()=>'missing'})
  const {id}=(await queue.act(sync)).files[0]
  await queue.act({action:'remove',id})
  const result=await queue.act(sync)
  assert.match(result.notices[0],/unconfirmed/)
  assert.equal(result.files[0].state,'Removing')
  assert.equal((await queue.act({action:'dismiss',id})).files.length,0)
})
