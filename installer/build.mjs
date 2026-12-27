import {cpSync,mkdtempSync,readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'

const runtime='electron-v45.8.2-win32-x64.zip'
const pin=JSON.parse(readFileSync('node_modules/electron/checksums.json','utf8'))[runtime]
const rules=readFileSync('installer/runtime.nsh','utf8')
assert.ok(pin && rules.includes('"'+pin+'"') && rules.includes('"'+runtime+'"'),'Review the Electron pin before upgrading')
const root=resolve('release/phase212')
const build=(...args)=>execFileSync(process.execPath,['node_modules/electron-builder/cli.js','--win',...args,
  '--x64','--publish','never','--config.directories.output='+root],{stdio:'inherit'})
// The complete tree is for local testing only. NSIS receives a separate app-only tree.
build('dir')
const stage=mkdtempSync(join(root,'app-only-'))
const app=join('resources','app')
cpSync(join(root,'win-unpacked',app),join(stage,app),{recursive:true})
build('nsis','--prepackaged',stage,'--config.nsis.include=installer/runtime.nsh')
await import('../release-tests/bundle.mjs')
