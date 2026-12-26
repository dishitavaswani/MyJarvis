import {randomBytes,createHash} from 'node:crypto'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {validateLogin,type Login} from './permissions'

type Open=(url:string,code?:string)=>Promise<void>
const random=()=>randomBytes(32).toString('base64url')
const googleScopes:Record<string,string>={
  drive:'drive.file',snapshots:'drive.file',inbox:'gmail.metadata',calendar:'calendar.events.readonly'
}

export async function signIn(login:Login,open:Open,signal:AbortSignal,request=fetch){
  validateLogin(login)
  const post=async(url:string,fields:Record<string,string>)=>{
    signal.throwIfAborted()
    const response=await request(url,{method:'POST',redirect:'error',credentials:'omit',
      signal:AbortSignal.any([signal,AbortSignal.timeout(20000)]),
      headers:{Accept:'application/json'},body:new URLSearchParams(fields)})
    if(!response.ok)throw Error('Sign-in failed')
    return await response.json() as Record<string,string|number>
  }
  const client_id=login.client
  if(login.service==='GitHub'){
    const start=await post('https://github.com/login/device/code',{client_id,scope:'read:user'})
    if(typeof start.user_code!=='string'||typeof start.device_code!=='string')throw Error('Enable GitHub device flow')
    await open('https://github.com/login/device',start.user_code)
    let interval=Math.max(5,Number(start.interval)||5)
    for(;;){
      await delay(interval*1000,undefined,{signal})
      const result=await post('https://github.com/login/oauth/access_token',{
        client_id,device_code:start.device_code,grant_type:'urn:ietf:params:oauth:grant-type:device_code'})
      if(result.error==='slow_down')interval+=5
      else if(result.error!=='authorization_pending')return result
    }
  }
  const google=login.service==='Google'
  const endpoint=google?'https://accounts.google.com/o/oauth2/v2/auth':'https://www.linkedin.com/oauth/native-pkce/authorization'
  const exchange=google?'https://oauth2.googleapis.com/token':'https://www.linkedin.com/oauth/v2/accessToken'
  const scope=google?'openid email '+[...new Set(login.rights.map(right=>'https://www.googleapis.com/auth/'+googleScopes[right]))].join(' '):'openid profile'
  const verifier=random(),state=random()
  const server=createServer()
  try{
    server.listen(0,'127.0.0.1')
    await once(server,'listening',{signal})
    const addr=server.address()
    if(!addr||typeof addr==='string')throw Error('Loopback unavailable')
    const host='127.0.0.1:'+addr.port
    const redirect_uri='http://'+host+'/callback'
    const response=new Promise<string>(resolve=>{
      server.on('request',(req,res)=>{
        if(req.method!=='GET'||req.headers.host!==host||!req.url?.startsWith('/callback?')){
          res.writeHead(404).end()
          return
        }
        const params=new URLSearchParams(req.url.slice('/callback?'.length))
        if(params.get('state')!==state){res.writeHead(403).end();return}
        res.writeHead(200,{'Content-Type':'text/plain','Cache-Control':'no-store'}).end('Return to MyJarvis to check sign-in.')
        resolve(params.get('code')??'')
      })
    })
    const params=new URLSearchParams({client_id,redirect_uri,response_type:'code',state,scope,
      code_challenge_method:'S256',code_challenge:createHash('sha256').update(verifier).digest('base64url')})
    signal.throwIfAborted()
    await open(endpoint+'?'+params)
    signal.throwIfAborted()
    const code=await Promise.race([response,once(signal,'abort').then(()=>'')])
    if(!code)throw Error('Sign-in cancelled')
    const form:Record<string,string>={client_id,redirect_uri,code,grant_type:'authorization_code',code_verifier:verifier}
    if(google&&login.secret)form.client_secret=login.secret
    const result=await post(exchange,form)
    if(typeof result.scope==='string'){
      const granted=result.scope.split(/\s+/)
      if(scope.split(' ').some(item=>!granted.includes(item)&&
        !(item==='email'&&granted.includes('https://www.googleapis.com/auth/userinfo.email'))))
        throw Error('Requested permissions were not granted')
    }
    return result
  }finally{server.close();server.closeAllConnections()}
}
