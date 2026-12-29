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

## Phase 22.2 - Development workloads

The Windows project harness used approved synthetic briefs, new temporary profiles and folders, the real local OpenCode executable and existing Ollama models. The briefs specified files and checks. These runs exercise implementation, verification and repair after approval. They do not measure autonomous planning from an unstructured idea.

| Run | Elapsed | Outcome |
|---|---:|---|
| Three-file counter, original | 141.7 s | Three first-pass files and four Chrome interactions |
| Three-file counter, updated | 66.8 s | Three first-pass files and the same four Chrome interactions |
| Expense tracker, intermediate | 834.4 s | Two repairs exhausted and original snapshot restored |
| Expense tracker, updated | 179.5 s | One automatic repair, 14 Chrome steps and successful review |

Times cover whole harness processes, including browser checks. The counter took about 53% less time in this pair. A single pair cannot control for model residency, CPU contention, or generated output variation. The initial expense run already included the title optimization and failed, so its elapsed time is not a speed baseline. The successful run corrected a cents-to-dollars error, rejected invalid amounts, and preserved entries through reload and preview restart.

The local provider fixture observed two generation requests with automatic titles and one after setting the title explicitly. The packaged status test uses a seeded build record, times the chat IPC round trip including persistence, and rejects any generation request. It excludes rendering and speech.

Reproduce with `node release-tests/team.mjs` and `node release-tests/expense.mjs` one at a time. For the packaged status check, set MYJARVIS_TEST_EXE to the isolated preview and run `node --test release-tests/project-response.mjs`. Generated projects stay outside version control.

## Phase 22.3 - Local conversation measurements

The silent Windows synthesis test starts a fresh speech process for each turn. It allows 900 ms of simulated model time, then measures from availability of the brief to completion of speech synthesis for the word Paris. Version 2.2.2 took 328, 295 and 294 ms. The final 2.2.3 run took 73, 64 and 64 ms. Process preparation overlaps model work. This test does not measure time to sound from a physical speaker.

The full conversation test sends synthesized English questions about France and Japan through the temporary profile's fake microphone. It uses the installed local Whisper and Ollama models, requires correct answers, redirects Windows speech to a silent sink and times the end of each input clip to readiness for another question. The measurements include complete model responses and silent synthesis. Output length, CPU load and model residency vary. These are three observations per version, not latency guarantees.

| Preview | Opening question (ms) | Follow-up (ms) | Median opening / follow-up (ms) |
|---|---|---|---|
| 2.2.2 | 4427, 3387, 3415 | 4446, 7007, 5486 | 3415 / 5486 |
| 2.2.3 | 4949, 2893, 2373 | 2897, 5991, 2368 | 2893 / 2897 |

The early experiment applying a 448 ms threshold to every turn sometimes split a wake command. Those runs are excluded from the final-build comparison. The final implementation waits 640 ms for normal wake commands and short phrases, reducing the wait by 192 ms for longer follow-ups. Repeat with `node --test release-tests/voice-latency.mjs` using MYJARVIS_TEST_EXE for each version. Run `node --test release-tests/speech-start.mjs` in the corresponding checkout for the isolated synthesis measurement.

## Phase 22.4 - Expressive Windows voices

The release check renders the same sentence to a local WAV for each voice and style, with plain-text fallback disabled. The test sentence is “The build is ready, would you like to try it now?” Times below are audio duration in seconds, not generation latency.

| Installed voice | Direct task | Supportive Warm | Cinematic conversation | Warm success |
|---|---:|---:|---:|---:|
| Microsoft David Desktop | 3.19 | 4.18 | 3.73 | 3.76 |
| Microsoft Zira Desktop | 3.07 | 4.02 | 3.58 | 3.61 |

Both engines rendered longer supportive replies than direct ones. These checks verify actual speech output and relative timing. They cannot assess subjective naturalness or emotional accuracy. The speaker names are installation-specific. Run `node --test release-tests/expressive.mjs` with MYJARVIS_TEST_EXE set to the separate preview. The samples and temporary profile stay outside version control.

The silent single-word synthesis test took 195, 118 and 116 ms (median 118 ms versus 64 ms in Phase 22.3). In the full release suite, opening and follow-up turn times were 8000 and 7999 ms. Repeating the two-turn test separately produced 1337 and 1335 ms. Both runs gave the expected answers. End-to-end timing is variable and the cause of that variation was not isolated.

## Phase 22.5 - Kokoro v1.0 on the laptop CPU

The 2.2.5 test uses the same brief as Phase 22.4 with the British lexicon and Cinematic speed (0.98). Each voice ran in its own fresh Python worker on three CPU threads. The load column includes the file integrity checks. Once the worker signals readiness, the timing covers synthesis, in-memory WAV conversion and process exit. Preparation can overlap chat generation.

