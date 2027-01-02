# Implementation handoff

Phase 1 feasibility checks completed on Windows 11. Phase 2 desktop assistant is next. Keep model jobs sequential. Use 4B for chat and 7B for coding. Keep 30B opt-in because of memory pressure. Owner to judge conversational latency in the desktop trial.

| Local model | Load seconds | Total seconds | Tokens/s | Ollama loaded GiB | Available GiB after reply |
|---|---:|---:|---:|---:|---:|
| Qwen 3.5 4B | 4.92 | 21.43 | 11.28 | 2.93 | 13.39 |
| Qwen 3 30B A3B | 25.81 | 37.39 | 16.63 | 17.74 | 0.59 |
| Qwen 2.5 Coder 7B | 7.38 | 24.51 | 8.27 | 4.72 | 13.74 |

One CPU run per model, same tracker prompt, 4096 context and 180 token cap. Available memory is a point sample. 4B covered rescheduling but confused reminder and application status in its filter. 30B separated completion and status but missed rescheduling and proposed a flawed in-memory reconnect test. Neither gave a reliable restart test. Require explicit acceptance checks.

OpenCode 2.6.4 returned a valid one-line fix via local 7B with tools denied. A trusted harness applied the allowlisted edit to a synthetic fixture. Baseline failed and both corrected cases passed. Direct agent tool calling remains unverified.

A disposable Windows AppContainer allowed workspace reads and writes and blocked all eight outside operations across direct and nested shells, parent traversal and junctions. This covers synthetic sibling files. Keep arbitrary execution disabled pending production worker integration and broader ACL tests.

The temporary Ollama server was stopped. Local access required elevated execution in the development environment. Next verify speech dependencies, build the text shell and measure voice latency. No desktop build yet.

## Phase 2 desktop checks

TypeScript and Electron bundle passed. Playwright verified a typed answer from local Qwen 3.5 4B, successful Windows speech process exit, mute suppressing the next speech process, editable F8 transcript from synthetic Windows speech through Whisper in 859 ms, and a Paris reply. Four messages and mute survived relaunch. Stopped a separate Ollama server on 11548 and routed the test client there. The failed question stayed in the draft through restart with no duplicate messages.

The real microphone opened and released independently. Live pronunciation accuracy and perceived speaker quality await owner feedback. Start with npm start and hold F8 in the focused window. See [setup](Architecture.md). Next milestone is project history and scoped memory. Keep all coding workers disabled in the desktop app until later approval and containment gates.

## Phase 3 projects and memory

The SQLite upgrade preserves the Phase 2 conversation in Main chat and transfers the existing draft. Main chat searches all active histories. Projects use their own drafts and retrieved messages. The stored worker interface binds a project at creation and rejects Main chat. Execution remains disabled.

npm test passed type checking, bundling and four tests. The database test covered migration, worker scope, invalid citation rollback, edits and exclusion of older paraphrases after reopening. The project Electron test used synthetic replies and inspected the actual outgoing prompts for cross-project leakage, verified search, source jumps, dated project activity, personal memory changes and independent drafts across restarts. The separate live desktop and microphone tests passed with local Ollama, voice, mute and offline recovery.

Editing or forgetting a fact retires the entire earlier chat history across projects from search, citations, recent model context and activity excerpts. Messages remain readable. Personal facts are independently managed. See [architecture](Architecture.md). Next is Phase 4 plan review and separate coding authorization.

## Phase 4 planning and approvals

The Plan dialog drafts nine editable fields locally. Main chat approval creates a project and copies only reviewed fields. Project chats can prepare their own plan. Versioned folders keep six generated Markdown documents separate from existing files. Start development authorizes one approved revision. The desktop still has no code execution path.

All six npm tests passed. The two planning tests verified the handoff, project isolation, six documents, persistence after reopening SQLite, changed-file rejection, stale and cross-project authorization rejection and all three amendment choices. The Electron planning test supplied fixture responses and a temporary directory in place of the native picker. A separate live Qwen 3.5 4B smoke test produced all nine fields for the tracker brief. The native picker was not manually exercised.

Phase 5 should call Plans.requireDevelopment for the exact revision before dispatch and recheck before applying work. Implement restricted workers, activity, tests, repair limits and conflict recovery. Keep automatic execution disabled until containment is verified.

## Phase 5 managed development

Start development now queues one authorized revision. The lead assigns small local web tasks to OpenCode. Activity shows static check evidence, repairs and owner conflicts. Main chat Last activity shows timestamped run summaries. The staged copy and checkpoints live in SQLite. The owner directory receives no generated code at this stage.

All ten npm tests passed. Controlled tests covered two failed repairs with a coordinator restart during verification, preservation of the last checked copy, pause and resume, conflict evidence, hard links, invalid paths, stale approvals, parsing without execution, and child and junction isolation. The Electron test checked a blocked assignment in Activity. A real disposable Hello World run passed with local Qwen 4B, OpenCode and 7B. The first smoke run stalled on stdin. Explicitly closing the input stream resolved it.

Next is Phase 6. Add end-to-end tracker checks, browser walkthrough, isolated launch, first review and safe application. Revalidate the full revision and baseline when materializing files. Static checks alone do not authorize preview or application. Code generation is currently limited to the web files listed in Architecture. No general shell access.

## Phase 6 tracker review

The desktop Plan dialog offers the Job application tracker preset. The reviewed app uses the bundled tracker files, OpenCode proposes an accent color and the coordinator stages and checks each file. Both the server and client are fixed audited inputs to preview. Other project architectures still receive Phase 5 static checks. Custom features require a separate implementation and browser contract.

All eleven npm tests passed. An additional Electron smoke run exercised the preset, real local OpenCode and Windows verifier, isolated Chrome walkthrough and Open prototype using a temporary profile. The folder picker and external browser launch were intercepted. Chrome separately exercised the preview itself, including persisted personal fixtures, server restart, first approval, an automatic subsequent version and a blocked owner conflict.

Owner review remains pending. No approval was recorded for the owner's personal project. Phase 7 covers Windows packaging, recovery and final end-to-end installation checks. Include the trusted tracker resources and browser dependency when packaging.

## Phase 7 Windows release

Built the unsigned x64 NSIS installer with npm run release. Installed for the current Windows user, verified the Start menu shortcut and matched 149 packaged application files to their installed copies. The installer is local in release/MyJarvis-Setup.exe. Source and release configuration are tracked in Git.

