import {existsSync} from 'node:fs'
import {join} from 'node:path'

// Check before starting Whisper. A missing dependency otherwise opens a blocking Windows dialog.
export function voiceRuntime(){
  const system=join(process.env.SystemRoot!,'System32')
  return ['msvcp140.dll','vcruntime140.dll','vcruntime140_1.dll'].every(file=>existsSync(join(system,file)))
}
