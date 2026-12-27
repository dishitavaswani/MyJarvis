import type {Style} from './personal'

export function situation(text:string){
  if(/\b(anxious|scared|overwhelmed|upset|stressed|worried|panic|grief|fired|rejected|lost|urgent|emergency|unsafe|frustrated|failed|crash(?:ed)?|stuck|sad|exhausted|struggling|terrified)\b/i.test(text))return 'support'
  if(!/\b(not|never|hasn't|haven't|didn't|isn't|but)\b/i.test(text)&&
    /\b(finished|solved|fixed|passed|succeeded|got the job|it works|we did it)\b/i.test(text))return 'success'
  if(/\b(code|debug|error|test|fix|explain|review|plan|compare|decision|should|tradeoffs|architecture)\b/i.test(text))return 'task'
  return 'conversation'
}

export type Delivery={style:Style,voice:string,mood:ReturnType<typeof situation>}

// Return only a complete first sentence while streaming. Do not read code or link destinations.
export function spokenLead(answer:string,final:boolean){
  const text=speechText(answer)
  return firstSentence(text,final)
}

function speechText(answer:string){
  return answer.slice(0,1600).split(/^\s*(?:\x60{3}|~~~)/m)[0]
    .replace(/\[([^\]\n]+)\]\([^)]+\)/g,'$1')
    .replace(/https?:\/\/\S+/gi,'the link on screen')
    .replace(/\x60[^\x60]*\x60/g,'the code on screen')
    .split('\x60')[0].replace(/^\s*(?:#{1,6}\s+|[-*]\s+|\d+\.\s+)/,'')
    .replace(/\*\*|__|~~/g,'').replace(/\s+/g,' ').trimStart()
}

export function shortReply(answer:string){
  let text=speechText(answer).trim()
  const parts:string[]=[]
  while(text&&parts.length<3){
    const sentence=firstSentence(text,true)!
    if(!text.startsWith(sentence)||parts.join(' ').length+sentence.length>240)break
    parts.push(sentence)
    text=text.slice(sentence.length).trim()
  }
  return parts.length?parts:[brief('')]
}

function firstSentence(text:string,final:boolean){
  for(const match of text.matchAll(/[.!?]+["”’)]?(?=\s)/g)){
    const sentence=text.slice(0,match.index+match[0].length)
    if(/\b(?:mr|mrs|dr|prof|ms|e\.g|i\.e|[a-z])\.$/i.test(sentence))continue
    return brief(sentence)
  }
  if(final)return brief(text.trim())
}

function brief(text:string){
  return !text||text.length>180?'Your reply is ready on screen.':text
}

export function speechPlan(text:string,{style,mood,voice}:Delivery){
  const calm=mood==='support'||situation(text)==='support',bright=mood==='success'&&style!=='Direct'
  const rate=calm?'-10%':bright?'+4%':style==='Direct'?'+6%':style==='Warm'?'-4%':'-2%'
  const pitch=calm?'-4%':bright?'+6%':style==='Warm'?'+3%':style==='Cinematic'?'-3%':'default'
  const pause=calm?230:style==='Direct'?85:style==='Warm'?170:140
  // Neither model nor user text can create speech markup or external audio references.
  const plain=text.replace(/[\u0000-\u001f\ufffe\uffff]/g,' ').replace(/\b(API|CPU|GPU|SQL|HTML|CSS|URL|AI)\b/g,s=>s.split('').join(' '))
  const safe=plain.replace(/[,;:—]\s+|\s+-\s+/g,m=>m.trim()+'\u0000')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
  const body=safe.replaceAll('\u0000','<break time="'+pause+'ms"/> ')
  const ssml='<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US">'+
    '<prosody rate="'+rate+'" pitch="'+pitch+'">'+body+'</prosody></speak>'
  return {voice,plain,ssml,speed:1+parseInt(rate,10)/100}
}
