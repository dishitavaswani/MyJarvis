import {build} from 'esbuild'
import {copyFile} from 'node:fs/promises'
await build({entryPoints:['desktop/main.ts','desktop/preload.ts','desktop/guide.ts'],outdir:'dist',
  bundle:true,minify:true, platform:'node',external:['electron'],outExtension:{'.js':'.cjs'}})
await build({entryPoints:['ui/App.tsx'],bundle:true,minify:true,outfile:'dist/app.js',jsx:'automatic',
  define:{'process.env.NODE_ENV':'"production"'}})
await copyFile('ui/index.html','dist/index.html')

await copyFile('ui/setup.html','dist/setup.html')
