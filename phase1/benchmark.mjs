const base = 'http://127.0.0.1:11547/api/'
async function request(path, data) {
  const response = await fetch(base + path, data && {
    method: 'POST', body: JSON.stringify(data)
  })
  if (!response.ok) throw Error(await response.text())
  return response.json()
}

for (const model of ['qwen3.5:4b', 'qwen3:30b-a3b', 'qwen2.5-coder:7b']) {
  const result = await request('generate', {
    model, stream: false, think: false, keep_alive: '10m',
    options: { temperature: 0, num_ctx: 4096, num_predict: 180 },
    prompt: 'Plan a local SQLite job tracker in 4 steps under 100 words. Include due today and overdue reminders, completion without changing application status, rescheduling, and a persistence test using isolated data.'
  })
  const loaded = (await request('ps')).models.find(item => item.name === model)
  console.log(model, {
    seconds: result.total_duration / 1e9,
    loadSeconds: result.load_duration / 1e9,
    tokensPerSecond: result.eval_count * 1e9 / result.eval_duration,
    loadedGiB: loaded?.size / 2 ** 30,
    freeGiB: process.availableMemory() / 2 ** 30
  }, result.response)
  if (!model.includes('coder')) await request('generate', { model, keep_alive: 0 })
}
