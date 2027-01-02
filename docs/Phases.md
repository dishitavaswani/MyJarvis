# Jarvis delivery plan

## Active work

See the [illustrated phase guide](PhaseGuide.md) for the full history through personal build 2.3.0 and [Memory](Memory.md) for evidence. This plan retains the original exit checks. First prototype review remains required.

## Ordered milestones

Each milestone depends on the preceding exit check. Record actual results and blockers before advancing. Link each verified milestone to its Git commit under the [handoff rules](Rules.md).

| Milestone | Requirements | Exit check |
|---|---|---|
| 1. Local feasibility | R1, R5 | Load the 4B and 7B models, compare 4B and 30B planning on one brief, record speed, memory and plan quality. Complete an OpenCode edit and test. Demonstrate blocked outside reads and writes through child processes and links. Pause for a decision if performance or isolation fails. |
| 2. Desktop assistant | R1 | Type and dictate a message, mute speech, restart and recover the conversation. Stop Ollama and verify the draft survives. |
| 3. Projects and memory | R2 | Search two projects from main chat, verify isolation from each project and its workers, edit a fact and test forgetting against old messages and paraphrases. |
| 4. Plans and approvals | R3, R4 | Review an editable handoff, prepare documents and prove coding is blocked before separate authorization. Exercise all three amendment choices. |
| 5. Managed development | R4, R5 | Inspect queued work and changes. Force two failed repairs, restart during a task, recover the verified copy and show a user edit survives a conflict. |
| 6. Tracker prototype | R6 | Complete the [tracker walkthrough](PRD.md) using isolated data. Verify server relaunch, first review, approval, safe application and a later automatic update. |
| 7. Windows release | R1–R6 | Test installation, voice controls, shutdown, crash recovery, database persistence and the full idea-to-prototype journey on the owner's PC. Document verified commands and known limits. |

## Jarvis 2.0 milestones

| Phase | Scope | Required evidence |
|---|---|---|
| 8.1 | R7 local routing | Discover models, compare live task probes, enforce RAM limits, test persistence, fallback and cancellation, run desktop regressions. |
| 8.2 | R8 development engine | Generate a new multi-file project and modify an existing one with OpenCode. Install dependencies and build in an isolated environment. Demonstrate blocked outside and system operations. |
| 8.3 | R8 debugging | Force dependency and code failures. Verify two-repair limits, recovery, browser checks and opt-in technical lessons. |
| 8.4 | R8 acceptance | From an empty folder, build an expense tracker without a preset, verify it in a browser and demonstrate review, persistence and edit preservation. |
| 9 | R9 coordination | Delegate a dependency tree, create a temporary specialist, enforce budgets and escalate a failed subtask. |
| 10 | R9 skills | Import and author skills. Test permission review, sandboxing, version changes and revocation. |
| 11 | R10 data | Verify offline sync, conflicts, quotas, selective forgetting and consent for saving memories. |
| 12 | R11 connections | Verify scoped GitHub and Google operations, LinkedIn capability limits, temporary access and disconnection. |
| 13 | R11 research (verified in preview) | Compare cited sources, handle inaccessible pages and generate a requested report. |
| 14 | R12 desktop (window layout verified in preview) | Exercise all modes, takeover approval, manual intervention and emergency stop. |
| 15 | R13 Windows presence (verified in preview) | Verify low-resource tray startup, shortcuts, floating controls and explicit quit. |
| 15.1 | R7 routing (verified in preview) | Check benchmark-based selection, RAM constraints, failed probes, direct arithmetic, chat isolation and live 2B/4B dispatch. |
| 16 | R12 scheduling (verified in preview) | Verify quiet hours, notification preferences, missed runs and duplicate prevention. |
| 17 | R13 voice (verified in preview) | Verify opt-in wake word, interruption, timeout and microphone disablement. |
| 18 | R13 personalization (verified in preview) | Test adaptive responses, voice consent, guest limits and removal. |
| 19 | R13 design (verified in preview) | Review desktop and floating workflows with keyboard and scaling checks. |
| 20 | R7–R13 release (verified in isolation) | Recheck installation, recovery, performance, migration and the complete user journey. |
| 21 | Guided Windows preview (verified locally) | Check fresh and existing profiles, consent, missing tools, local replies, offline retry, migrations and the restricted Drive handoff. |
| 21.1 | Offline installer fixes (verified in Sandbox) | Test missing Visual C++ and WinGet, text fallback, packaged notices, voice with local runtime, clean Windows install and uninstall. |
| 21.2 | Separate Electron runtime (offline verified) | Reject bundled FFmpeg and old installers. Test missing, altered and verified runtime archives in offline Windows Sandbox. |

## Phase 22 - Colibri alongside Ollama

Add session opt-in, separate synthetic task checks, resource-aware selection, direct chat and OpenCode support, and fallback. No downloads or changes to the installed copy. Verify with offline protocol fixtures, real OpenCode against a fixture, Ollama regression, packaged controls and isolated migration tests. Live Colibri speed and quality require a separately available server and model.

## Phase 22.1 - Live local benchmarks

Install the verified Windows CPU release, reuse local models, compare eligible engines, verify streaming and structured fallback, and rerun automated and packaged routing checks. No new models without separate approval. [Results](LocalBenchmarks.md).

## Phase 22.2 - Development workloads and response time

Build the three-file counter and expense tracker with local OpenCode and verify each in Chrome. Check the packaged tracker workflow and routing. Confirm one generation per file proposal in the provider fixture and measure status round trips without inference. Preserve approval, repair and isolation gates. Use installed models only.

## Phase 22.3 - Conversational responsiveness

