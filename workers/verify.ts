import {execFile} from 'node:child_process'
import {createRequire} from 'node:module'
import {join} from 'node:path'

const base=process.versions.electron?join(__dirname,'..'):process.cwd()

export function verify(file:string,source:string){
  if(!source.trim()||source.includes('\x60\x60\x60'))return Promise.resolve('Expected nonempty source without Markdown fences.')
  const canonical=file.endsWith('.html')?'index.html':file.endsWith('.css')?'styles.css':'app.js'
  if(file==='package.json'){
    try{JSON.parse(source);return Promise.resolve('')}catch{return Promise.resolve('Invalid package JSON')}
  }
  return invoke({file:canonical,source}) as Promise<string>
}

export class CheckFailure extends Error{
  constructor(readonly file:string,message:string){super(message)}
}
type Site={steps:string[],assets:Record<string,string>}

export async function compileSite(files:Record<string,string|null>,signal:AbortSignal){
  const result=await invoke({files,browser:true})
  signal.throwIfAborted()
  if(typeof result==='string'){
    if(result.startsWith('Outside dependency'))throw new CheckFailure('package.json',result)
    const target=result.match(/^(?:Missing or external script or stylesheet in |Isolated build failed for )(.+)$/)?.[1]
    if(target)throw new CheckFailure(target,result)
    throw Error(result)
  }
  if(!result.steps?.length||!result.assets)throw Error('Missing build evidence')
  return result
}

export async function buildSite(files:Record<string,string|null>,signal:AbortSignal,checks='',library?:(source?:string)=>void){
  const result=await compileSite(files,signal)
  library?.(result.assets['vendor/lodash.min.js'])
  return [...result.steps,...await browserCheck(result.assets,signal,checks)]
}

function invoke(input:object){
  return new Promise<string|Site>((resolve,reject)=>{
    const child=execFile('python.exe',['-I','-B',join(base,'workers/check.py')],
      {windowsHide:true,timeout:45000,maxBuffer:12000000},(error,output)=>{
        if(error)return reject(Error('Isolated check unavailable. Check Python, Node and AppContainer permissions.'))
        try{resolve(JSON.parse(output))}catch{reject(Error('Unreadable verifier response'))}
      })
    child.stdin?.on('error',reject)
    child.stdin?.end(JSON.stringify(input))
  })
}

export const origin='https://project.invalid/'
type Page=import('playwright-core').Page

export async function routeSite(page:Page,assets:Site['assets'],file:string,fail:(reason:string)=>void){
  await page.context().route('**/*',async route=>{
    const request=route.request()
    const name=request.url().slice(origin.length)
    if(!request.url().startsWith(origin)||!Object.hasOwn(assets,name)||request.method()!=='GET'||
      (request.isNavigationRequest()&&(name!==file||request.frame()!==page.mainFrame()))){
      fail('Chrome blocked navigation or an unavailable asset. Use staged local files only.')
      return route.abort()
    }
    return route.fulfill({body:assets[name],contentType:name.endsWith('.html')?'text/html; charset=utf-8':
      name.endsWith('.css')?'text/css':'text/javascript',headers:{
      'Content-Security-Policy':"sandbox allow-scripts allow-same-origin; default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'none'",
      'X-DNS-Prefetch-Control':'off'}})
  })
}

async function interactions(page:Page,checks:string,file:string){
  const steps=checks.split(/\r?\n/).map(line=>line.trim()).filter(line=>line.startsWith('@browser '))
  if(steps.length>20)throw Error('Review browser steps. Maximum 20.')
  for(const [index,line] of steps.entries()){
    const match=/^@browser (fill|click|contains) (#[A-Za-z][\w-]{0,63})(?: (.{1,120}))?$/.exec(line)
    if(line==='@browser reload'){
      await page.reload()
      continue
    }
    if(!match||((match[1]==='click')!==!match[3]))throw Error('Review browser step '+(index+1))
    const [,action,id,value]=match
    const element=page.locator(id)
    try{
      if(action==='fill')await element.fill(value)
      if(action==='click')await element.click()
      if(action==='contains'){
        await element.waitFor({state:'visible'})
        if(!(await element.innerText()).includes(value))throw Error()
      }
    }catch{
      throw new CheckFailure(file,'Browser step '+(index+1)+' failed. Check '+action+' on '+id+' against the approved checks.')
    }
  }
  return steps.length
}

export async function browserCheck(assets:Site['assets'],signal:AbortSignal,checks=''){
  const pages=Object.keys(assets).filter(file=>file.endsWith('.html'))
  if(!pages.length&&checks.includes('@browser '))throw Error('Browser checks require an HTML entry point')
  if(!pages.length)return ['Source checks only. Browser skipped because there is no HTML entry point.']

  const playwright:typeof import('playwright-core')=createRequire(join(base,'package.json'))('playwright-core')
  const browser=await playwright.chromium.launch({channel:'chrome',chromiumSandbox:true,headless:true,
    args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND']})
  const stop=()=>{void browser.close().catch(()=>{})}
  signal.addEventListener('abort',stop,{once:true})
  const evidence:string[]=[]
  try{
    for(const file of pages){
      signal.throwIfAborted()
      const page=await browser.newPage({serviceWorkers:'block',acceptDownloads:false})
      let failure:CheckFailure|undefined
      const fail=(reason:string,target=file)=>{failure??=new CheckFailure(target,reason)}
      page.on('pageerror',error=>{
        const script=error.stack?.match(/https:\/\/project\.invalid\/([\w./-]+\.m?js):/)?.[1]
        // Only static hints can cross from the generated page into repair prompts.
        const hint=error.name==='SyntaxError'?'Fix JavaScript syntax. Parenthesize arithmetic before calling methods.':
          error.message.includes('.reduce is not a function')?'Use reduce only on arrays. Convert NodeList with Array.from.':
          /properties of null/i.test(error.message)?'Check IDs and run DOM code after the elements exist.':
          'Check initialization and DOM selectors.'
        fail('Chrome reported a script exception. '+hint,
          script&&Object.hasOwn(assets,script)?script:file)
      })
      page.on('console',event=>{
        if(event.type()==='error')fail('Chrome reported a console error. Check local assets and browser permissions.')
      })
      await routeSite(page,assets,file,fail)
      page.setDefaultTimeout(5000)
      try{
        await page.goto(origin+file)
        if(file===(pages.includes('index.html')?'index.html':pages[0])){
          const count=await interactions(page,checks,file)
          if(count)evidence.push('Chrome completed '+count+' approved interaction steps on '+file)
        }
        await page.waitForTimeout(300)
        if(!(await page.locator('body').innerText()).trim())fail('Render visible text in the document body.')
      }catch(error){
        if(!failure)throw error
      }
      if(failure)throw failure
      evidence.push('Chrome rendered '+file+' with visible text and no startup errors')
      await page.context().close()
    }
    return evidence
  }finally{
    signal.removeEventListener('abort',stop)
    await browser.close()
  }
}