npm test passed all eleven regression tests. npm run test:installed passed two additional tests on the installed executable from an unrelated working directory. The tests exercised local chat, mute, synthetic F8 dictation, abrupt main process exit, recovered draft and chat, a separate renderer crash, the tracker plan and approval flow, OpenCode, Windows checks, Chrome walkthrough, preview shutdown, relaunch and SQLite persistence.

The tests used isolated profiles and synthetic jobs. They substituted a temporary folder for the picker and passed the captured external preview URL to Chrome. The owner's personal project review remains pending. The desktop release is ready for use on this PC. See [Windows setup and limits](Architecture.md#phase-7-windows-release).

## Phase 8.1 verified

The owner approved Jarvis 2.0 and authorized Phase 8. All six planning documents reflect the new roadmap. The active development tree includes model discovery, local task routing, sequential requests, memory checks, fallback, performance history and synthetic benchmarks. The installed Phase 7 app remains separate. Created desktop and current-user Startup shortcuts to that installation. Both targets were verified. A minimized launch was requested via the shortcut, without a sign-out test.

Short CPU probes selected Qwen 3.5 4B for chat and planning and Qwen 2.5 Coder 7B for code. The 4B passed all three probes. The 7B passed chat and code but failed strict planning output. The 30B was skipped under the RAM limit. These probes measure basic correctness and latency only. Benchmark scores from disposable testing are separate from the owner's profile. Use Models to run them in that profile.

npm test passed 14 tests. Both packaged tests passed with MYJARVIS_TEST_EXE pointing to release/phase8/win-unpacked/MyJarvis.exe. Verified recovery, voice, OpenCode and Chrome. The next milestone is 8.2, isolated development beyond the fixed target set. The expense tracker gate remains open.

## Phase 8.2 verified

Live local planning and OpenCode generated index.html and theme.css for Aurora from scratch. AppContainer produced two assets totaling 278 bytes. A second run staged a document title change in src/banner.js and built a 25-byte asset. The original still contained Before. The first trials exposed mixed code fences and a nested directory comparison error. Both cases passed after correction.

All 16 npm tests passed including outside access, junctions, blocked system scripts, unsafe paths, offline install and missing references. The Windows voice assertion waits for the process to finish. Both packaged tests passed against release/phase82/win-unpacked/MyJarvis.exe (0.3.1). Its packaged worker separately installed lodash 4.18.1 and built two assets offline. The stable installation remains unchanged.

Custom static projects stop at Checked. Only the offline lodash version above is supported. No general package manager, runtime verification or automatic application for custom projects yet. Next is Phase 8.3, bounded build repairs, browser checks and owner-approved lessons.

## Phase 8.3 verified

All 19 npm tests and both packaged desktop tests passed. Tested release/phase83/win-unpacked/MyJarvis.exe (0.3.2) separately from the stable installation. Recovery, voice, the tracker walkthrough and SQLite persistence passed. No stable installation changes.

Forced an unavailable dependency and a JavaScript startup exception with controlled proposals using the real Windows build worker and Chrome. Verified targeted repairs, two unsuccessful repairs restoring the baseline, attempt history across restart, refusal to edit an unassigned script, consent before persistence, reuse in a new revision and deletion. A separate live test supplied a throwing app.js as the first proposal. Local OpenCode repaired it in one attempt, Chrome rendered the Ready heading and the workspace remained untouched. No lesson was saved in that run.

Checks cover startup only. No HTML means no browser run. The approved lesson is a project-local rule-based hint. Custom runs still stop at Checked. Phase 8.4 will exercise an expense tracker from scratch with browser interactions, owner review, persistence and edit preservation.

## Phase 8.4 verified

21 automated tests and both packaged regressions passed. Tested release/phase84/win-unpacked/MyJarvis.exe (0.3.3) separately. The installed desktop and startup configuration remain unchanged. The packaged tests cover the existing tracker, voice and recovery. Custom expense acceptance used the bundled development coordinator, real local OpenCode and Chrome.

An inferred assignment was declined. Added optional explicit file assignments to reviewed scope. An early generated page called reduce on a NodeList, exhausted two repairs and restored the original snapshot. Improved diagnostics and clarified the live requirements. An intermediate build passed the original checks but inspection found missing blank input handling. Expanded the live test and repeated from scratch.

The final release-tests/expense.mjs run started with an empty site folder. The fixture specified index.html and behavior, without any supplied implementation. AppContainer built one 2,090-byte asset. Chrome passed 14 interactions including blank amount handling, two expenses totaling 15.75 and reload. The separate review profile started clean, rejected negative and blank amounts and retained a 9.75 total across reload and restart. The test simulated first approval only in the disposable workspace and confirmed versioned output. A regression caught a false conflict after resolving an edit. After fixing the baseline, automated tests verified review gating, later automatic versioning and preservation of real edits before approval and in an applied copy.

Only milestone sources and docs belong in Git. The generated sample, preview profiles and data stay local. Acceptance used an explicit single-file scope. Free-form planning and generated output remain model-dependent. Browser steps currently target element IDs on one entry page. Phase 9 is coordination and escalation.

## Phase 9 verified

Custom web assignments now pass through dependency ordering, manager policies, role-specific OpenCode dispatch and checked handoffs. Activity records the manager, temporary expertise, received attempts and budgets. Exhausted tasks flag the file for owner review. Limits are eight planning attempts and eight assignments, three dispatches per file, and 500,000 generated UTF-8 bytes per revision. The implementation uses sequential local calls and predefined routing rules. Temporary roles combine persistence, currency and accessibility guidance as needed. The job tracker retains its dedicated path.

All 26 automated tests and both separate Windows preview tests passed (release/phase9/win-unpacked/MyJarvis.exe, version 0.4.0). Verified cycle rejection, branching and joining, checked selector hints, blocked downstream tasks, failure escalation, and persistent dispatch, output and planning limits. Packaged checks covered voice, the tracker and recovery. The installed desktop was left alone.

The live development test in release-tests/team.mjs used explicit file dependencies and no supplied application source. The final OpenCode run built three assets totaling 910 bytes. Markup ran first, followed by a temporary persistence specialist for browser logic and the styling specialist. Each took one dispatch. Chrome passed four interaction steps including reload. The test stopped at Checked without applying the generated project. The next milestone is Phase 10, skill import, creation and permission review.

