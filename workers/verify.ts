import {execFile} from 'node:child_process'
import {join} from 'node:path'

export function verify(file:string,source:string){
  if(!source.trim()||source.includes('\x60\x60\x60'))return Promise.resolve('Expected nonempty source without Markdown fences.')
  const canonical=file.endsWith('.html')?'index.html':file.endsWith('.css')?'styles.css':'app.js'
  if(file==='package.json'){
    try{JSON.parse(source);return Promise.resolve('')}catch{return Promise.resolve('Invalid package JSON')}
  }
  return invoke({file:canonical,source}) as Promise<string>
}

export async function buildSite(files:Record<string,string|null>){
  const result=await invoke({files})
  if(typeof result==='string')throw Error(result)
  if(!Array.isArray(result)||!result.length)throw Error('Missing build evidence')
  return result
}

function invoke(input:object){
  return new Promise<string|string[]>((resolve,reject)=>{
    const child=execFile('python.exe',['-I','-B',join(__dirname,'../workers/check.py')],
      {windowsHide:true,timeout:45000},(error,output)=>{
        if(error)return reject(Error('Isolated check unavailable. Check Python, Node and AppContainer permissions.'))
        try{resolve(JSON.parse(output))}catch{reject(Error('Unreadable verifier response'))}
      })
    child.stdin?.on('error',reject)
    child.stdin?.end(JSON.stringify(input))
  })
}
