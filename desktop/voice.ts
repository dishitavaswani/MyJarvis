import {voiceRuntime} from './runtime'
import {speechPlan,spokenLead,type Delivery} from '../core/delivery'
import {execFile,spawn, type ChildProcess} from 'node:child_process'
import {join} from 'node:path'

const powershell=join(process.env.SystemRoot!,'System32/WindowsPowerShell/v1.0/powershell.exe')
export function installedSpeakers(){
  const command="$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Speech; $v=New-Object System.Speech.Synthesis.SpeechSynthesizer; [Console]::OutputEncoding=[Text.Encoding]::UTF8; $v.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Culture.TwoLetterISOLanguageName -eq 'en' } | ForEach-Object { $_.VoiceInfo.Name }; $v.Dispose()"
  return new Promise<string[]>((resolve,reject)=>{
    execFile(powershell,['-NoProfile','-NonInteractive','-Command',command],{windowsHide:true,timeout:8000},
      (error,out)=>error?reject(error):resolve(out.trim().split(/\r?\n/).filter(Boolean)))
  })
}

let speech:ChildProcess|undefined
let finished:(()=>void)|undefined
let failure:(()=>void)|undefined
let expiry:NodeJS.Timeout|undefined

export function silence(){
  const child=speech,done=finished
  clearTimeout(expiry)
  speech=finished=failure=undefined
  child?.kill()
  done?.()
}

// Load System.Speech while the local model works. Only the final brief goes to stdin.
export function prepareSpeech(){
  silence()
  const command="$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Speech; $v=New-Object System.Speech.Synthesis.SpeechSynthesizer; [Console]::InputEncoding=[Text.Encoding]::UTF8; $null=ConvertFrom-Json '{}'; $data=ConvertFrom-Json -InputObject ([Console]::In.ReadToEnd()); if($data.voice){try{$v.SelectVoice($data.voice)}catch{}}; try{$v.SpeakSsml($data.ssml)}catch{$v.Speak($data.plain)}; $v.Dispose()"
  const child=spawn(powershell,
    ['-NoProfile','-NonInteractive','-Command',command],{windowsHide:true,stdio:['pipe','ignore','ignore']})
  speech=child
  expiry=setTimeout(silence,15000)
  child.stdin.on('error',()=>{})
  function closed(error:boolean){
    if(speech!==child)return
    const done=finished,failed=failure
    clearTimeout(expiry)
    speech=finished=failure=undefined
    done?.()
    if(error)failed?.()
  }
  child.once('error',()=>closed(true))
  child.once('exit',code=>closed(code!==0))
}

export function speak(answer:string,failed:()=>void,done?:()=>void,delivery:Delivery={style:'Cinematic',voice:'',mood:'conversation'}){
  const brief=spokenLead(answer,true)!
  if(!speech||failure)prepareSpeech()
  clearTimeout(expiry)
  finished=done
  failure=failed
  speech!.stdin!.end(JSON.stringify(speechPlan(brief,delivery)))
}

export async function transcribe(pcm:Int16Array,signal?:AbortSignal){
  if(!(pcm instanceof Int16Array)||pcm.length<4000||pcm.length>960000) throw Error('Invalid audio')
  if(!voiceRuntime())throw Error('Visual C++ x64 required for transcription')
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
  signal?.throwIfAborted()
  const root=join(__dirname,'../.voice')
  const transcript=await new Promise<string>((resolve,reject)=>{
    const child=spawn(join(root,'bin/Release/whisper-cli.exe'),
      ['-m',join(root,'tiny.bin'),'-f','-','-otxt','-of','-','-nt','-np','-l','en'],
      {windowsHide:true,signal,timeout:60000,stdio:['pipe','pipe','ignore']})
    child.stdin.on('error',()=>{})
    child.stdin.end(Buffer.concat([header,Buffer.from(pcm.buffer,pcm.byteOffset,pcm.byteLength)]))
    let output=''
    child.stdout.setEncoding('utf8').on('data',chunk=>output+=chunk)
    child.on('error',reject)
    child.on('close',code=>code===0?resolve(output.trim()):reject(Error('Whisper failed')))
  })
  if(!transcript&&!signal) throw Error('No speech')
  return transcript
}