## Phase 10 verified

Implemented per-chat text skills, local drafting and refinement, single-file GitHub imports, review, synthetic testing, activation, version switching and revocation. Skills use the local Ollama chat endpoint without tools. Optional context is limited to excerpts of the last four unarchived messages within the chat. No executable plugins, private repositories or external account permissions are included.

All 29 npm tests passed. Both existing packaged regressions and the new packaged skills walkthrough passed against release/phase10/win-unpacked/MyJarvis.exe (0.5.0). The separate Windows preview left the stable install unchanged. An initial UI test timed out locating the instructions editor. Added an explicit accessible label and verified the development and packaged flows. Live Ollama drafted, tested and invoked a disposable skill. The walkthrough verified an inactive update requesting more context and a revoked command. Unit checks covered invalid sources, malformed or oversized responses, stale versions, isolated history, failed tests, restart, rollback and cancellation of a late reply.

GitHub transport used synthetic responses. No live third-party skill was downloaded or activated in the owner's profile. Live GitHub connectivity remains unverified. Phase 11 is hybrid data storage and consent.

## Phase 11 verified with simulated providers

Added a SQLite queue, explicit memory and file sharing, manual sync, per-account destination binding and conflict review. The Supabase adapter uses revision checks and removal tombstones. Google Drive receives only selected snapshots. Local safety caps are 256 KiB of fact text and 20 MiB of snapshots with 2 MiB per file. Retain the previous broad recall exclusion after an edit or forget. Other saved facts and cloud records remain independent.

The final run passed 35 automated and four packaged tests on release/phase11/win-unpacked/MyJarvis.exe (0.6.0). Verified consent, offline restart, selective removal, lost acknowledgements, concurrent updates, quota errors, retry IDs, unconfirmed removals and Main chat access. The first full run had an intermittent mute restoration failure. An isolated rerun passed. Aligned the displayed mute value with the saved value and checked persisted state before restart. The original cause remains uncertain.

Cloud tests used fake accounts and responses. No personal information was uploaded. The SQL setup in docs/supabase.sql has not been executed on PostgreSQL. Live transfers, provider policies and account-specific quotas remain unverified. The installed release was unchanged. Phase 12 covers scoped connections and integrated sign-in.

## Phase 12 verified with simulated providers

Added Connections in Main chat for GitHub device sign-in, Google desktop OAuth and LinkedIn native PKCE. Each account requires explicit operation and duration choices. Temporary grants last up to 15 minutes in memory. Saved grants use Windows Credential Manager for the access token and SQLite for metadata. Provider expiry still applies. Revoke an operation individually or disconnect locally. Drive snapshot sync needs a separate Storage confirmation. No automatic refresh or provider-side revocation.

41 automated tests and five packaged tests passed. Verified the separate release/phase12/win-unpacked/MyJarvis.exe preview (0.7.0) without changing the installed app. Used synthetic accounts, real loopback callbacks, mocked provider responses and an isolated Windows generic test credential saved and removed by the desktop walkthrough. Verified dependency-free credential storage, partial consent rejection, account isolation, expiry, in-flight revocation and restricted LinkedIn capabilities. No personal account was linked or accessed during testing.

Live OAuth registration and provider access are unverified. GitHub requests public access and read:user. Google offers the unread inbox count, primary calendar events, app-accessible Drive files and optional snapshot delegation. LinkedIn needs native approval and only displays the signed-in profile. Phase 13 covers source-based research.

## Phase 13 verified

The owner wants a more natural conversation. Implemented streamed local chat, early first-sentence speech, type-ahead, Stop and F8 interruption. Dictation still requires review and Enter. A warm local 4B probe delivered the first streamed text in 129 ms and completed in 6.38 s versus 6.33 s without streaming. This measures model output, not audible latency.

Added consent-gated public web research and locally generated reports. A synthetic photosynthesis search returned three readable pages and two failures. All 45 automated checks and six packaged checks passed on the separate 0.8.0 Windows preview in release/phase13. The live packaged comparison cited both Python.org pages, disclosed a missing.invalid failure and took 59 s under concurrent test load. Other packaged checks covered recovery, voice, tracker generation, browser verification, skills, storage and simulated account access. No production accounts used or installed release replaced.

Coverage is limited to public HTTPS text readable without scripts, with short excerpts and copyable source addresses. Citation numbering is checked, factual entailment is unverified. No background listening or automatic voice submission. Next is Phase 14 desktop control after owner direction.

## Phase 14 Windows layout control

Main chat now has an opt-in window scan and session-only Observe, Assist and Autonomous permissions. Scope is arranging up to two restored resizable windows on the primary display. No arbitrary clicks, keyboard injection or unattended control. Manual takeover and emergency stop discard remaining moves. A completed OS move remains. Testing used uniquely titled disposable Electron windows, real position changes, native approval responses supplied by the test, actual shortcut registration and invocation of its callback. The physical shortcut chord was not pressed.

Two initial live research checks produced the safe excerpt fallback instead of a cited comparison. Switched to structured Ollama generation with one required field per source and deterministic citation numbering. The live assertion remains unchanged. Source attribution still needs human review.

Final verification passed 46 automated and seven packaged checks on release/phase14/win-unpacked/MyJarvis.exe (0.9.0). The unchanged live Python.org check passed in 18.6 seconds. The working installation and Ollama inventory remain unchanged. Next is Phase 15 Windows presence after owner direction.

## Phase 15 Windows presence

Added quiet --tray startup, Ctrl + Alt + J, compact always-on-top chat, restoration to full view, hide on close and explicit tray quit. Hidden windows suspend status and panel polling. Active work may continue. Existing installed build and startup shortcut were left in place. Startup switching is optional, prompts for the preview path and saves the existing known link until disabled.

The packaged browser driver waited for the first navigation on a quiet launch. Verified the hidden Windows process separately and launched the same profile again. The same process opened the full chat. Verified actual shortcut registration, callback behavior in an isolated test, floating view, preserved mute and draft, zero model polls across 16 seconds hidden, and process exit. Verified startup link creation, byte-for-byte restoration and refusal of foreign arguments in a temporary folder. No real sign-out, physical shortcut press or power measurement.

