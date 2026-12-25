const find=selector=>document.querySelector(selector)
const dialog=find('dialog')
const form=find('form')
const alertBox=find('[role=alert]')
let jobs=[]
let saving=false
function today(){
  const date=new Date()
  return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,10)
}
function element(tag,text){
  const node=document.createElement(tag)
  node.textContent=text
  return node
}
function row(job,reminder){
  const line=element('article','')
  const info=element('div','')
  const label=element(job.url?'a':'strong',job.company)
  if(job.url&&/^https?:\/\//i.test(job.url)){
    label.href=job.url
    label.target='_blank'
    label.rel='noopener noreferrer'
  }
  info.append(label,element('p',job.role))
  line.append(info)
  if(reminder){
    const date=element('input','')
    date.type='date'
    date.value=job.due
    date.setAttribute('aria-label','New date for '+job.company)
    const done=element('button','Done')
    done.onclick=()=>save({...job,due:''})
    const reschedule=element('button','Reschedule')
    reschedule.onclick=()=>{
      if(date.value)save({...job,due:date.value})
      else alertBox.textContent='Choose a new date.'
    }
    line.append(element('em',job.due===today()?'Today':'Overdue'),date,reschedule,done)
  }else{
    const status=find('select').cloneNode(true)
    status.setAttribute('aria-label','Status for '+job.company)
    status.value=job.status
    status.onchange=()=>save({...job,status:status.value})
    const date=element('input','')
    date.type='date'
    date.value=job.due
    date.setAttribute('aria-label','Follow-up for '+job.company)
    date.onchange=()=>save({...job,due:date.value})
    line.append(status,date)
  }
  return line
}
function render(){
  const due=jobs.filter(job=>job.due&&job.due<=today()).sort((a,b)=>a.due.localeCompare(b.due))
  find('#reminders').replaceChildren(...due.map(job=>row(job,true)))
  find('#jobs').replaceChildren(...jobs.map(job=>row(job,false)))
  find('#count').textContent=jobs.length
  if(!due.length)find('#reminders').append(element('p','You’re caught up.'))
  if(!jobs.length)find('#jobs').append(element('p','Add your first job to start tracking applications.'))
}
async function load(){
  const response=await fetch('jobs')
  if(!response.ok)throw Error('Restart the preview to reconnect.')
  jobs=await response.json()
  render()
}
async function save(job){
  if(saving)return
  saving=true
  alertBox.textContent=''
  find('[role=status]').textContent=''
  try{
    const response=await fetch('jobs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(job)})
    if(response.status===409){await load();throw Error('Another tab updated this job. Review and retry.')}
    if(!response.ok)throw Error('Check the fields, listing URL and date. Save failed.')
    if(dialog.open){dialog.close();form.reset()}
    await load()
  }catch(error){
    if(dialog.open)find('[role=status]').textContent=error.message
    else{render();alertBox.textContent=error.message}
  }finally{saving=false}
}
find('#add').onclick=()=>dialog.showModal()
find('#cancel').onclick=()=>dialog.close()
form.onsubmit=event=>{
  event.preventDefault()
  save(Object.fromEntries(new FormData(form)))
}
let day=today()
setInterval(()=>{if(day!==today()){day=today();render()}},30000)
load().catch(error=>alertBox.textContent=error.message)
