import assert from 'node:assert/strict'
import {test} from 'node:test'
import {resolve} from 'node:path'
import {auditInstaller} from './runtime-audit.mjs'

test('Reject the former all-in-one installer, accept only the audited app payload',()=>{
  const previous=resolve('release/phase211')
  assert.throws(()=>auditInstaller(resolve(previous,'MyJarvis-Setup.exe'),resolve(previous,'win-unpacked/resources/app')),
    error=>error.code==='ERR_ASSERTION'&&error.message.includes('Only the application may be packaged'))
  const current=resolve('release/phase212')
  auditInstaller(resolve(current,'invite-2.1.2/MyJarvis-Setup.exe'),resolve(current,'win-unpacked/resources/app'))
})
