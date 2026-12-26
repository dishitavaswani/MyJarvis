export const services={
  GitHub:{repos:'List repositories',issues:'List assigned issues'},
  Google:{drive:'List app-accessible Drive files',snapshots:'Use Drive for confirmed Storage sync',
    inbox:'Read unread inbox count',calendar:'List upcoming primary calendar events'},
  LinkedIn:{profile:'Read my basic profile'}
}
export type Service=keyof typeof services
export type Grant={id:string,service:Service,account:string,label:string,rights:string[],until:number,saved:boolean}
export type Login={service:Service,client:string,secret?:string,rights:string[]}
export type ConnectionRequest=
  | {action:'list'|'cancel'}
  | {action:'signin',login:Login}
  | {action:'approve',id:string,saved:boolean}
  | {action:'disconnect',id:string}
  | {action:'read'|'revoke',id:string,right:string}

export function validateLogin(login:Login){
  if(typeof login.service!=='string'||!Object.hasOwn(services,login.service)||typeof login.client!=='string'||!/^[\w.-]{3,200}$/.test(login.client)||
    login.service==='Google'&&!login.client.endsWith('.apps.googleusercontent.com')||
    !Array.isArray(login.rights)||!login.rights.length||login.rights.length>4||
    login.rights.some(right=>typeof right!=='string'||!Object.hasOwn(services[login.service],right)))
    throw Error('Unsupported permission or client')
}
