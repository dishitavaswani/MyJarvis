import {createHash} from 'node:crypto'
import {mkdirSync,copyFileSync,readFileSync,writeFileSync,readdirSync,statSync} from 'node:fs'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'

const root=resolve('release/phase21')
const payload=join(root,'win-unpacked/resources/app')
const version=JSON.parse(readFileSync('package.json','utf8')).version
assert.equal(JSON.parse(readFileSync(join(payload,'package.json'),'utf8')).version,version)
const files=readdirSync(payload,{recursive:true}).filter(name=>statSync(join(payload,name)).isFile())
for(const file of files){
  assert.doesNotMatch(file,/(^|[\\/])(\.git|\.env|\.test-run|\.aws|\.ssh|\.codex|credentials|secrets)([\\/.]|$)|\.(db|sqlite\w*|pem|pfx|key|wav|log)$/i)
  if(file.startsWith('node_modules'))continue
  assert.doesNotMatch(file,/\.(map|ts|tsx)$/i)
  if(/\.(c?js|py|json|html|css|mjs)$/i.test(file)){
    const text=readFileSync(join(payload,file),'utf8')
    if(/C:[\\/]+Users[\\/]+Home[\\/]+|-----BEGIN [A-Z ]*PRIVATE KEY-----|ghp_[A-Za-z0-9]{36}/i.test(text))throw Error('Review '+file)
  }
}
for(const name of ['setup.html','guide.cjs','main.cjs','app.js'])assert.ok(files.includes(join('dist',name)))
const out=join(root,'invite-'+version)
mkdirSync(out,{recursive:true})
const installer='MyJarvis-Setup.exe'
copyFileSync(join(root,installer),join(out,installer))
const hash=createHash('sha256').update(readFileSync(join(out,installer))).digest('hex')
writeFileSync(join(out,'SHA256.txt'),hash+'  '+installer+'\n')
copyFileSync('docs/Friends.md',join(out,'Start here.txt'))
const notices=['react/LICENSE','react-dom/LICENSE','scheduler/LICENSE','lucide-react/LICENSE','lodash/LICENSE','esbuild/LICENSE.md','playwright-core/LICENSE']
writeFileSync(join(out,'Notices.txt'),notices.map(name=>name+'\n'+readFileSync(join('node_modules',name),'utf8')).join('\n\n'))
assert.deepEqual(readdirSync(out).sort(),[installer,'Notices.txt','SHA256.txt','Start here.txt'].sort())
console.log(files.length,'payload files screened.',hash)