Added Models → Compare 2B and 4B. Tested warm-up, median reporting, correctness and exclusion of unrelated models with synthetic responses. The local inventory contains qwen3.5:4b, qwen2.5-coder:7b and qwen3:30b-a3b. The owner will install qwen3.5:2b if desired. No download or real 2B benchmark was performed.

All 48 automated checks and eight packaged checks passed on the separate release/phase15/win-unpacked/MyJarvis.exe preview (0.10.0). Next is Phase 16 local scheduling after owner direction.

## Phase 15.1 routing verified

Owner approved the 2B download and benchmark, then authorized routing. Local warm quick-answer medians were 271 ms for 2B and 385 ms for 4B. Across 15 synthetic scenarios the median total times were 2508 ms and 3392 ms respectively. Both made errors on dependencies and arithmetic. Prefer 2B for a short allowlist of standalone social prompts without history. Prefer 4B for general chat, skills, brainstorming and research. Prefer Coder 7B for programming and 30B for deep planning when eligible. 7B and 30B were not compared for quality. Task selection uses local English patterns. Unsupported math and ambiguous scheduling can still reach a model. Permission gates and existing plan and build checks remain independent.

Verified 52 automated and nine packaged checks on release/phase151/win-unpacked/MyJarvis.exe (0.10.1). Real Ollama routing confirmed 4B on a review message, 15:25 from a 14:40 time and 45-minute shift without inference, and 2B with no history on a greeting. Tested 30B selection and low-memory fallback with a simulated inventory. The OpenCode tracker, browser walkthrough, live cited report, Windows tray, recovery, desktop controls, skills, storage and synthetic account checks passed. Working installation and Startup shortcut unchanged. Next is Phase 16 after owner direction.

## Phase 16 local routines

Main chat supports explicit approval of reminders and read-only project run counts, with once, daily and weekday timing. Store each routine, its latest result and any pending decision in a separate local SQLite database. Missed occurrences coalesce. Ask waits for Run now or Skip. Quiet hours and two alert switches control silent, generic Windows notifications. The scheduler continues in the tray and never wakes a sleeping PC.

Tests covered restart, concurrent checks, clock rollback, day boundaries, pause and resume, quiet hours, notification failure and invalid requests. The separate packaged preview retained a synthetic routine across relaunch, fired the actual timer while hidden and suppressed a duplicate after a simulated wake. The walkthrough also resolved a missed run, edited, paused, resumed and deleted a routine. Tests used a process-local clock and intercepted Windows notifications. Actual OS banner delivery and physical sleep were not tested. No personal routines, installation or startup changes were made.

All 58 automated and ten packaged checks passed on release/phase16/win-unpacked/MyJarvis.exe (0.11.0). Next is Phase 17 opt-in voice after owner direction.

## Phase 17 local hands-free voice

Wake detection uses the bundled local Whisper CLI after an energy gate. Pass WAV bytes through stdin for both F8 and hands-free input. Opt in from Main chat for one session only. An empty draft allows tray wake and 12-second follow-ups. Lock, suspend, chat change or restart ends wake mode. Disable microphone persists in SQLite and is separate from muting output. Recognized hands-free chat requests can be saved and use nearby personal context. No speaker authentication or external action approval by voice.

The first walkthrough exposed a cancelled spoken request saved as a draft. Spoken turns now skip the draft write. Verified wake, rejection of nonmatching speech, a second question without the wake phrase, real timeout, interruption of pending inference, empty draft after cancellation, microphone track release, restart behavior and simulated lock in a disposable profile. The packaged test used synthetic Windows speech, real audio segmentation and Whisper, and stubbed chat replies. Live model routing and F8 speech output have separate checks. No downloads or permanent installation, startup or personal microphone setting changes.

Room noise, accents, physical sleep, speaker echo and real-world false activations have not been measured. Speech during local decoding may be missed. This implementation consumes CPU on nearby speech even before recognizing a wake phrase.

All 61 automated checks and 11 packaged checks passed on release/phase17/win-unpacked/MyJarvis.exe (0.12.0). Next is Phase 18 personalization after owner direction.

## Phase 18 adaptive replies and supervised visits

Added Main chat → Personalize. Cinematic is the default, with Direct and Warm options. English message cues guide responses to stress, achievements and decisions. These are prompt instructions and cannot guarantee tone. Consent-based friend enrollment uses two samples of the phrase “Hey Jarvis, nice to meet you”. The encrypted Windows profile stores a name, a short spectral template and a greeting-only or local Q&A preference. No speaker model was downloaded. Guest matching occurs only during an explicit supervised visit in push-to-talk mode. Anyone at the keyboard can exit. Keep ordinary hands-free Main chat off near guests since it still has owner context.

Verified in a disposable Windows profile using synthetic David and Zira voices at different speeds, actual local Whisper, Electron safeStorage and simulated model replies. Checked matched and unmatched greetings, consent, style persistence, guest IPC restrictions, expiry via timer callback, absence of owner context and guest history writes, cancellation of an in-flight answer and removal across restart. Acoustic thresholds are experimental. Real speakers, room noise, similar voices and replay resistance have not been evaluated. No real friend profiles were enrolled or personal settings changed.

All 64 automated checks and 12 packaged checks passed on release/phase18/win-unpacked/MyJarvis.exe (0.13.0). The installed app and Startup shortcut remain unchanged. Next is Phase 19 desktop and floating design review after owner direction.

## Phase 19 desktop design

Approved matte black and warm silver in both windows. Preserved navigation, conversation and permissions. The ring appears in empty chat. Voice input uses local peaks from existing capture. Output animation follows speech start and stop, without measuring playback amplitude.

Preview release/phase19/win-unpacked/MyJarvis.exe (0.14.0) passed 64 automated and 13 packaged checks. The new release-tests/theme.mjs uses simulated input, F8, Tab, Enter, reduced motion, waveform bounds and 100/125/150 percent Electron zoom at current Windows scaling. Inspected native screenshots and corrected clipped waveform peaks. A brief synthetic capture can trigger the expected transcription retry prompt. Separate Whisper round trip passed. No system DPI change, installation or startup changes. Next is Phase 20 release verification after owner direction.

## Phase 20 Windows release verification

Version 2.0.0. The unsigned x64 installer is release/phase20/MyJarvis-Setup.exe (SHA-256 5EF402AA54D6100919181B556357C2DB8E29A479499CAB62E44560E337CAF49F). Generated installers are local only. Built the production package and installed the same payload under a separate NSIS registration without shortcuts. All 231 files matched by SHA-256. Removed the test installation and confirmed the existing executable remained. Production installer registration, personal upgrade and Startup shortcut changes were intentionally excluded.

