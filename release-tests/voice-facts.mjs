import {test} from 'node:test'
import assert from 'node:assert/strict'

const prompts=[
  ['What is the capital of Canada?',/Ottawa/i],
  ['What is the largest ocean?',/Pacific/i],
  ['How many minutes are in two hours?',/120|one hundred (and )?twenty/i],
  ['Who wrote Pride and Prejudice?',/Jane Austen/i],
  ['What planet is closest to the Sun?',/Mercury/i],
  ['What is the chemical symbol for gold?',/\bAu\b/]
]

test('offline model comparison for short spoken questions',{timeout:180000},async()=>{
  const api='http://127.0.0.1:11434/api/'
  const {models}=await (await fetch(api+'tags',{redirect:'error'})).json()
  for(const model of ['qwen3.5:4b','qwen3.5:2b']){
    assert.ok(models.some(m=>m.name===model&&!m.remote_host&&!m.remote_model))
    const times=[]
    let correct=0
    for(const [i,[question,expected]] of prompts.entries()){
      const response=await fetch(api+'chat',{method:'POST',redirect:'error',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({model,think:false,stream:false,keep_alive:i===prompts.length-1?'2s':'1m',
          messages:[{role:'system',content:'Answer aloud in a few words. Plain text.'},{role:'user',content:question}],
          options:{temperature:0,seed:23,num_ctx:4096,num_predict:48}})})
      assert.ok(response.ok)
      const result=await response.json()
      if(expected.test(result.message.content))correct++
      times.push(Math.round(result.total_duration/1e6))
    }
    console.log(model,{correct,first:times[0],warmMedian:times.slice(1).sort((a,b)=>a-b)[2]})
    assert.equal(correct,prompts.length)
  }
})
