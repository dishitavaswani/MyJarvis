import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'

const events = readFileSync('.phase1/result.jsonl', 'utf8').trim().split(/\r?\n/).map(line => JSON.parse(line))
assert.equal(events.at(-1).part.reason, 'stop')
const patch = events.filter(event => event.type === 'text').map(event => event.part.text).join('').trim()
// Permit only the intended change. Never execute arbitrary model output.
assert.match(patch, /^export function add\(a, b\) \{ return a \+ b; \}$/)
const dir = mkdtempSync(resolve('.phase1', 'edit-'))
const source = resolve(dir, 'add.mjs')
const test = resolve(dir, 'check.mjs')
writeFileSync(source, 'export function add(a, b) { return a - b; }')
writeFileSync(test, "import {add} from './add.mjs'; if (add(3, 2) !== 5 || add(-2, 2) !== 0) process.exit(1)")
function check(expected) {
  const result = spawnSync(process.execPath, [test], {cwd: dir})
  assert.equal(result.status, expected, result.stderr?.toString())
}
check(1)
writeFileSync(source, patch)
check(0)
console.log('Baseline failed as expected. Local OpenCode edit passed both cases.')
