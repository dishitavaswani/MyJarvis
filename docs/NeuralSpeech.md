# Local neural speech

## Choice

Start with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) for a free offline British English option on the i7-11850H laptop. Try George and Fable on the same sentence. Windows voices remain preferable when rapid replies matter most. This is a recommendation for this machine, not a comparative listening study.

## Verified components

The optional per-user root is `%LOCALAPPDATA%\MyJarvisTools\kokoro-1.0`. The app expects the following folders under this root. It never fetches them. Any new downloads require owner approval.

| Component | Source and contents | Archive SHA-256 |
|---|---|---|
| kokoro-multi-lang-v1_0 | [sherpa-onnx voice pack](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_0.tar.bz2), model.onnx, voices.bin, tokens.txt and lexicon-gb-en.txt | `554078e536e7f426be00f3bda601307dbc26b3baa3607af962abe61fe167c25c` |
| sherpa-onnx-v2.0.4-win-x64-shared-MD-Release | [Windows shared runtime](https://github.com/k2-fsa/sherpa-onnx/releases/tag/v2.0.4), lib folder containing onnxruntime.dll, onnxruntime_providers_shared.dll and sherpa-onnx-c-api.dll | `5a1ad01f99cc4ccb4dfd2078d55bd96a3b22b369e9c55d293202f5851919a84a` |

Only the local adapter ships with the preview. No runtime DLLs, model assets, synthetic recordings or user profile data are included in the repository. Redistribution of external components is outside this milestone. Do not silently replace the runtime. The worker layout and file fingerprints match the [2.0.4 C API](https://github.com/k2-fsa/sherpa-onnx/blob/v2.0.4/sherpa-onnx/c-api/c-api.h).

## Behavior

The local Python installation must support isolated mode, ctypes, hashlib.file_digest and Windows sound playback. The worker verifies each required file before use. [Speaker IDs](https://k2-fsa.github.io/sherpa/onnx/tts/pretrained_models/kokoro.html) are fixed at 26 for George and 25 for Fable. Only plain brief text goes to the neural engine. Style adjusts speed. Windows-specific pitch and break markup stays on the Windows path. Proper names and technical terms may be mispronounced by the English lexicon.

The app uses Windows speech if required assets are missing, less than 3 GiB of RAM is free at preparation, or synthesis fails. The same Kokoro process handles sequential turns for up to five idle minutes in hands-free mode or 30 seconds otherwise. Preparing a new neural turn or finishing playback restarts the idle timer. The 15-second preparation timeout still applies to Windows speech. A neural turn is bounded to 45 seconds after submission. Stop and mute interrupt it. Playback uses memory only. No always-running speech service is added.

## Phase 22.6 conversation lifecycle

Send one UTF-8 JSON line at a time. The worker verifies its assets and loads the model once at startup. It drops the brief and audio references before acknowledging completion. The worker signals playback immediately before submitting audio to Windows, then sends completion and the WAV byte count. No audio cache, listening service or new microphone access is involved. Follow-ups can reuse the idle worker, including during push-to-talk dictation. An interruption during active output still terminates the worker.

The app rechecks memory when preparing, dispatching and completing speech. It does not poll memory while idle. Stop, mute, changing chats or voices, locking Windows, suspend and shutdown release the worker. A failed active synthesis falls back once. A cancelled one does not. Windows speech remains the default.

## Recheck

With the approved assets present and MYJARVIS_TEST_EXE pointing to the separate preview, run `node --test release-tests/kokoro.mjs`. Tests save synthetic samples in an isolated test folder, run four silent chat turns, check worker reuse and idle expiry, interrupt preview playback and simulate a failed worker to check Windows recovery. No physical microphone or speaker is required.

## 2.2.9 Fable playback

Verify both bundled English lexicons before loading them. Use the British pronunciation of the homophone "past" for "passed" and expand common contractions in speech only. Names, digits and other dictionary gaps can still be skipped. No additional download is required for the full voice pack.

During typing, prepare Fable when the draft reaches three characters. Prepare Fable on hands-free activation and after a recognized request or wake phrase. Room noise never triggers preparation. In hands-free mode, check idle memory every ten seconds and release below 4 GiB free. Ending hands-free mode releases the idle worker. Spoken Fable turns hold back text until playback submission or a three-second timeout after the final answer. Typed chat streams immediately. This signal measures software timing, not speaker latency.

Fable can read up to three complete short sentences within roughly 240 characters. Longer detail remains on screen. Keep the existing single-sentence limit of 180 characters and code and URL filtering. Stop cancels pending speech.

Run release-tests/fable.mjs with MYJARVIS_TEST_EXE set to a separate Windows preview. The fixture supplies fixed replies with a fake microphone and a temporary profile. It checks playback order, text timing, dictionary warnings and cancellation. Set JARVIS_AUDIBLE_TEST=1 only for an approved speaker check. That mode plays two examples and omits the interruption trial.
