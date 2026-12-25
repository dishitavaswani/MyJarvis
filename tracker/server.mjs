import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {readFileSync,lstatSync,realpathSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {once} from 'node:events'

const types={'index.html':'text/html','styles.css':'text/css','app.js':'text/javascript'}
const statuses=['Saved','Applied','Interview','Offer','Closed']

function valid(job){
  const {company,role,url,status,due}=job
  if(![company,role].every(s=>typeof s==='string'&&s.trim()&&s.length<=160))return false
  if(typeof url!=='string'||url.length>2048||url&&!/^https?:\/\//i.test(url))return false
  if(url&&!URL.canParse(url))return false
  if(typeof due!=='string'||!statuses.includes(status))return false
  return !due||(/^\d{4}-\d\d-\d\d$/.test(due)&&Number.isFinite(Date.parse(due))&&new Date(due).toISOString().slice(0,10)===due)
}

export async function serve(folder,files){
  if(realpathSync.native(folder)!==folder)throw Error('Check data folder')
  const path=join(folder,'applications.sqlite')
  for(const suffix of ['','-journal','-wal','-shm']){
    const entry=lstatSync(path+suffix,{throwIfNoEntry:false})
    if(entry&&(!entry.isFile()||entry.nlink!==1||realpathSync.native(path+suffix)!==path+suffix))throw Error('Unsafe database path')
  }
  const db=new DatabaseSync(path)
  db.exec('CREATE TABLE IF NOT EXISTS jobs(id INTEGER PRIMARY KEY, company TEXT, role TEXT, url TEXT, status TEXT, due TEXT, version INTEGER DEFAULT 1)')
  const prefix='/'+randomUUID()+'/'
  let origin
  const server=createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
    function send(code,body='',type='application/json'){
      res.writeHead(code,{'Content-Type':type+'; charset=utf-8'})
      res.end(body)
    }
    if('http://'+req.headers.host!==origin||!req.url.startsWith(prefix))return send(403)
    const route=req.url.slice(prefix.length)||'index.html'
    if(req.method==='GET'&&Object.hasOwn(types,route))return send(200,files[route],types[route])
    if(route!=='jobs')return send(404)
    try{
      if(req.method==='GET')return send(200,JSON.stringify(db.prepare('SELECT * FROM jobs ORDER BY id DESC').all()))
      if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return send(403)
      let body=''
      req.setEncoding('utf8')
      for await(const chunk of req){
        body+=chunk
        if(body.length>8192)return send(413)
      }
      const job=JSON.parse(body)
      if(!valid(job))return send(400)
      const values=[job.company.trim(),job.role.trim(),job.url,job.status,job.due]
      if(job.id===undefined)db.prepare('INSERT INTO jobs(company,role,url,status,due) VALUES(?,?,?,?,?)').run(...values)
      else{
        const result=db.prepare('UPDATE jobs SET company=?,role=?,url=?,status=?,due=?,version=version+1 WHERE id=? AND version=?').run(...values,job.id,job.version)
        if(!result.changes)return send(409)
      }
      send(204)
    }catch{send(400)}
  })
  server.listen(0,'127.0.0.1')
  try{await once(server,'listening')}catch(error){db.close();throw error}
  origin='http://127.0.0.1:'+server.address().port
  return {url:origin+prefix,close:async()=>{
    const closed=once(server,'close')
    server.close()
    server.closeAllConnections()
    await closed
    db.close()
  }}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const folder=fileURLToPath(new URL('.',import.meta.url))
  const files=Object.fromEntries(Object.keys(types).map(file=>[file,readFileSync(join(folder,file),'utf8')]))
  const service=await serve(realpathSync.native(join(folder,'..')),files)
  console.log(service.url)
}
