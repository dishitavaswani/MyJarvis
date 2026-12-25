import {createRequire} from 'node:module'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdtempSync,readFileSync,rmSync,realpathSync,lstatSync,renameSync,writeFileSync,readdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import type {Files} from '../workers/coding'
import type {Plan} from './plans'
import type {Run} from './coordinator'

const base=process.versions.electron?join(__dirname,'..'):process.cwd()
const root=join(base,'tracker')
export const names=['index.html','styles.css','app.js','server.mjs']
export function template(file:string){
  if(!names.includes(file))throw Error('Unknown tracker source')
  return readFileSync(join(root,file),'utf8')
}
export function trusted(files:Files){
  for(const name of names){
    const source=template(name)
    if(name==='styles.css'&&files[name]?.startsWith(source)&&
      /^:root\{--accent:#[0-9a-fA-F]{6}\}$/.test(files[name]!.slice(source.length)))continue
    if(files[name]!==source)throw Error('Review the changed tracker build before launch.')
  }
}
type Service={url:string,close:()=>Promise<void>}
async function launch(folder:string,files:Files):Promise<Service>{
  trusted(files)
  const runtime=await import(pathToFileURL(join(root,'server.mjs')).href)
  return runtime.serve(folder,files)
}
export async function walkthrough(files:Files,signal:AbortSignal,report:(step:string)=>void){
  const playwright:typeof import('playwright-core')=createRequire(join(base,'package.json'))('playwright-core')
  const folder=realpathSync.native(mkdtempSync(join(tmpdir(),'jarvis-tracker-')))
  let service:Service|undefined
  let browser:import('playwright-core').Browser|undefined
  try{
    service=await launch(folder,files)
    browser=await playwright.chromium.launch({channel:'chrome',headless:true})
    const page=await browser.newPage({timezoneId:'UTC',serviceWorkers:'block'})
    page.setDefaultTimeout(5000)
    await page.route('**/*',route=>route.request().url().startsWith(service!.url)?route.continue():route.abort())
    await page.clock.install({time:new Date('2026-04-10T12:00:00Z')})
    await page.goto(service.url)
    await page.getByText('You’re caught up.').waitFor()
    const button=(name:string)=>page.getByRole('button',{name,exact:true})
    const row=(company:string)=>page.locator('#reminders article').filter({hasText:company})
    for(const [company,date] of [['Pine','2026-04-10'],['Oak','2026-04-09']]){
      signal.throwIfAborted()
      await button('+ Add job').click()
      const form=page.locator('form')
      await form.getByLabel('Company').fill(company)
      await form.getByLabel('Role').fill('Engineer')
      await form.getByLabel('Listing URL').fill('https://example.org/job')
      await form.getByLabel('Follow-up date').fill(date)
      await button('Save job').click()
      await row(company).waitFor()
    }
    await row('Pine').getByText('Today').waitFor()
    await row('Oak').getByText('Overdue').waitFor()
    report('Added two jobs and confirmed today and overdue reminders')
    const status=page.getByLabel('Status for Pine')
    const changed=page.waitForResponse(r=>r.url().endsWith('/jobs')&&r.request().method()==='GET')
    await status.selectOption('Applied')
    await changed
    await page.locator('#jobs article').filter({hasText:'Pine'}).locator('select option:checked').filter({hasText:'Applied'}).waitFor({state:'attached'})
    await row('Pine').getByText('Done').click()
    await row('Pine').waitFor({state:'detached'})
    await page.getByLabel('New date for Oak').fill('2026-04-11')
    await row('Oak').getByText('Reschedule').click()
    await page.getByText('You’re caught up.').waitFor()
    report('Completed one follow-up and rescheduled another')
    await service.close()
    service=await launch(folder,files)
    await page.goto(service.url)
    await page.getByText('You’re caught up.').waitFor()
    if(await page.locator('#jobs article').count()!==2||await status.inputValue()!=='Applied'||
      await page.getByLabel('Follow-up for Pine').inputValue()!==''||
      await page.getByLabel('Follow-up for Oak').inputValue()!=='2026-04-11')throw Error('Restart persistence failed')
    report('Restarted the server and verified jobs, status and dates')
    await page.clock.fastForward(86400000)
    await row('Oak').getByText('Today').waitFor()
    report('Advanced one day and verified the reminder returned')
  }finally{
    await browser?.close()
    await service?.close()
    rmSync(folder,{recursive:true,force:true})
  }
}

function directory(plan:Plan){return join(plan.folder,'Jarvis-tracker-'+plan.project)}
export function dataFolder(plan:Plan){
  const folder=directory(plan)
  const entry=lstatSync(folder,{throwIfNoEntry:false})
  if(!entry){
    const staged=mkdtempSync(join(plan.folder,'.tracker-'))
    writeFileSync(join(staged,'.gitignore'),'applications.sqlite*\n')
    writeFileSync(join(staged,'.jarvis-tracker'),String(plan.project))
    renameSync(staged,folder)
  }
  if(realpathSync.native(folder)!==folder||!lstatSync(folder).isDirectory())throw Error('Unsafe tracker folder')
  const marker=join(folder,'.jarvis-tracker')
  if(!lstatSync(marker).isFile()||readFileSync(marker,'utf8')!==String(plan.project))throw Error('Choose a dedicated tracker folder')
  return folder
}
export class Preview{
  private current?:{key:string,service:Service}
  async stop(){
    const previous=this.current
    this.current=undefined
    await previous?.service.close()
  }
  async open(plan:Plan,run:Run){
    const key=plan.directory
    if(this.current?.key===key)return this.current.service.url
    await this.stop()
    const service=await launch(dataFolder(plan),run.working)
    this.current={key,service}
    return service.url
  }
}
export function conflicts(plan:Plan,previous:Run|undefined){
  const changes:Files={}
  if(!previous)return changes
  const folder=join(dataFolder(plan),'v'+previous.revision)
  if(realpathSync.native(folder)!==folder)throw Error('Check previous build folder')
  for(const file of names){
    const path=join(folder,file)
    const entry=lstatSync(path,{throwIfNoEntry:false})
    if(entry&&(!entry.isFile()||entry.nlink!==1||entry.size>100000))throw Error('Unsafe file in applied version')
    const content=entry?readFileSync(path,'utf8'):null
    if(content!==previous.working[file])changes[file]=content
  }
  return changes
}
export function applyBuild(plan:Plan,run:Run){
  trusted(run.working)
  const folder=dataFolder(plan)
  const target=join(folder,'v'+plan.revision)
  if(lstatSync(target,{throwIfNoEntry:false})){
    if(realpathSync.native(target)!==target||readdirSync(target).length!==names.length||
      Object.keys(conflicts(plan,run)).length)throw Error('Target already exists. Review local files.')
    return target
  }
  const staged=mkdtempSync(join(folder,'.applying-'))
  try{
    for(const name of names)writeFileSync(join(staged,name),run.working[name]!,{flag:'wx'})
    renameSync(staged,target)
    return target
  }catch(error){
    rmSync(staged,{recursive:true,force:true})
    throw error
  }
}