All 64 automated checks and 15 installed checks passed, including two migration tests. Synthetic copies of 0.2.0 and 0.14.0 profiles retained a real local chat response, draft and mute through two 2.0.0 launches each. Both original profiles reopened in their older apps. Main SQLite file totals changed from 86016 to 184320 bytes for 0.2.0 and stayed at 184320 for 0.14.0. Four instrumented launches took 580 to 733 ms to editable chat. Summed Electron process working sets were 377 to 390 MiB (shared pages may count twice, excludes Ollama). One synthetic Whisper transcription took 846 ms. These local samples are not performance guarantees.

Verified forced exit, renderer recovery, approved job tracker generation, Chrome interactions and SQLite persistence, skills, storage and account consent with synthetic data, guest limits, hands-free voice, scheduling, routing, tray, desktop controls, public research, keyboard, reduced motion and scaling. The separate live team check dispatched three specialists once each and passed four Chrome interactions.

The custom expense tracker passed 14 Chrome interactions, review gating, invalid input, clean preview, persistence across restart and versioned application. Total 81 checks including the two live custom projects. Next action is an owner-approved personal upgrade with a closed-profile backup. No self-update was performed.

## Post-release handoff

The owner approved the personal upgrade. Verified the closed profile backup, installed 2.0.0, checked 231 application files, confirmed prior records across 15 tables and verified one Windows Startup shortcut launches the installed app with --tray.

The owner chose guided setup for approved friends with private source. README distinguishes that target from the existing personal package. Before implementation agree on distribution and code exposure, then approve the new milestone and its clean-machine checks. No tester access or artifact publication yet.

## Phase 21 private preview

Built unsigned MyJarvis 2.1.0. The local release/phase21/invite-2.1.0 folder contains the installer, checksum, tester guide and notices. Installer SHA-256 8FD80B32C92DFD6EBE18137997B4A309E5B0A23BC39C9FF9C27B114CF6D205C2. The owner chose Restricted Google Drive sharing for approved individual accounts. No publication or invites and no changes to the owner's installation.

Passed 64 automated tests, 13 packaged regressions, three profile migrations (0.2.0, 0.14.0 and 2.0.0), three packaged wizard checks and one simulated package-manager test. Verified local Ollama reply, cancellation, preferences, offline entry, reopen and simulated install retry. Screened 158 payload files and checked the four-file handoff. The tray regression used the alternate isolated shortcut.

The setup executable has not been run on a clean Windows PC. Actual dependency downloads and account sharing were excluded. Before distribution, verify the installer and prerequisite downloads on a clean machine, review redistribution rights and inspectable client code, then get approval for recipients and release files. See README and docs/Friends.md.

## Phase 21 distribution review in progress

Owner approved enabling Windows Sandbox without restarting. DISM returned 3010, feature enabled but launcher unavailable until reboot. Prepared and syntax-checked release/phase21/Offline-test.wsb. No clean guest run yet. See docs/Redistribution.md for evidence and remaining gates. Regenerated local sidecar notices without replacing the installer. Keep distribution paused pending clean Windows tests and license follow-up.

After restart, completed the offline Sandbox run recorded in docs/Redistribution.md. Silent installation, offline wizard defaults, refresh, draft recovery and uninstall passed. Guest lacked WinGet and Whisper failed with missing MSVCP140.dll. The owner declined online tests. Guest discarded, host version 2.0.0 and tray startup confirmed. No upload. Next address runtime detection and missing-tool guidance and close redistribution gaps before release.

## Phase 21.1 offline verification

Version 2.1.1 passed 64 automated tests, 19 packaged tests (including four migrations and three setup scenarios) and the simulated prerequisite handler test. Verified packaged Whisper transcription on the host using synthetic audio. The tracker test resumed after resummoning its disposable window during the Sandbox run. External research and real prerequisite downloads were excluded to honor the offline instruction.

The disconnected guest passed installation, runtime and missing-WinGet guidance, opt-in defaults, refusal of unavailable microphone input, draft recovery and uninstall. See docs/Redistribution.md for the artifact hash, installed notices and remaining distribution questions. Removed the test guest. No change to installed 2.0.0, no Drive publication or invites. Keep external distribution on hold until corresponding source and license review and separately approved online validation are complete.

## Phase 21.2 runtime separation

MyJarvis 2.1.2 stages only resources/app for the friends installer. The installer never downloads Electron. Recipients supply the pinned upstream archive locally. Never upload the test ZIP, complete tree, older installers or installed app. Only release/phase212/invite-2.1.2 is a candidate for a separately approved transfer. See docs/Redistribution.md for hashes and limits.

Verified the actual installer archive against all 156 app files. The previous combined package failed the audit as intended. The final disconnected Sandbox confirmed missing and corrupt ZIP refusals, valid assembly, FFmpeg hash, wizard and offline chat, refusal of a corrupt upgrade before changing the existing installation, and removal. The guest was discarded. Host version 2.0.0 was unchanged. No public web regression, prerequisite downloads or Drive transfers.

The original Windows tray assertion exposed a failed topmost transition. Added a fallback only when compact mode lacks that flag. The unchanged assertion and packaged tray behavior passed on retest. Final results were 64 automated tests, 20 packaged checks including five migrations, one simulated prerequisite test and one archive regression. This resolves FFmpeg inclusion for the specified handoff only. Further distribution review and owner approval remain separate.

## Phase 22 - Optional Colibri integration

Approved hybrid routing without model downloads. Main chat can check a local server, review a model, run synthetic probes and opt in for the current session. Ollama remains the default and fallback. See Architecture for eligibility. This is a separate 2.2.0 Windows preview under release/phase22, built with an extraMetadata version override. Existing installer, installed app and distribution process unchanged.

Passed 68 automated checks, 22 packaged checks including six isolated migrations, one prerequisite simulation and real OpenCode against a synthetic loopback server. The packaged test initially read the disabled state before rendering completed. Waiting for visible confirmation passed. Existing Ollama routing and tracker workflow passed. No model downloads, public web regression, installer redistribution or live Colibri benchmark. Next, when an approved local Colibri server is available, measure quality, latency and memory for real planning and code tasks before making performance claims.

