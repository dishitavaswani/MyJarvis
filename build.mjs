import {build} from 'esbuild'
import {copyFile} from 'node:fs/promises'
await build({entryPoints:['desktop/main.ts','desktop/preload.ts','desktop/guide.ts'],outdir:'dist',
  bundle:true,minify:true, platform:'node',external:['electron'],outExtension:{'.js':'.cjs'}})
await build({entryPoints:['ui/App.tsx'],bundle:true,minify:true,outfile:'dist/app.js',jsx:'automatic',
  define:{'process.env.NODE_ENV':'"production"'}})
await copyFile('ui/index.html','dist/index.html')

await copyFile('ui/setup.html','dist/setup.html')

import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const notices=['react/LICENSE','react-dom/LICENSE','scheduler/LICENSE','lucide-react/LICENSE','lodash/LICENSE','esbuild/LICENSE.md','playwright-core/LICENSE','playwright-core/NOTICE','playwright-core/ThirdPartyNotices.txt']
const mit=readFileSync('node_modules/esbuild/LICENSE.md','utf8').split('Permission is hereby')[1]
assert.ok(mit?.includes('THE SOFTWARE IS PROVIDED'))
const sections=notices.map(name=>name+'\n'+readFileSync(join('node_modules',name),'utf8'))
for(const [component,owner] of [
  ['Whisper tiny.en model weights (GGML conversion) https://github.com/openai/whisper','2022 OpenAI'],
  ['whisper.cpp b5907 and ggml https://github.com/ggml-org/whisper.cpp/tree/b5907','2023-2026 The ggml authors']
]){
  sections.push(component+'\nMIT License\nCopyright (c) '+owner+'\n\nPermission is hereby'+mit)
}
sections.push('Electron and Chromium components including FFmpeg: see LICENSE.electron.txt and LICENSES.chromium.html beside MyJarvis.exe.')
writeFileSync('dist/Notices.txt',sections.join('\n\n'))
