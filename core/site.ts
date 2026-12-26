import {createRequire} from 'node:module'
import {join,dirname} from 'node:path'
import {mkdirSync,mkdtempSync,writeFileSync,renameSync,rmSync,lstatSync,realpathSync} from 'node:fs'
import {compileSite,origin,routeSite} from '../workers/verify'
import type {Run} from './coordinator'
import {supported} from '../workers/coding'

export function entry(run:Run){
  const pages=Object.keys(run.verified??{}).filter(name=>name.endsWith('.html'))
  return pages.includes('index.html')?'index.html':pages[0]
}

export class SitePreview{
  page?:import('playwright-core').Page
  private generation=0
  async stop(){
    this.generation++
    const page=this.page
    this.page=undefined
    await page?.context().close().catch(()=>{})
  }
  async open(database:string,run:Run,authorize:()=>unknown){
    const file=entry(run)
    if(!file||!run.verified)throw Error('Recheck this build')
    await this.stop()
    const generation=this.generation
    const {assets}=await compileSite(run.verified,new AbortController().signal)
    authorize()
    if(generation!==this.generation)throw Error('Preview cancelled')
    const base=process.versions.electron?join(__dirname,'..'):process.cwd()
    const playwright:typeof import('playwright-core')=createRequire(join(base,'package.json'))('playwright-core')
    const profile=database+'.preview-'+run.project
    mkdirSync(profile,{recursive:true})
    if(realpathSync.native(profile)!==profile||lstatSync(profile).isSymbolicLink())throw Error('Unsafe preview profile')
    const context=await playwright.chromium.launchPersistentContext(profile,{
      channel:'chrome',chromiumSandbox:true,headless:false,serviceWorkers:'block',acceptDownloads:false,
      args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND','--disable-sync']})
    try{
      const page=context.pages()[0]??await context.newPage()
      await routeSite(page,assets,file,()=>{})
      authorize()
      if(generation!==this.generation)throw Error('Preview cancelled')
      this.page=page
      await page.goto(origin+file,{timeout:10000})
      authorize()
      if(generation!==this.generation||page.isClosed())throw Error('Preview closed')
    }catch(error){
      await context.close().catch(()=>{})
      throw error
    }
  }
}

export function publish(folder:string,run:Run){
  if(!run.verified||!entry(run)||realpathSync.native(folder)!==folder)throw Error('Review the build folder')
  const target=join(folder,'.jarvis-site-'+run.project+'-v'+run.revision)
  if(lstatSync(target,{throwIfNoEntry:false}))throw Error('Version folder already exists')
  const staged=mkdtempSync(join(folder,'.site-'))
  try{
    for(const [file,source] of Object.entries(run.verified)){
      if(!supported(file)||source===null)throw Error('Invalid site file')
      const path=join(staged,file)
      mkdirSync(dirname(path),{recursive:true})
      writeFileSync(path,source,{flag:'wx'})
    }
    if(run.library){
      mkdirSync(join(staged,'vendor'))
      writeFileSync(join(staged,'vendor','lodash.min.js'),run.library,{flag:'wx'})
    }
    renameSync(staged,target)
    return target
  }catch(error){
    rmSync(staged,{recursive:true,force:true})
    throw error
  }
}