Reduce voice response delays with local models. Verify speech segmentation, queued cancellation, interruption, follow-up, timeout, mute, lock and microphone disablement. Compare independent speech startup and full synthetic turns on Windows. Keep the installed profile unchanged.

## Phase 22.4 - Expressive local speech

Use existing local Windows voices and adapt sentence delivery to reply style and text cues. Verify real offline synthesis, measured pauses and pacing, safe text handling, mute, interruption, voice selection and persistence. Retain local models and microphone consent boundaries.

## Phase 22.5 - Optional neural speech

Use the approved Kokoro v1.0 pack and sherpa-onnx Windows CPU runtime only. Verify archive integrity, local synthesis, voice selection, preview, interruption, Windows fallback and regression checks. Exclude model redistribution and changes to the installed application.

## Phase 22.6 - Warm neural speech

Reuse Kokoro for short exchanges without extending microphone permissions. Measure cold and subsequent synthesis with identical briefs. Verify idle release, low-memory behavior, cancellation, mute, stale worker isolation and Windows fallback. No model downloads or installed-app upgrade.

## Deferred work

Mobile companion, cloud scheduler, multi-PC sync, optional cloud inference and self-improvement require later scope review.

## Phase 22.7 manual wake

Check manual relaunch, rejection of a follow-up without the phrase, preference removal and existing session behavior using disposable profiles. Verify the local startup shortcut is absent after applying the owner preference.

## 2.2.9 Fable playback

Verify the original missing word, complete short replies, voice and text timing, Stop and mute, and packaged speech recovery. Confirm playback with the owner before updating the installed app.

## 2.3.0 Main conversations

Verify legacy Main history, draft recovery, search navigation, context isolation and project permissions. Check desktop layout, packaged restart and backup before updating. Self-updates remain deferred.

## Phase 23 - Local performance and voice responsiveness

Compare the same six wake-prefixed requests in separate Windows builds with existing Whisper, Ollama and Kokoro assets. Verify the expected answers and a lower median time to the playback signal. Check draft protection, adaptive context boundaries, voice timing, interruption, mute, chat recovery and the packaged model and project workflows. Keep the installation unchanged pending owner approval.

## Phase 23.1 - First reply and pauses

Benchmark first use with no resident Ollama models, a 40-second gap and warm turns against 2.3.1. Check short facts on installed models, memory and preload guards, wake requirements, recent timings, interruption, mute, recovery and packaged workflows. Require correct benchmark answers and faster cold and post-pause playback signals. No downloads or replacement of the installed app.

## Phase 23.2 - Silence detection and recognition

Overlap local recognition with silence detection while preserving wake rules and the existing endpoint. Check cancellations, microphone resets, recognition failures and mid-sentence pauses. Compare matched warm-model questions on both packaged builds. Require a lower median wait to model request and playback signal, one correct answer per paused request and passing Windows regressions. Keep the installed application unchanged until separately approved.

## Phase 23.3 - Conversation model retention

Use finite Ollama keep-alives while hands-free listening is active. Yield memory under pressure and allow recovery without rapid unload and reload cycles. Compare matched post-idle requests with 2.3.3 and verify actual model residency and release using simulated low RAM. Check session cancellation, external expiry changes, routing, wake behavior and packaged regressions. No new models or changes to the installed app.

## Phase 23.4 - Recovery after Windows standby

Pause capture on sleep or lock. After unlock, prepare 4B and Fable once for a previously active hands-free session. Never restore hands-free access automatically. Verify event ordering, duplicate unlock, cancellation, explicit reactivation, microphone disablement and Windows regressions in disposable profiles. Defer physical sleep testing until authorized.

## Phase 24 - Optional NOCA Lite connector

Keep native Windows layout controls available. In Main chat add simulation and separately approved read-only NOCA checks for desktop windows, browser session count and terminal working directory. Use synthetic controller responses and the installed local model for optional explanations. Verify input validation, controller errors, approval denial, missing WSL, stop, cancellation of late results, local summary privacy and return to native controls. Live target setup and validation require a later decision. No downloads, autonomous remote changes or new permissions for existing tools.

## Phase 24.1 - Accurate NOCA explanations

Use local Ollama to select phrasing and render only validated observations. Distinguish the simulation, keep paths out of the prompt and avoid inferring terminal counts or readiness. Check zero, singular, plural, individual services, invalid responses, offline fallback and cancellation. Require a real local model selection in the packaged simulation. Leave live setup and installation separate.

## Phase 24.2 - Live NOCA Lite trial

Use a dedicated Ubuntu WSL user and a separate Ubuntu desktop with no shared Windows folders. Verify the gateway, image signature, SSH host identity, controllers and Lite routes. Require a one-time approval for the three read-only checks in a disposable packaged profile. Verify local explanation, return to Windows, shutdown and regression tests. Keep the installed app unchanged. Do not commit VM images, credentials, raw observations or local configuration.

## Phase 24.3 - Guest form and checklist automation

Use one native approval per task on the isolated local board. Verify the linked guest, active application, controls and each edit. Test denied approval, invalid requests, protected fields, existing drafts, changed sessions, cancellation, skipping completed items and partial completion. Verify a local save and selected checklist changes in the live guest before release. No general desktop access, remote shell, clipboard, external submissions or model-generated actions.

## Phase 24.4 - Natural-language board plans and minimized execution

Translate a short request to an editable board proposal with the local model. Require one visible approval before execution. Minimize the preview automatically during live tests, verify both actions for each task and compare the resulting guest records. Retain the existing task boundary, cancellation and stop controls. Check malformed proposals, inspect the dark panel layout and run Windows regressions before release.
