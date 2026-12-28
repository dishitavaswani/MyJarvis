import {voiceRuntime} from './runtime'
import {speechPlan,spokenLead,type Delivery} from '../core/delivery'
import {execFile,spawn, type ChildProcess} from 'node:child_process'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {freemem} from 'node:os'
import {createInterface} from 'node:readline'

const neuralVoices=new Map([['Kokoro - George (UK)',26],['Kokoro - Fable (UK)',25]])
const worker=join(__dirname,'../workers/kokoro.py')
export function localNeuralVoices(){
  if(!process.env.LOCALAPPDATA||!existsSync(worker))return []
  const root=join(process.env.LOCALAPPDATA,'MyJarvisTools','kokoro-1.0')
  const lib=join(root,'sherpa-onnx-v2.0.4-win-x64-shared-MD-Release','lib')
  const model=join(root,'kokoro-multi-lang-v1_0')
  if(!['model.onnx','voices.bin','tokens.txt','lexicon-gb-en.txt','lexicon-us-en.txt'].every(f=>existsSync(join(model,f)))||
    !['sherpa-onnx-c-api.dll','onnxruntime.dll','onnxruntime_providers_shared.dll'].every(f=>existsSync(join(lib,f))))return []
  return [...neuralVoices.keys()]
}

const powershell=join(process.env.SystemRoot!,'System32/WindowsPowerShell/v1.0/powershell.exe')
export function installedSpeakers(){
  const command="$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Speech; $v=New-Object System.Speech.Synthesis.SpeechSynthesizer; [Console]::OutputEncoding=[Text.Encoding]::UTF8; $v.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Culture.TwoLetterISOLanguageName -eq 'en' } | ForEach-Object { $_.VoiceInfo.Name }; $v.Dispose()"
  return new Promise<string[]>((resolve,reject)=>{
    execFile(powershell,['-NoProfile','-NonInteractive','-Command',command],{windowsHide:true,timeout:8000},
      (error,out)=>error?reject(error):resolve(out.trim().split(/\r?\n/).filter(Boolean)))
  })
}

const warmMs=30000
let handsFree=false
export function handsFreeSpeech(enabled:boolean){
  handsFree=enabled
  if(!enabled&&neural&&!failure)silence()
}
let neural=false
let speech:ChildProcess|undefined
let playing:(()=>void)|undefined
let finished:((cancelled?:boolean)=>void)|undefined
let failure:(()=>void)|undefined
let expiry:NodeJS.Timeout|undefined

export function silence(){
  const child=speech,done=finished
  clearTimeout(expiry)
  speech=finished=failure=undefined
  playing=undefined
  child?.kill()
  done?.(true)
}

// A new turn may reuse an idle engine, but must interrupt any active audio.
export function beginTurn(){
  if(!neural||failure||freemem()<3*2**30)silence()
}

function expireAfter(child:ChildProcess,ms:number){
  clearTimeout(expiry)
  const deadline=performance.now()+(handsFree&&neural?300000:ms)
  function check(){
    if(speech!==child||failure)return
    const remaining=deadline-performance.now()
    if(remaining<=0||!handsFree||freemem()<4*2**30){silence();return}
    expiry=setTimeout(check,Math.min(10000,remaining))
  }
  expiry=setTimeout(check,handsFree&&neural?10000:ms)
}

function canUseNeural(voice:string){
  return neuralVoices.has(voice)&&freemem()>=3*2**30&&localNeuralVoices().includes(voice)
}

export function warmSpeech(voice:string){
  if(!failure&&canUseNeural(voice))prepareSpeech(voice)
}

export function prepareSpeech(voice=''){
  const useNeural=canUseNeural(voice)
  if(useNeural&&neural&&speech&&!failure&&!speech.killed&&speech.exitCode===null){
    expireAfter(speech,warmMs)
    return
  }
  silence()
  const command="$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Speech; $v=New-Object System.Speech.Synthesis.SpeechSynthesizer; [Console]::InputEncoding=[Text.Encoding]::UTF8; $null=ConvertFrom-Json '{}'; $data=ConvertFrom-Json -InputObject ([Console]::In.ReadToEnd()); if($data.voice){try{$v.SelectVoice($data.voice)}catch{}}; try{$v.SpeakSsml($data.ssml)}catch{$v.Speak($data.plain)}; $v.Dispose()"
  neural=useNeural
  const child=neural?spawn('python.exe',['-I','-B',worker],{windowsHide:true,stdio:['pipe','pipe','ignore']}):
    spawn(powershell,['-NoProfile','-NonInteractive','-Command',command],{windowsHide:true,stdio:['pipe','ignore','ignore']})
  speech=child
  expireAfter(child,neural?warmMs:15000)
  if(neural){
    const lines=createInterface({input:child.stdout!})
    lines.on('line',line=>{
      if(speech!==child||!failure)return
      if(line==='playing'){playing?.();playing=undefined;return}
      if(!/^done [1-9]\d*$/.test(line)){child.kill();return}
      const done=finished
      finished=failure=undefined
      if(freemem()<3*2**30)silence()
      else expireAfter(child,warmMs)
      done?.()
    })
  }
  child.stdin.on('error',()=>{})
  function closed(error:boolean){
    if(speech!==child)return
    playing=undefined
    const done=finished,failed=failure
    clearTimeout(expiry)
    speech=finished=failure=undefined
    if(neural&&failed){failed();return}
    done?.()
    if(error)failed?.()
  }
  child.once('error',()=>closed(true))
  child.once('exit',code=>closed(code!==0))
}

export function speak(answer:string,failed:()=>void,done?: (cancelled?:boolean)=>void,delivery:Delivery={style:'Cinematic',voice:'',mood:'conversation'},onPlay?:()=>void){
  const brief=spokenLead(answer,true)!
  const sid=neuralVoices.get(delivery.voice)
  if(!speech||failure||neural!==canUseNeural(delivery.voice))prepareSpeech(delivery.voice)
  clearTimeout(expiry)
  finished=done
  const plan=speechPlan(brief,delivery)
  if(neural&&sid){
    playing=onPlay
    failure=()=>speak(answer,failed,done,{...delivery,voice:''},onPlay)
    const child=speech!
    expiry=setTimeout(()=>{if(speech===child)child.kill()},45000)
    child.stdin!.write(JSON.stringify({plain:plan.plain,sid,speed:plan.speed})+'\n',err=>{
      if(err&&speech===child)child.kill()
    })
  }else{
    onPlay?.()
    failure=failed
    speech!.stdin!.end(JSON.stringify({...plan,voice:sid?'':delivery.voice}))
  }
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
