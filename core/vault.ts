import {execFile} from 'node:child_process'
import {join} from 'node:path'

export type Vault=(action:'save'|'read'|'delete',key:string,token?:string)=>Promise<string>
export const vault:Vault=(action,key,token)=>new Promise((resolve,reject)=>{
  const base=process.versions.electron?join(__dirname,'..'):process.cwd()
  const child=execFile('python.exe',['-I','-B',join(base,'workers/vault.py')],{windowsHide:true,timeout:10000},
    (error,result)=>error?reject(Error('Windows Credential Manager unavailable')):resolve(result))
  child.stdin?.on('error',()=>reject(Error('Credential operation failed')))
  child.stdin?.end(JSON.stringify({action,key,token}))
})
