$ErrorActionPreference = 'Stop'
New-Item -Force -ItemType Directory .phase1 | Out-Null
$env:XDG_DATA_HOME="$pwd\.phase1\data"
$env:XDG_CONFIG_HOME="$pwd\.phase1\config"
$env:XDG_CACHE_HOME="$pwd\.phase1\cache"
$env:XDG_STATE_HOME="$pwd\.phase1\state"
$env:OPENCODE_DISABLE_MODELS_FETCH="1"
$env:OPENCODE_CONFIG_CONTENT='{"enabled_providers":["ollama"],"provider":{"ollama":{"npm":"@ai-sdk/openai-compatible","options":{"baseURL":"http://127.0.0.1:11547/v1"},"models":{"qwen2.5-coder:7b":{"name":"Local coder","limit":{"context":4096,"output":256}}}}},"permission":"deny"}'
$env:OPENCODE_DISABLE_AUTOUPDATE='1'
opencode run --standalone -m ollama/qwen2.5-coder:7b --format json "Return only the corrected JavaScript source line, no markdown or tools. Fix add to sum both numbers instead of subtracting. Original: export function add(a, b) { return a - b; }" | Set-Content -Encoding utf8NoBOM .phase1/result.jsonl
if ($LASTEXITCODE -ne 0) { throw 'OpenCode failed' }
node phase1/check-edit.mjs
if ($LASTEXITCODE -ne 0) { throw 'Edit verification failed' }
