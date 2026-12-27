import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdirSync,mkdtempSync,readFileSync,readdirSync,statSync} from 'node:fs'
import {join,resolve} from 'node:path'

// Inspect the installer bytes independently of electron-builder's staging tree.
export function auditInstaller(file,payload){
  const reader=resolve('node_modules/electron-winstaller/vendor/7z-x64.exe')
  const run=(...args)=>execFileSync(reader,args,{encoding:'utf8',windowsHide:true})
  const listing=run('l','-slt',file).split('----------').pop()
  const paths=[...listing.matchAll(/^Path = (.+)$/gm)].map(match=>match[1].trim().replaceAll('\\','/')).sort()
  const helpers=['System.dll','UAC.dll','StdUtils.dll','nsDialogs.dll','modern-wizard.bmp','nsExec.dll','app-64.7z','nsis7z.dll','WinShell.dll']
  assert.deepEqual(paths,[...helpers.map(name=>'$PLUGINSDIR/'+name),'$R0/Uninstall MyJarvis.exe'].sort(),'Unexpected outer installer files')
  mkdirSync('.test-run',{recursive:true})
  const dir=mkdtempSync(resolve('.test-run','audit-'))
  run('e',file,'$PLUGINSDIR\\app-64.7z','-o'+dir)
  const unpack=join(dir,'contents')
  run('x',join(dir,'app-64.7z'),'-o'+unpack)
  const files=root=>readdirSync(root,{recursive:true}).filter(name=>statSync(join(root,name)).isFile()).sort()
  const actual=files(unpack)
  assert.deepEqual(actual,files(payload).map(name=>join('resources','app',name)),'Only the application may be packaged')
  const sum=path=>createHash('sha256').update(readFileSync(path)).digest('hex')
  const forbidden=sum(resolve('node_modules/electron/dist/ffmpeg.dll'))
  for(const name of actual){
    const relative=name.replaceAll('\\','/').slice('resources/app/'.length)
    assert.doesNotMatch(relative,/ffmpeg|electron\.exe|\.(zip|7z|asar|node)$/i)
    if(/\.(exe|dll)$/i.test(relative)){
      assert.match(relative,/^(?:offline\/@esbuild\/win32-x64\/esbuild\.exe|\.voice\/bin\/Release\/(?:whisper-cli\.exe|whisper\.dll|ggml[-\w]*\.dll))$/i)
    }
    const hash=sum(join(unpack,name))
    assert.notEqual(hash,forbidden,'Bundled FFmpeg binary detected')
    assert.equal(hash,sum(join(payload,relative)),relative)
  }
  console.log('Verified app-only installer:',actual.length,'files match, no Electron runtime or FFmpeg DLL')
}