| Voice | Load | Render and exit | Clip duration |
|---|---:|---:|---:|
| George (26) | 2.495 s | 1.643 s | 3.60 s |
| Fable (25) | 1.963 s | 1.425 s | 3.40 s |

Both 24 kHz samples transcribed to the expected words in local Whisper. One sample per voice is insufficient to rank their quality or speed conclusively. The packaged preview test captured actual neural output without speaker playback, interrupted a second request, and simulated a worker failure to verify one Windows fallback. It did not test acoustic echo or time to the first audible word. Windows speech remains the default for responsiveness. See [setup and reproducibility](NeuralSpeech.md).

## Phase 22.6 - Kokoro reuse during an exchange

The packaged 2.2.6 preview sent the same short reply to George four times through Main chat with a fixed chat response and real local synthesis. The test captures elapsed time from the chat request through the worker's completion signal, polling at 50 ms intervals. The worker generated WAVs in memory with physical playback disabled.

| Turn | Elapsed |
|---|---:|
| First, including worker startup | 3,231 ms |
| Second | 1,133 ms |
| Third | 1,099 ms |
| Fourth | 1,099 ms |

One worker served all four requests. The median subsequent turn took 1,099 ms, about 66% less than the first. The test observed worker exit after 30,074 ms idle. This is one controlled run. It excludes microphone capture, Whisper, real chat generation and speaker playback. The first turn still pays model startup, which can overlap chat generation. Do not compare these numbers directly with end-to-end voice latency.

With the approved runtime and model present, set MYJARVIS_TEST_EXE to the isolated preview and run `node --test release-tests/kokoro.mjs`. The test also checks stop, mute and one fallback on failure.

## Phase 23 - Windows preview 2.3.1

From the last audible input sample to Fable's playback signal, in milliseconds. Each row is one request in the same order in each build.

| Request | 2.3.0 | 2.3.1 |
| --- | ---: | ---: |
| France 1 | 5090 | 4677 |
| Japan 1 | 2570 | 2814 |
| France 2 | 3312 | 3879 |
| Japan 2 | 3507 | 3262 |
| France 3 | 3280 | 2932 |
| Japan 3 | 3758 | 3093 |
| **Median** | **3409.5** | **3177.5** |

All twelve answers contained the expected capital. The median fell by 232 ms (6.8%). Four pairs improved. The first request improved by 413 ms, though recognition alone took 1,194 ms versus 574 ms. Median model request to playback signal fell from 1,734.5 to 1,480 ms. A separate scripted check took 9.12 seconds for its first audio signal and 1.27 seconds warm. Startup can still take several seconds.

Set MYJARVIS_TEST_EXE to each unpacked build and run `node --test release-tests/phase23.mjs` separately. Each uses a fresh profile, synthetic microphone, Hey Jarvis on every question, local Whisper, preloaded qwen3.5:4b with 4,096 context, temperature zero and seed 23, and silent Kokoro synthesis. The end of input is estimated with a 0.012 amplitude threshold. The timing includes silence detection, transcription and generation. It excludes physical speaker output. Repeated questions, caching and background load limit generalization. This run does not measure low-memory contexts, other models or coding throughput.

Run `node --test release-tests/draft-performance.mjs` to compare the former full history lookup with a direct draft query. With 2,000 synthetic messages in memory and 51 measurements per path, median lookup fell from 3.680 to 0.021 ms. This isolates one check, not overall conversation speed.

## Phase 23.1 - Hands-free startup and pauses

The most noticeable improvement was the first response. All twelve replies included the expected capital. Both builds used the same installed Whisper, Qwen 3.5 4B and Kokoro Fable assets on this laptop.

| End of synthetic question to playback signal | 2.3.1 (ms) | 2.3.2 (ms) |
| --- | ---: | ---: |
| France, cold at activation | 7781 | 2882 |
| Japan | 2734 | 2748 |
| France | 3259 | 2485 |
| Japan after 40 seconds idle | 6483 | 2705 |
| France | 2870 | 2552 |
| Japan | 3020 | 2659 |
| **Median** | **3139.5** | **2682** |

The first reply improved by 63%, the post-pause reply by 58% and the six-request median by 14.6%. Median across the other four warm turns fell from 2945 to 2605.5 ms. This does not meet a 1.5-second simple-answer target. The first reply can still take longer if speech starts immediately or the system is busy. A separate scripted Fable test submitted text immediately and measured 6304 ms to first playback and 796 ms warm.

