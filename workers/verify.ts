import {execFile} from 'node:child_process'
import {join} from 'node:path'

export function verify(file:string,source:string){
  if(!source.trim()||source.includes('\x60\x60\x60'))return Promise.resolve('Expected nonempty source without Markdown fences.')
  return new Promise<string>((resolve,reject)=>{
    const child=execFile('python.exe',['-I','-B',join(__dirname,'../workers/check.py')],
      {windowsHide:true,timeout:45000},(error,output)=>{
        if(error)return reject(Error('Isolated check unavailable. Check Python, Node and AppContainer permissions.'))
        try{resolve(JSON.parse(output))}catch{reject(Error('Unreadable verifier response'))}
      })
    child.stdin?.on('error',reject)
    child.stdin?.end(JSON.stringify({file,source}))
  })
}