## Phase 22.1 - Live local benchmarks

Installed Colibri 2.4.0 Windows x86_64 under the user-local MyJarvisTools directory. Verified archive SHA-256 7ca472458bb8770c10f3cc6aebda528a9af97e92fc5dcce2c547a831612a5bd0. Linked existing Ollama 2B and 4B weights. No model downloads, startup changes or app updates. Test servers stopped. [Results and limitations](LocalBenchmarks.md).

Recorded 45 timed responses across five engine/model pairs. Ollama 4B had the fastest correct planning median. Colibri rejects qwen2 imports and its qwen36 backend rejects schema constraints. Verified live 2B streaming and schema recovery via Ollama 4B. Skipped 30B on memory grounds. Passed benchmark syntax, 68 automated tests, the OpenCode fixture and two packaged checks. Keep current defaults pending broader coding workloads.

## Phase 22.2 - Real project checks and speed

Fixed OpenCode session titles removed a second generation per proposal in the fixture. Shortened standalone greeting instructions, added direct scoped status answers, clearer HTML instructions and bounded repair hints. No new models or installed-app changes. Separate preview built in release/phase222 as 2.2.2.

Final verification passed 68 automated tests and six release checks covering real OpenCode against a fixture, Colibri controls, the job tracker and SQLite persistence, crash recovery, scoped project status and live Ollama routing. Six status round trips took 9, 9, 7, 8, 7 and 7 ms with zero generation requests. The counter and expense project harnesses both passed. The first expense run exhausted repairs. A new run after worker improvements fixed a currency error on its first repair. See [workload evidence](LocalBenchmarks.md). Timings are individual runs, not guarantees. Future work should compare repeated cold and warm runs and clarify currency display units for specialists.

## Phase 22.3 - Voice conversation

Prepared Windows speech while waiting for the local model, removed the blanket post-reply cooldown, preserved in-time follow-ups during decoding and added explicit wait or hold-on interruptions. Queued cancellation no longer waits for other model jobs. The first uniform short silence threshold split some synthetic wake commands. Restored 640 ms for wake and short commands, with 448 ms for longer follow-ups.

70 automated checks and nine release checks passed. The final packaged voice and two-turn tests each passed three consecutive runs. [Timing data](LocalBenchmarks.md) uses synthetic input, local inference and silent synthesis. No physical microphone or speaker latency measurement. No model downloads, personal profile changes or installed upgrade. Separate Windows preview built with version override 2.2.3 under release/phase223. Real-room echo and different voices remain unverified.

## Phase 22.4 - Expressive local speech

Added local English Windows voice choice, a preview that respects mute, phrasing changes and text-driven pacing and pitch. The system voice remains the default. No model downloads, installation replacement or change to the owner's preferences. Separate Windows preview built with version override 2.2.4 under release/phase224.

72 automated checks and 12 release checks passed. David and Zira each produced four WAV samples with markup fallback disabled. Verified persistence, invalid selections, mute, guest boundaries, interruption, hands-free conversations and the tracker workflow. [Results](LocalBenchmarks.md) include substantial timing variance. Physical audio and subjective voice preference remain unverified.

## Phase 22.5 - Kokoro v1.0

Owner approved two local downloads with a 500 MB cap. Verified the Kokoro pack (349,894,751 bytes) and sherpa-onnx x64 CPU runtime (28,718,737 bytes) against their published hashes. [Component details](NeuralSpeech.md). The preview contains the adapter only. No replacement of the installed app, profile change, redistribution or automatic startup.

72 automated checks and 14 release checks passed on the separate 2.2.5 preview. Both neural samples transcribed correctly in local Whisper. Verified packaged neural preview, cancellation, Windows fallback, existing personalization, hands-free behavior, routing and project checks. [Timings](LocalBenchmarks.md) are synthetic, with no physical speaker or microphone testing. Compare the samples before choosing a default. Windows speech remains the default.

## Phase 22.6 - Warm Kokoro conversations

The separate 2.2.6 preview reuses the selected Kokoro engine for 30 seconds between turns. No downloads or changes to the installed application, default voice or microphone timing. The 72-test suite, two additional worker lifecycle tests and 14 release checks passed. Verified low-memory release, stale callbacks, cancellation, mute, Windows recovery and idle expiry.

One packaged worker completed four silent synthesis turns in 3231, 1133, 1099 and 1099 ms. Idle release observed at 30074 ms. [Benchmark details](LocalBenchmarks.md). The fixed response isolates synthesis from actual model response time. Physical speaker playback and real-room performance remain unmeasured.

## Phase 22.7 manual wake

Owner selected manual launch with the wake phrase on every hands-free request. Preserved session-only follow-ups as a separate option. All 74 automated and 14 packaged checks passed, including synthetic strict wake, ignored unprefixed follow-up, relaunch and opt-out. Verified 230 installed build files against the preview, backed up the previous installation and profile, and confirmed all four databases retained their records. Moved both startup shortcut copies to backup. Windows reported no remaining MyJarvis startup entries. Left the app closed. No reboot or live microphone retest of strict mode. Next live check is a manual launch and two separately prefixed questions.

Live 2.2.7 check passed after manual launch. The owner heard only the two prefixed answers through the laptop speakers. Neither the initial unprefixed question nor the immediate unprefixed follow-up produced a saved turn. Confirmed exactly two exchanges and a return to wake standby. Windows sign-in remains untested.

## Fable pacing

Owner chose the second preview. Applied the verified speech worker only after backup. Fable runs 8% faster within the speed cap and trims a quarter of internal quiet runs of at least 160 ms. Offline comparison measured 5.40 to 4.97 seconds for Fable and unchanged duration for George. All 74 automated checks and both Kokoro tests passed with the packaged preview after an initial missing executable timeout. The local lexicon skipped the word 'passed' in both previews. Pronunciation remains separate follow-up work.

## 2.2.9 Fable playback

Reproduced missing "passed" with the British lexicon and identified the one-sentence speech limit. Added the bundled fallback lexicon, speech-only pronunciation fixes, bounded complete-sentence playback, early preparation and a hands-free text gate. All 75 automated and 15 packaged checks passed. The owner confirmed both speaker samples, including the end of the three-sentence example. With other checks finished, the fixed-response trial measured 4496 ms cold for the long line and 549 ms warm for a shorter first sentence, with text returned 2 ms after the playback marker. This excludes live model latency. Other unknown tokens and cold startup remain limitations. No independent mid-audio hardware dropout reproduced.