Set MYJARVIS_TEST_EXE to each unpacked preview, wait for Ollama to have no resident models and set JARVIS_COLD_BENCH=1. Run `node --test release-tests/phase23.mjs`. Use disposable profiles. The benchmark sends the first wake-prefixed recording 550 ms after listening begins. The 2.3.2 app can prepare the model during the question. Both runs use the Phase 23 amplitude threshold, seed and temperature. The clock excludes app launch, time spent asking the question and physical speaker delay. The benchmark waits for a playback signal independently of the display. This comparison covers one session per build and two alternating questions. The earlier Phase 23 run started with a warm language model and no deliberate long pause.

### Should a short question switch models?

Run `node --test release-tests/voice-facts.mjs` separately. Both installed models returned the expected keyword for six of six short prompts. With the same compact instruction, temperature zero and 4096 context, the first request took 4466 ms on 4B and 3465 ms on 2B. Median Ollama response time over the following five prompts was 836 ms on 4B and 666 ms on 2B. These are model-only durations. No speech was involved. A cold model switch costs more than the observed 170 ms warm advantage. Only consider 2B for standalone spoken facts when already loaded. This small test does not establish general factual accuracy.

## Phase 23.2 - Recognition during silence

Compared 2.3.2 and 2.3.3 using the same six alternating France and Japan questions, each prefixed with Hey Jarvis. Each run started with 4B loaded and a fresh app profile. Times are milliseconds from the estimated last audible sample to each event. Whisper duration is measured separately.

| Median of six | 2.3.2 | 2.3.3 |
| --- | ---: | ---: |
| Whisper starts | 667 | 303.5 |
| Whisper process duration | 581 | 599.5 |
| Ollama request starts | 1287 | 945 |
| Fable signals playback | 2320.5 | 2001.5 |

Playback signals in order were 2272, 2425, 2245, 2345, 2296, 2757 ms before and 2499, 2026, 1897, 1977, 1951, 2285 ms after. Five replies improved. The first was 227 ms slower. The median fell by 319 ms (13.7%). Recognition began earlier and overlapped silence detection, while Whisper runtime increased slightly. The benchmark reports its start as the endpoint field for compatibility. That field no longer measures the final silence decision. Model request time is total minus generationAndSpeech.

Set MYJARVIS_TEST_EXE to each unpacked build, leave JARVIS_COLD_BENCH and JARVIS_PAUSE_BENCH unset and run `node --test release-tests/phase23.mjs`. Repeat on 2.3.3 with JARVIS_PAUSE_BENCH=1. The test inserts 320, 400 and 480 ms gaps near a word boundary 1.69 seconds into each local Windows recording. All six paused requests started generation after speech ended, made one model request and returned the expected capital. Five started Whisper twice. A separate frame test resumed after 576 ms and discarded an early stop command.

These runs use a synthetic microphone and silent local synthesis. They exclude physical speaker delay and cannot establish accuracy for different accents or room noise. The existing silence thresholds still apply to longer hesitations.

## Phase 23.3 - Returning after idle time

The two matched post-idle replies averaged 4900.5 ms on 2.3.3 and 1880.5 ms on 2.3.4, a 61.6% reduction in this accelerated test. The repeat run averaged 1806 ms. The initial warm request was slightly slower on the new build. The main benefit is avoiding a reload after inactivity.

| End of synthetic speech to Fable playback signal | 2.3.3 | 2.3.4 | 2.3.4 repeat |
| --- | ---: | ---: | ---: |
| Initial France question | 1641 ms | 1722 ms | 1705 ms |
| Japan after gap 1 | 4938 ms | 1903 ms | 1855 ms |
| France after gap 2 | 4863 ms | 1858 ms | 1757 ms |

Each session used a disposable Windows app profile, local Whisper, preloaded Ollama Qwen 3.5 4B, strict wake phrases and silent Fable. The benchmark overrides only the chat keep-alive to 25 seconds for this comparison and waits 35 seconds after each of the first two replies. This isolates model expiry within Fable's five-minute idle window. The app's renewal interval and duration are unchanged. Ollama reported 4B absent before both baseline questions and present before all four post-idle questions on 2.3.4. All nine answers contained the expected capital.

Set MYJARVIS_TEST_EXE to the appropriate unpacked executable and JARVIS_IDLE_BENCH to baseline for 2.3.3 or refresh for 2.3.4. Leave the pause and cold benchmark flags unset. Run `node --test release-tests/phase23.mjs` separately while no other tasks need 4B. The refresh test changes the preview's reported free RAM to 3 GiB and checks the real Ollama inventory. It can unload the shared local model. No physical memory stress is applied.

In the repeat run, the 4B runner reported 3,146,734,631 bytes (about 2.93 GiB) and had more than two minutes remaining. It was absent 18 seconds after simulated pressure began and present again 22 seconds after restoring real memory readings. Those are observation intervals. The model size is not a measurement of net free RAM.

The small sample does not predict latency for an overnight break, a sleeping PC or a cold speech engine. Measured time excludes physical speaker latency.
