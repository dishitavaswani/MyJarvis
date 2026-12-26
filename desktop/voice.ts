import {spawn, type ChildProcess} from 'node:child_process'
import {join} from 'node:path'
import {mkdtemp,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'

let speech:ChildProcess|undefined
let finished:(()=>void)|undefined
export function silence(){
  speech?.kill()
  finished?.()
  finished=undefined
  speech=undefined
}

export function speak(answer:string, failed:()=>void,done?:()=>void){
  silence()
  const sentence=answer.replace(/\x60[\s\S]*?\x60/g,'').split(/(?<=[.!?])\s/)[0]
  const brief=sentence.length>180 ? 'Your reply is ready on screen.' : sentence
  const command='Add-Type -AssemblyName System.Speech; $v=New-Object System.Speech.Synthesis.SpeechSynthesizer; $v.Speak([Console]::In.ReadToEnd()); $v.Dispose()'
  const child=spawn(join(process.env.SystemRoot!,'System32/WindowsPowerShell/v1.0/powershell.exe'),
    ['-NoProfile','-NonInteractive','-Command',command],{windowsHide:true,stdio:['pipe','ignore','ignore']})
  speech=child
  finished=done
  child.stdin.on('error',()=>{})
  child.stdin.end(brief)
  child.on('error',()=>{
    if(speech===child){
      speech=undefined
      finished?.()
      finished=undefined
      failed()
    }
  })
  child.on('exit',code=>{
    if(speech===child){
      speech=undefined
      finished?.()
      finished=undefined
      if(code!==0) failed()
    }
  })
}

export async function transcribe(pcm:Int16Array){
  if(!(pcm instanceof Int16Array)||pcm.length<4000||pcm.length>960000) throw Error('Invalid audio')
  const dir=await mkdtemp(join(tmpdir(),'jarvis-'))
  try {
    const file=join(dir,'clip.wav')
    const header=Buffer.alloc(44)
    header.write('RIFF')
    header.writeUInt32LE(36+pcm.byteLength,4)
    header.write('WAVEfmt ',8)
    header.writeUInt32LE(16,16)
    header.writeUInt16LE(1,20)
    header.writeUInt16LE(1,22)
    header.writeUInt32LE(16000,24)
    header.writeUInt32LE(32000,28)
    header.writeUInt16LE(2,32)
    header.writeUInt16LE(16,34)
    header.write('data',36)
    header.writeUInt32LE(pcm.byteLength,40)
    await writeFile(file,Buffer.concat([header,Buffer.from(pcm.buffer,pcm.byteOffset,pcm.byteLength)]))
    const root=join(__dirname,'../.voice')
    const transcript=await new Promise<string>((resolve,reject)=>{
      const child=spawn(join(root,'bin/Release/whisper-cli.exe'),
        ['-m',join(root,'tiny.bin'),'-f',file,'-nt','-np','-l','en'],
        {windowsHide:true,timeout:60000,stdio:['ignore','pipe','ignore']})
      let output=''
      child.stdout.setEncoding('utf8').on('data',chunk=>output+=chunk)
      child.on('error',reject)
      child.on('close',code=>code===0?resolve(output.trim()):reject(Error('Whisper failed')))
    })
    if(!transcript) throw Error('No speech')
    return transcript
  } finally {
    await rm(dir,{recursive:true,force:true})
  }
}