Backed up app and profile, installed 2.2.9, matched 230 preview files and verified all four databases, Fable, manual wake and no Windows startup entry. Left closed for manual launch. If further cutoffs recur, distinguish recognition, dictionary gaps, the brief length limit and audio device interruptions.

## Documentation refresh after 2.2.9

Reorganized the README around everyday tasks. Added the [phase guide](PhaseGuide.md) and preserved earlier setup instructions in the [preview reference](PreviewReference.md). Reviewed three screenshots from an isolated Windows preview with sample data. Checked all 35 numbered phase entries and 61 local document and image links across the four navigation documents. No application changes. Application regression tests were skipped for this documentation-only update. Refresh screenshots and build labels when the interface or invitation package changes.

Added a [custom project flowchart](../README.md#from-idea-to-working-prototype) with the approval gates, manager roles, per-file checks, repair and review paths. Verified all 16 nodes are reachable and checked links locally. GitHub rendering was not visually checked. Documentation only, no app tests required.

The GitHub desktop review replaced the long workflow with separate planning, delegation and testing diagrams. Confirmed the revised layout on GitHub. Added a local SVG architecture overview to the README covering the model router, OpenCode, specialist roles and SQLite files. Checked the diagram against the desktop and worker code and validated SVG structure and 66 local references. Documentation only.

Added a README voice flowchart for strict manual-launch mode. Checked the transcription, wake phrase, chat routing and Fable playback paths against source. Both SVGs parsed and all 69 local references passed. Documentation only.

Added a model selection diagram and expandable routing rules to the README. Checked task preferences, memory estimates, Colibri eligibility, benchmark scoring and retry limits against core/models.ts. All three SVGs parsed and 73 local references passed. No runtime changes or new model benchmarks.

## 2.3.0 Main conversations

Added New chat in the full Main window. Separate drafts and recent context, shared approved memories, explicit cross-chat search and source navigation. Legacy messages default to thread 1 on first launch. Verified migration with a synthetic earlier database and checked separate prompts, search, restart and draft restoration in disposable profiles. Passed 75 automated and 16 packaged checks. Header fits at 620, 850 and 1080 pixels. Verified backup, all 230 preview files against the installed app and integrity and record preservation across four user databases before first launch. Fable and manual wake retained, Windows startup off. Left closed for manual launch. No self-updater added.

## Phase 23 - 2.3.1 preview

Prepared Fable earlier, simplified routine spoken prompts, added adaptive context requests and session timing in Models, and made draft checks independent of history length. No new models or installation changes. Passed 76 automated tests, 16 packaged Windows tests, the six-turn voice benchmark and the draft benchmark. Checked 74 local documentation references. The early follow-up benchmark timed out and file-end timing included trailing silence. Replaced it with wake-prefixed turns measured from estimated speech end on both builds. Separate packaged follow-up tests passed.

Median to silent Fable playback signal fell from 3409.5 to 3177.5 ms. Two requests slowed down. Cold startup remains variable. See [results and limitations](LocalBenchmarks.md). Next verify physical audio with the owner before treating these as speaker timings. Install only with approval. Existing 2.3.0 profile and launch preferences left alone.

## Phase 23.1 - 2.3.2 preview

Installed 2.3.1 previously with a verified backup and preserved settings. The owner heard both answers but reported long delays. The first Ollama request took 9.19 seconds, including a 5.03-second model startup. This phase leaves that installation unchanged.

Added empty-prompt local 4B preload when unmuted hands-free listening starts and memory permits, up to five minutes of hands-free Kokoro reuse, compact standalone spoken facts with resident 2B eligibility, and five transient timing entries including recognition. Whisper still runs per utterance. Existing streaming already speaks a complete first sentence when available. No new assets or downloads.

Passed 78 automated and 16 packaged tests, a simulated idle and memory-pressure check, six factual probes per model, and matched six-turn voice checks. The initial cold test lacked a playback timestamp at display time. Reran both versions with an explicit playback wait. First signal fell from 7781 to 2882 ms, after 40 seconds idle from 6483 to 2705 ms, and median from 3139.5 to 2682 ms. See [benchmarks](LocalBenchmarks.md). Five turns improved and one slowed by 14 ms. These are synthetic inputs and silent playback signals. Immediate speech can still be slow and the 1.5-second goal remains open. Next confirm real speaker latency after separate owner approval to install.

## Phase 23.2 - 2.3.3 preview

Installed 2.3.2 previously after owner approval with a verified app and profile backup. The owner confirmed both live answers. Phase 23.2 leaves that installation intact. Early local recognition begins after four quiet frames in longer hands-free requests. A resumed phrase cancels the early result. Only the usual endpoint can trigger intent handling. Strict wake, follow-up, mute and microphone controls remain in place.

After correcting an async listener build error, 81 automated tests passed. In matched 4B runs on 2.3.2 and 2.3.3, median time from estimated speech end to model request fell from 1287 to 945 ms and to silent playback from 2320.5 to 2001.5 ms. All six additional questions with inserted 320 to 480 ms gaps received one correct answer each. See [benchmark details](LocalBenchmarks.md). The first paired response was slower and restarting Whisper can cost extra CPU. Pauses beyond the existing endpoint can still finish a turn.

The initial Windows suite timed out on a guest question. The unchanged test passed alone and all 17 checks passed together on the same preview on rerun. Cause unconfirmed. Verified 101 local documentation references and 38 phase entries. Next test personal hesitation patterns and physical audio after separate installation approval.

## Phase 23.3 - 2.3.4 preview

The owner confirmed complete replies and a successful mid-question pause on installed 2.3.3. Its first Paris response incurred a 5.03-second Ollama startup. Phase 23.3 leaves the installed build unchanged. Hands-free sessions now check Qwen 4B expiry on the existing router queue. Renew near expiry, stop refreshing when listening ends and release the tracked idle model below 5 GiB free. A cold preload requires extra RAM headroom and an otherwise empty Ollama inventory.

83 automated checks passed. In matched accelerated expiry tests, two post-idle replies averaged 4900.5 ms on 2.3.3 and 1880.5 ms on 2.3.4. A repeat averaged 1806 ms and verified actual 4B unload and recovery using simulated pressure. The model was preloaded at the start. Fable and Whisper used synthetic microphone input and silent synthesis. See [benchmarks](LocalBenchmarks.md). Other Ollama clients can change residency and a cold Fable worker can still delay replies.

All 17 packaged regression checks passed without skips, including tray wake, microphone disable, guest limits and tracker persistence. Verified 103 local documentation references and 39 phase entries. Next test a longer real idle interval on the laptop after separate installation approval.

## Phase 23.4 - 2.3.5 preview

After an interrupted hands-free session, only an explicit Windows unlock can trigger one-shot 4B and unmuted Fable preparation. The owner chose manual microphone reactivation. No Windows startup or installed profile changes. Verified 83 automated checks and 18 packaged checks in a full clean rerun. Initial guest access timed out, and a focused retry also hit a Main visibility guard. Tests now restore and verify their disposable preview before guarded actions. Production access rules are unchanged. The original visibility issue was intermittent.

Simulated Electron lock, suspend, resume and unlock with fake media, a local Ollama response fixture and silent Fable. Confirmed duplicate unlock protection, manual restart and disabled microphone behavior. No physical sleep test or live post-standby timings. Next is the optional offline-tested NOCA connector.

## Phase 24 - 2.4.0 preview

Added optional read-only NOCA Lite inspection alongside native layout. Simulation is the default. Tests exercised approval denial, missing Ubuntu, a simulated connected target, cancellation, returning to Windows and a real local Ollama explanation of sample counts. Fixed the initial UI test selector to use the source combobox role. Passed 87 automated and all 19 packaged tests, including simulated standby. No installer or installed profile changes. No software downloads.

Live setup deferred at owner request. The connector expects preconfigured Ubuntu, /usr/local/bin/noca and an existing linked Lite session. No live controller, remote action or physical sleep cycle was tested. Verify response shapes and permissions with an isolated live target after separate setup approval. See [NOCA](NOCA.md).

## Phase 24.1 - 2.4.1 preview

Ollama selects wording from two options. Validated observations supply all facts. Invalid replies and offline errors use a labeled local summary. No terminal count or readiness inference. The first restricted Windows test run failed on desktop permissions. The full Windows rerun passed 88 automated checks. All 19 packaged checks passed (18 together plus new-chat separately). Real local Ollama with simulated NOCA produced “The simulated desktop has 2 visible windows and 1 registered browser session. The working directory is listed above.” No live target or installation changes. Keep 2.4.0 installed pending separate upgrade approval.

## Phase 24.2 - Verified live NOCA Lite trial

2.4.1 was installed and verified before this phase. Leave it installed. Local preview release/phase242/win-unpacked uses the dedicated WSL Ubuntu user jarvis. On this PC installed WSL 2, Ubuntu 26.04, Docker Engine, Cosign 3.1.7, NOCA 0.0.2 and OpenShell 0.1.4 with owner approval. Verified signed image checksums, KVM Ubuntu 24.04 guest, pinned SSH key, X11, VM registration, gateway, Lite sandbox routes and session startup. Removed temporary guest sudo rule and verified authentication required. No shared Windows folders. Operator has Docker access. Keep credentials, operator files, VM and logs outside Git.

Initial provisioning coincided with failures in Kokoro reuse, model routing and speech latency. The first live prompt timed out. On resume, LightDM occupied the guest display. Disabled LightDM inside the guest, restarted test-desktop and started the registered NOCA bundle. Confirm all three controllers are ready on each boot. The CLI returned a different shape from the fixtures. Owner-approved diagnostics confirmed top-level status, nested accessibility roots and active_sessions. Added route and failure checks and distinguished accessibility entries from visible windows.

The corrected 2.4.2 preview passed 89 automated tests and the separately approved live packaged check. All three GET requests returned HTTP 200. Verified Ollama-selected wording and return to native controls. Terminated the session, powered off the guest, stopped the gateway and terminated Ubuntu. All 19 packaged regressions passed together after shutdown. Concurrent provisioning and voice performance remain unverified. Installation requires separate approval.

Resume only when owner is available for Allow once. In Ubuntu as jarvis, check Docker, systemd user manager, KVM, and docker0 address 172.17.0.1. Start bash ~/guest/boot.sh in a dedicated process (reuses guest disk), start noca gateway, verify existing jarvis-lite sandbox state and jarvis-lab link before starting a fresh Lite session. See docs/NOCA.md for the opt-in test. Stop the session, guest and gateway afterwards. Never print guest secrets or copy setup files to the repo.

## Phase 24.3 - Guest board tasks, 2.4.3 preview

Owner approved one task at a time on jarvis-lite linked to jarvis-lab. Implemented scoped accessibility set_text and press for the supplied offline GTK board. The first form prompt expired. A later attempt stopped after listing windows with no guest edits. A read-only replay verified the expected controls. After moving the execution timeout after approval, both native approvals and both live workflows passed with the preview kept visible. Confirmed exactly one local save and the two selected checks, with the third unchanged. No new software or models installed. Guest, gateway and dedicated WSL distribution stopped.

93 automated tests, 19 packaged regressions and two separately approved live tests passed. The trusted guest fixture is required. No general desktop autonomy, external submissions or background retries. Reopen the board in the guest X11 session for future trials and confirm controller readiness first. The owner’s installed Jarvis remains 2.4.2. Installation is a separate decision.

## Phase 24.4 - Natural-language board plans and minimized execution

2.4.3 was installed and verified before this phase. Leave it installed pending separate upgrade approval. 2.4.4 preview uses local inference for editable proposals, preserves native approval and adds tray Stop NOCA. The unslop skill was unavailable. Used the approved existing dark style with a compact green-accented panel. No downloads.

Preview tests checked both proposed plans before guest contact. The first live form attempts stopped at window discovery with no edits. Reopened the board, confirmed focus and refreshed the controllers. Form and checklist passed with the preview minimized during all four action responses. Guest log confirmed only the three expected additions. Stopped the guest, gateway and WSL. Keep the board active and trusted. General application automation remains out of scope.

Parallel tests timed out on desktop control and script parsing. Sequential rerun passed all 95 unchanged checks. All 19 packaged tests passed. Cold Fable onset measured 22476 ms and warm onset 2652 ms during this run. Investigate separately under controlled load. No voice performance improvement claimed.
