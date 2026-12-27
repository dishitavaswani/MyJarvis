# Phase 22.1 local benchmark

**Recommendation** Keep Ollama 2B for short greetings, 4B for everyday chat and routine planning, and Coder 7B for development pending a real project comparison. Colibri 2B is an optional alternative for free-form planning. No new model is necessary for these tasks.

## Measurements

Intel i7-11850H, about 32 GiB RAM, Intel UHD, CPU inference. Each cell reports the median elapsed milliseconds for a complete reply and passes out of three. Lower times are better only when the answer passes.

| Engine and model | Short answer | Dependency order | Correct one line |
|---|---:|---:|---:|
| Ollama Qwen3.5 2B Q8_0 | 289 (3/3) | 1757 (0/3) | 413 (3/3) |
| Colibri Qwen3.5 2B Q8_0 | 500 (3/3) | 1660 (3/3) | 737 (3/3) |
| Ollama Qwen3.5 4B Q4_K_M | 403 (3/3) | 891 (3/3) | 560 (3/3) |
| Colibri Qwen3.5 4B Q4_K_M | 880 (3/3) | 1803 (3/3) | 1364 (3/3) |
| Ollama Qwen2.5 Coder 7B Q4_K_M | 505 (3/3) | 1736 (0/3) | 749 (3/3) |

Both engines used the same local text weights, a 4096 context, temperature zero, thinking disabled and a 64-token cap. One untimed round preceded three timed rounds. Repeated short prompts can benefit from caching. Each engine uses its own chat template. These checks measure exact format and short answers, not long-context quality, OpenCode performance or project completion. No cloud model, model download or persistent routing change.

## Compatibility

[Colibri 2.4.0](https://github.com/JustVugg/colibri/releases/tag/v2.4.0) imported both Qwen3.5 models in link mode. Keep their Ollama weights in place. Re-import after replacing or removing those files. Its importer rejected the Coder 7B qwen2 architecture. The 18 GB Qwen3 30B model exceeded measured free memory even before the router's reserve, so neither engine was timed on it.

Live 2B streaming passed. The qwen36 engine rejected strict JSON schemas with HTTP 400. A live Jarvis request retried on Ollama 4B and returned valid structured output. As with other generation failures this disables Colibri for the session until re-enabled. The 4096 context used here excludes Colibri from Jarvis OpenCode dispatch, which requires 8192.

## Repeat locally

On the evaluated laptop, run the following in PowerShell to serve the existing 2B index. Substitute qwen-4b in both places for 4B. Stop the foreground server with Ctrl+C before switching. No startup service was added.

```powershell
$dir = "$env:LOCALAPPDATA\MyJarvisTools\colibri-2.4.0"
python.exe "$dir\coli" serve --model "$dir\qwen-2b" --model-id qwen-2b --host 127.0.0.1 --port 8000 --gpu none --ctx 4096 --no-think
```

In another terminal from the repository root, run one benchmark at a time with the matching local model ID.

```powershell
node release-tests/local-benchmark.mjs colibri qwen-2b
node release-tests/local-benchmark.mjs ollama qwen3.5:2b
```

The benchmark uses synthetic prompts and does not enable the provider in the app. To opt in separately in the 2.2.0 preview, use Main chat > Models > Check Colibri > Test and enable Colibri.
