# Jarvis architecture

## System flow

Phase 2 implements the desktop window, preload, chat and SQLite store. The coordinator and specialist workers remain planned. One local coordinator serializes model-heavy jobs to limit memory pressure on the i7-11850H with 31.7 GB usable RAM. Parallel model services would add contention. Dedicated GPU availability remains unknown.

| Proposed entry | Responsibility and tradeoff |
|---|---|
| desktop/main.ts | Electron window, push-to-talk shortcut, lifecycle and browser launch. Accept higher memory use than Tauri for a single TypeScript toolchain. |
| desktop/preload.ts | Expose named commands to a sandboxed React renderer with Node access disabled. |
| ui/App.tsx | Render [chat and review states](Design.md). Display events from the coordinator. |
| core/coordinator.ts | Persist approvals, queue tasks, enforce permissions and recover interrupted runs. |
| core/store.ts | SQLite transactions and full-text retrieval. Avoid running a separate search service. |
| workers/coding.ts | Run OpenCode in a restricted Windows worker. Reuse its editing tools behind an adapter. |
| workers/verify.ts | Run approved checks and Playwright in a fresh browser profile with synthetic data. |

Text or local whisper.cpp transcripts enter the scoped conversation. Ollama serves Qwen 3.5 4B for the lead and Qwen 2.5 Coder 7B for coding. Compare Qwen 3 30B A3B with 4B on the same planning brief. Use Windows speech output for short replies. Keep model requests local and queue model switches visibly.

## Contracts and data

The renderer sends typed requests carrying project ID, plan version and operation. Validate sender, scope, arguments and current state in trusted code. Return a run ID or an actionable error. Persist ordered events with task ID, status, time and evidence references. Repeated launch or start commands reuse the active run.

1. Store conversations, messages, projects, task status, grants, plan revisions, approvals, runs, repair snapshots and check evidence in a per-user SQLite database under Windows LocalAppData. Scope search before retrieval. Link results to original messages.
2. Keep explicitly saved facts editable. Exclude forgotten facts from retrieval, indexes and summaries. Suppress affected source passages when uncertain. Project specialists receive only reviewed project context. Log access decisions without copying sensitive contents.
3. Bind development authorization to a project, folder and approved revision. The coordinator schedules scoped tasks through the [OpenCode SDK](https://opencode.ai/docs/sdk/) using [local Ollama](https://docs.ollama.com/integrations/opencode). Stop on missing services or unsupported tool calls. Show recovery steps and preserve drafts.
4. Use isolated Git worktrees or staged directory copies. Record the user's baseline including uncommitted edits. Compare baseline, worker output and current files before applying. Recheck at write time and preserve recovery copies for interrupted applies. Follow [repair rules](Rules.md).
5. Start the tracker on loopback with an available port. Validate the local origin and requests. Expose operations to list, add and edit jobs, complete follow-ups and reschedule dates. Store local calendar dates and stable job IDs. Use a temporary SQLite file for checks and a project-owned personal file for previews. Keep both outside code replacement. Reuse a healthy server only for the same build and data mode.

## Running the project

Target Windows 11 on one PC. Verify Git, Node.js, Ollama, model availability, OpenCode, Playwright browser binaries, whisper.cpp and installed voices during setup. Only the README predates planning. See the Windows instructions below.

Begin with a local development build. Package for Windows after the walkthrough passes. Pin dependencies, back up data before migrations and test recovery. Local inference avoids recurring API fees. Measure RAM, disk growth, model switch delay and speech latency before expanding concurrency.

## Phase 1 probes

Run from the repository root on Windows with x64 Python, Node 26, Ollama and OpenCode installed. Create the ignored .phase1 directory first. Use synthetic inputs only.

1. Set OLLAMA_HOST to 127.0.0.1:11547, OLLAMA_NO_CLOUD to 1 and OLLAMA_MAX_LOADED_MODELS to 1 in a dedicated terminal. Run ollama serve. In another terminal run node phase1/benchmark.mjs. This unloads the planning models between measurements. The 30B model requires substantial memory.
2. Run python phase1/isolation.py with permission to create and remove a disposable AppContainer profile. The probe creates an ephemeral junction and grants the profile modify access only on its synthetic work directory.
3. Run phase1/opencode.ps1 in PowerShell from the root with the local service running. The CLI generates a candidate with tools denied. The trusted harness validates the exact edit and checks the fixture before and after. Stop the dedicated service after use.

See [measured results](Memory.md). The Python probe exercises the Windows boundary independently from the OpenCode proposal. Integrating both into a production worker remains milestone 5 work.

## Phase 2 Windows desktop

Use PowerShell 7, Node 26, npm, Windows PowerShell with System.Speech, and Ollama on 127.0.0.1:11434 with qwen3.5:4b installed. From the repository root install dependencies with npm ci. If Electron binaries are missing run node node_modules/electron/install.js. Run npm run voice to download the pinned whisper.cpp CLI and English tiny model with SHA-256 checks. Keep .voice local. Run npm start to type-check, bundle with esbuild and open Electron. npm test builds the same app and runs Playwright against disposable profiles. Tests use port 11548 for a temporary Ollama server and briefly check microphone access.

The sandboxed renderer receives named IPC operations only. desktop/main.ts validates the sender and sends up to ten recent messages plus the question to loopback Ollama. core/store.ts uses Node SQLite under Electron userData in chat.sqlite. Drafts save on input. Each successful exchange commits both messages in a transaction. desktop/voice.ts sends a short answer to Windows speech through standard input. Microphone samples are passed directly to local Whisper through standard input. History is local plaintext. Test profiles under .test-run are ignored.

## Phase 3 retrieval and memory

The desktop process owns the active scope. The preload exposes scoped operations and project navigation. Main chat uses ID 1. Project IDs bind stored messages, drafts, citations and full-text results. The worker factory returns a closure bound to one existing project. Future workers must receive only this capability. No worker execution is enabled.

SQLite FTS5 matches individual words and returns up to 40 results. Prompt assembly uses up to ten recent turns within a 4,000-character budget and up to four additional excerpts of 450 characters each. Main chat can retrieve the latest message for projects named in the question and includes up to 1,200 characters of saved facts, newest first. Timestamps describe chat activity. No build status is inferred.

Editing or forgetting advances a persisted high-water mark in the same transaction as the fact change. Clear the retrieval index and citations so previous messages, including unrecognized paraphrases, cannot be recalled on restart. The archive remains readable in SQLite. Project names and other explicitly saved facts remain active. This provides recall exclusion, not physical erasure. New messages can introduce a fact again.

## Phase 4 approval contracts

The native folder picker supplies the canonical project directory to the main process. The renderer can review the path. core/plans.ts validates the nine blueprint fields and creates a new versioned directory under that folder for each approval. It stages the six files together, renames the staging directory and commits the SQLite revision and project handoff in a transaction. An abrupt shutdown between rename and commit can leave an unreferenced folder. Files alone grant no authority.

The chat database stores revision snapshots, approval times, optional development authorization times and deferred ideas. The approval boundary checks the active project, latest revision, directory and exact file content. The next approved revision starts without authorization. The local outline request uses up to 7,200 characters of recent active chat. Review any omitted decisions before approval. Explicit plan snapshots and generated files persist independently of chat recall.

## Phase 5 worker boundary

core/coordinator.ts serializes development runs and saves each transition to SQLite. Each task owns a single root file from index.html, styles.css, app.js and server.mjs. The main process checks canonical paths and rejects links, non-files and inputs above 100,000 bytes. Requests outside the supported set pause for scope review. The first version uses a virtual staging copy containing only assigned files. Each successful static check snapshots that copy. Failed checks retain the initial proposal and two repairs. Restarts pause interrupted tasks and reuse saved candidates. A newly approved revision supersedes the prior run.

workers/coding.ts calls loopback Ollama for structured assignments and the Windows npm OpenCode executable with tools denied for text proposals. It uses a disposable directory and the local 7B provider. OpenCode runs as a trusted local client outside the AppContainer. The project supplies no executable commands. workers/verify.ts invokes isolated x64 Python with a fixed checker. Windows AppContainer tests staged file access and parses JavaScript with a temporary copy of the installed Node executable in syntax-only mode. Python checks required HTML elements and CSS brace balance. These checks measure structure. Browser behavior, SQLite persistence and launch require Phase 6.

Use npm test on Windows with the Phase 2 prerequisites, x64 Python, Windows AppContainer permissions and Node in its default Program Files location. Live generation also needs the Windows npm OpenCode CLI and both local models. Automated tests use controlled model outputs for failure injection.

## Phase 6 local tracker

The preset in core/preset.ts selects a bounded workflow. The coordinator stages tracker/index.html, styles.css, app.js and server.mjs. The style worker contributes a six-digit hex accent. core/tracker.ts checks the source against bundled files and loads only the bundled server. Custom applications remain static-check-only. Chrome must be installed for Playwright. Use npm test from the repository root.

Each walkthrough uses a new browser context, a disposable SQLite directory and a controlled calendar. Only the local preview URL is available to the test. Verify two reminders, status, completion, rescheduling, server restart on the same database and next-day visibility. Persist each successful step in Activity. An incomplete walkthrough blocks review.

Open prototype starts or reuses one loopback server for the approved revision. A random path scopes requests. Writes require a local matching origin and JSON. Job versions prevent stale updates. Personal data lives in Jarvis-tracker-<project ID>/applications.sqlite inside the selected folder. Close the desktop app to stop the preview. After application, run node server.mjs inside the applied version folder for standalone access.

Approve and apply publishes the first reviewed source snapshot by renaming a staged directory to v1 or the applicable revision number. Later verified revisions receive new sibling directories. Compare prior applied files with their saved contents before automatic publication. On divergence show both versions and pause. Earlier versions and the database stay outside code replacement.

## Phase 7 Windows release

Use Windows 11 x64, Node 26 under Program Files, PowerShell 7 for setup, Windows PowerShell with installed voices, Python x64 on PATH and Chrome. Start Ollama on loopback port 11434 with qwen3.5:4b and qwen2.5-coder:7b installed. The worker expects the npm OpenCode CLI under the current user's roaming npm folder. These services and system tools remain external.

1. Restore the pinned dependency tree with npm ci. Ensure the Electron distribution exists using node node_modules/electron/install.js if necessary. Download and verify the local voice runtime with npm run voice.
2. Run npm test. Run npm run release to build the x64 NSIS installer with electron-builder. Packaging uses an explicit file list and the local Electron distribution. Playwright is a runtime dependency. Files stay unpacked so Whisper, Python and tracker resources work by path.
3. Run release/MyJarvis-Setup.exe for the current user. The tested silent invocation uses /S. The default target is %LOCALAPPDATA%/Programs/MyJarvis. Open the Start menu shortcut. This personal installer is unsigned. Release output is local and excluded from Git.
4. Run npm run test:installed against the default installation. Tests use disposable profiles, synthetic audio and jobs. The test harness supplies the project folder and captures the preview URL for isolated Chrome. It terminates its own test process to check recovery.

One instance owns each profile. App data lives in chat.sqlite under the Electron userData directory. Close MyJarvis before backing up the profile and selected project folders. Personal tracker records live separately in the project folder. Shutdown pauses active work, stops the preview and silences speech. After an unexpected exit, reopen the project and check Activity before resuming an interrupted task. A renderer crash reloads the chat window.

The tracker preset is the supported end-to-end build. Custom projects use the Phase 8.2 build described below. A signed distribution, automatic updates and multiple machines are outside this release.

## Jarvis 2.0 architecture

Phase 8.1 routes local requests through core/models.ts. Query loopback Ollama tags and loaded models before dispatch. Filter remote, unsupported, undersized-context and memory-constrained candidates. Reserve 3 GiB and estimate additional load as 118 percent of model file size less resident bytes. These estimates are CPU-oriented. Long prompts and planning keywords choose the planning class. Coding uses the same queue through OpenCode. Record per-digest, per-task request outcomes, smoothed latency and benchmark pass state in models.sqlite. Prompt text stays out of routing statistics. Direct chat calls request a two-minute Ollama keep-alive. OpenCode manages its own model lifetime.

Phase 8.2 indexes small web workspaces after development authorization. The coordinator snapshots up to 32 supported files (500,000 characters total, 100,000 bytes per input) in local SQLite. It visits at most 500 entries and three subfolder levels. The planner sees filenames. OpenCode receives up to 6,000 characters of the file being changed and 4,500 characters of related context. Review full replacements carefully for longer files. Up to eight proposals can target simple relative HTML, CSS, JS and MJS names and a root package.json. Reject unsafe paths, aliases and linked targets. Recheck original files after the build.

The Python broker validates staged names again before invoking fixed commands in a fresh Windows AppContainer. The offline installer supports lodash 4.18.1 at vendor/lodash.min.js from the locked local distribution. It blocks manifest scripts and unsupported dependencies. HTML script and stylesheet references must match local assets. esbuild transforms JS and CSS via standard input without resolving host directories. Phase 8.3 passes the temporary build outputs directly to the browser verifier in memory. Chrome runs separately from the Windows build container, with its Chromium sandbox enabled. Each HTML entry gets a fresh context. Playwright fulfills staged assets at a synthetic origin, rejects other routed requests and blocks service workers. A restrictive content security policy limits connections, scripts, images and navigation. The verifier checks body text, console errors and uncaught exceptions during startup. These checks do not exercise interactions, persistence or delayed behavior. Projects without HTML receive source checks only.

The coordinator maps supported dependency, asset, compiler and browser failures back to assigned files. Only the affected proposal is regenerated. One initial proposal and two repairs per file share a budget across checks and restarts. An unassigned target, blocked operation or infrastructure failure pauses work for review. File checks retain the last checked staged copy. Exhausted whole-project repairs restore the last verified build in that run or the original snapshot. The run keeps attempts in SQLite and never overwrites the workspace during recovery.

Activity derives a short suggestion from repaired file types when a custom run reaches Checked. Save or replace writes one approved hint per project to the local lessons table. Subsequent OpenCode proposals in that project receive the hint. Forget deletes the record. The lesson excludes generated code, exception content and chat history. Suggestions are rule-based and do not train the model.

Later managers share an authorization layer across imported skills, OAuth connectors, background automation and desktop control. Local SQLite holds a sync queue and active cache. Plan explicit upload boundaries, versioned records and deletion propagation before enabling Supabase or Drive. Keep tokens in Windows Credential Manager. Gate wake word and voice profiles independently from account authorization.

### Phase 8.4 custom web review

Explicit @file lines in approved scope replace inferred assignments and use the same path and count checks. The plan supplies requirements. The local OpenCode worker supplies the entire implementation. No expense-specific application code is loaded. The checks field can specify up to 20 @browser lines for fill, click, reload and visible text containment by ID. Chrome runs them on index.html or the first HTML entry in a disposable context. Missing controls or unmet expectations can trigger a targeted HTML repair. Plain-language checks remain manual.

A verified HTML project can open a separate Chrome profile beside the local SQLite database. Its project-specific profile persists localStorage across launches and revisions. Chrome renders rebuilt assets via Playwright routing at a synthetic origin with the automated verifier's content policy. No project HTTP listener or personal browser session is required. Closing Jarvis stops the managed preview. Use test data because later revisions of a project can read its saved preview data.

The first application requires a successful open and an explicit approval. The coordinator rechecks plan documents and file contents, then promotes a temporary folder to .jarvis-site-PROJECT-vREVISION under the chosen root. Versions contain the reviewed sources and any installed offline library. Later revisions use the previous applied snapshot. Compare tracked sources in the initial folder and prior version with disk again before automatic application. Conflicts preserve both versions for review. Untracked files remain in place. Source-only projects have no apply action.

### Phase 9 delegation

The coordinator leads custom web builds. The planner can supply dependsOn filenames. Explicit @file lines skip model planning and can specify a comma-separated after list. Without explicit edges the lead puts the package manifest first and markup before styles and scripts. It validates the full graph and schedules ready files in stable order. A cycle, duplicate dependency, unknown target or self-reference blocks the plan before any proposal.

Managers are local TypeScript policies. Integration handles the dependency manifest, Interface selects markup or styling specialists and Application handles browser logic. A manager composes extra task instructions for persistence, currency or accessibility when keywords match. These temporary specializations live within one assignment. The SQLite snapshot retains the role description for review and recovery. Each dispatch starts a separate tool-denied OpenCode request with the approved plan and a file-specific brief. No additional model service, account, or desktop access is granted.

Managers verify the latest successful prerequisite attempt against the staged source before release. A child receives its own source, checked direct inputs and existing unassigned project context within the coding prompt limits. Managers extract up to 32 selector hints from prerequisite markup. Styling receives class and ID hints, application logic receives ID hints. The integrated build and browser checks run after the file checks, including after a targeted repair. The original job tracker keeps its dedicated verification flow.

Revision budgets are recorded before planning and specialist dispatch. Limit planning to eight attempts, assignments to eight files, and dispatches to three per file including interrupted calls. Meter returned source in UTF-8 bytes across retries. Reject proposals crossing 500,000 cumulative bytes before they enter the staged copy. The existing 100,000-character individual check still applies. These limits measure dispatches and generated output. Failed checks allow at most two repairs. Exhaustion restores the checkpoint or baseline, stops further delegation, and records the file, manager, specialist and reason for owner review. A new revision requires the normal review and start gates.

### Phase 10 text skills

The Electron main process binds all Skills IPC requests to the current chat. Explicit GitHub imports accept a public github.com blob URL with a single-segment branch, tag or commit and a path ending in SKILL.md. Rebuild the URL on raw.githubusercontent.com. Omit credentials, disallow redirects and enforce a 15-second deadline and 12,000-byte limit while streaming. Reject malformed UTF-8, disallowed controls and bidirectional overrides. Store the text, its SHA-256 digest, requested context flag and source URL. A digest identifies the snapshot and does not authenticate the author.

The SQLite skills table has immutable content and permissions per version. A partial unique index permits only one active version per command per chat. Reimporting never refreshes a live grant. The local authoring prompt receives the explicit description and draft only. A synthetic test uses the same tool-free inference path as invocation and no user messages. A successful response unlocks review. Activation atomically switches versions. Revocation cancels outstanding generation, blocks late commits, resets the test flag and keeps the content available for inspection.

The text sandbox is a data boundary. Only the selected instruction text, explicit input and optional recent excerpts reach Ollama. No skill code runs, no tools are attached, and Markdown, metadata or references cannot request execution. The optional history query filters to the current scope and active recall epoch and takes four messages of up to 400 characters each. It bypasses normal semantic retrieval, saved facts and cross-project lookup. Replies use ordinary chat history and mute settings. No skill is automatically attached to workers. Private repositories and external account connectors remain separate work.

### Phase 11 storage

SQLite owns saved facts, per-fact sync state and queued file bytes. The desktop process restricts storage operations to Main chat. A suggested memory is a cue on an existing message. Saving it and sharing it are separate actions. Editing or forgetting updates the sharing row in the same transaction as the local change. Automatic recall still follows the Phase 3 archive rule.

The optional Supabase adapter uses a publishable key and user token. [Row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security) in [supabase.sql](supabase.sql) restricts records to their owner. Each selected fact gets a UUID. Jarvis compares the last acknowledged revision, any unacknowledged write and the current remote revision before conditional updates. Retries recognize identical content. Conflicts await a decision, including before replacing a remotely edited copy with a deletion. Removal writes a null text tombstone. No chat history, source message IDs, skills or model files are sent. This is single-PC reconciliation of selected records, without cloud discovery or restore onto a new PC.

Drive uploads are explicit document snapshots. A [reserved file ID](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/generateIds) survives retries. A [multipart upload](https://developers.google.com/workspace/drive/api/guides/manage-uploads) includes an app marker, basename and bytes. After upload, SQLite releases the queued payload. Removal checks the marker before moving the copy to Trash. An inaccessible copy stays pending until confirmed or dismissed. Local caps count payloads rather than provider-wide usage. Drive capacity is checked when available. Disconnection or quota errors retain unsent work.

Provider requests use fixed HTTPS hosts, no redirects and short-lived session credentials in memory. SQLite stores the destination identity at first sync to prevent account substitution. No background transfers or paid upgrades. Queued content is local SQLite data and is not separately encrypted.

### Phase 12 scoped connections

The main process accepts connection requests only from the existing trusted frame in Main chat. The typed operation catalog in core/permissions.ts is the allowlist for each provider. Sign-in identifies the account. A separate decision binds its provider ID, selected operations and duration to a new grant. Project chats, skills, model prompts and coding workers receive no account capability. Read operations use fixed GET routes, omit cookies, reject redirects and return only display fields. Lists contain up to ten items. Results are transient.

GitHub uses device authorization. Google and LinkedIn open the system browser with S256 PKCE and random state, then check the loopback host, path and state before exchanging the code. The listener binds only to 127.0.0.1 on a random port and closes on completion or cancellation. Sign-in has a five-minute deadline. Google requests openid and email plus the scopes for chosen operations. Listing Drive files and linking Storage both require drive.file but have separate local grants. Existing Storage confirmation, destination binding and quotas remain in effect.

Temporary grants stay in process memory. SQLite retains only saved grant metadata. The fixed workers/vault.py helper uses Windows generic credentials named MyJarvis/connection/UUID with local-machine persistence. Secrets travel over process pipes. The renderer receives no provider access token. Check the active grant and expiry before a read, before delegated Drive requests and before releasing a response. Revocation invalidates local permissions first. An already transmitted request cannot be recalled. No background refresh or provider-side revocation is implemented.

## Phase 13 research and conversation

Ordinary turns consume Ollama NDJSON, decode split UTF-8 and publish partial text to the trusted window. Only a complete reply enters SQLite. The first complete sentence can start Windows speech early. Stop aborts the active chat or research request and terminates speech. Skill execution keeps its separate approval and revocation path.

The main process offers research for explicit requests, freshness keywords and HTTPS links. A per-request native confirmation discloses the query or destinations. Only the approved query goes to DuckDuckGo with Bing RSS as fallback. Direct links bypass search. The isolated-mode Python reader checks public IPv4 destinations on each redirect, pins the connection address with TLS hostname verification and bounds time, redirects, size and concurrency. It uses no browser session. A local model receives the question and up to five untrusted excerpts. The app requests a structured comparison and one finding per readable source, then adds citation numbers and addresses itself. Failed synthesis falls back to excerpts. Citation checks cannot establish factual accuracy or independence of publishers.

## Phase 14 Windows layout control

Main chat owns a transient desktop session. A Python worker using Win32 reads window titles and geometry only on a scan request. It excludes the main window, owned and tool windows, minimized and maximized windows and those without a resizing border. No screen images, titles or coordinates go to Ollama, chat history or cloud storage.

The renderer selects inventory indices. Electron builds the queue and confirms the precise step or layout in a native dialog. Observe cannot dispatch. Assist returns to review after each step. Autonomous continues within the approved queue. Each move waits 1.5 seconds, checks the window handle, title, process, thread and geometry again and calls SetWindowPos without activating or changing stacking order. The worker checks resulting bounds. Minimum sizes, changed targets and inaccessible windows can stop a batch.

The main process requires successful registration of Ctrl + Alt + Shift + J before starting. Pause cancels the timer and worker while preserving the queue. Resume rechecks the same target. Stop, manual takeover, panel dismissal, navigation and shutdown abandon pending work. An already dispatched OS move can finish. No rollback overwrites subsequent user changes. Desktop controls apply only to this layout operation.

## Phase 15 presence

The Electron main process owns the tray, shortcut and single window. A --tray launch defers loading the chat page until summoned. The floating view reuses the existing trusted renderer. Native hide and restore events control periodic model, connection and activity refreshes. Hiding silences speech and stops pending desktop moves. Requested work can continue. Idle mode does not unload models used by other Ollama clients. Quit releases the shortcut and tray and runs coordinator shutdown.

After confirmation, a packaged build can create a per-user MyJarvis.lnk targeting its own executable with --tray. Preserve the recognized installed shortcut as MyJarvis.lnk.previous and restore it when disabling. Reject unexpected targets and arguments. Never alter Windows sign-in credentials.

The comparison uses the router queue and memory eligibility checks. A synthetic chat prompt with deterministic sampling runs four times per eligible 2B and 4B model. Discard the first timing and report the median of the other three. This comparison does not write to routing history.

## Phase 15.1 local model selection

Select a task with local rules before inference. Standalone greetings and a small set of social prompts skip chat retrieval and prefer qwen3.5:2b. Keep that model warm for up to ten minutes after use. General conversation, skills, brainstorming and cited research prefer qwen3.5:4b. Programming questions and OpenCode prefer qwen2.5-coder:7b. Architecture, project blueprints and dependency assignments prefer qwen3:30b-a3b with a short keep-alive. Prefer 4B as the alternative when the primary specialist is missing or too large.

Exclude cloud models, incompatible context lengths, failed task probes and models beyond available RAM. Allow 2B only for quick requests and reserve 30B and models at least 12 GiB for deep planning. Explicit benchmarks can still probe installed models within the memory budget. Select among eligible models using task preference, capability, latency and reliability. Unknown models must pass the corresponding synthetic probe before receiving task data. A failed probe consumes one of two candidate attempts. Measure by digest and job in local SQLite. The most recent route summary stays in process memory.

A bounded parser handles a single integer operation, explicit 24-hour offsets and simple shifts following one unambiguous time in the prior user turn. It never updates a calendar. Other requests remain subject to model error. Existing permission checks, structured plan validation, dependency checks, build tests and human approvals remain authoritative.

## Phase 16 local scheduling

The Electron main process owns a separate routines.sqlite in the local profile. The renderer can manage entries through trusted Main chat IPC. A routine contains one allowlisted task, a local wall-clock due minute, repeat policy, missed-run preference and optional alert. Project summaries use coordinator state counts. Neither task interprets the title as instructions. The scheduler has no model, external service, cloud sync or desktop dependency.

Check at startup, on resume, after changes and just after each minute boundary while eligible routines remain. A due minute is on time throughout that minute. A later check applies the missed-run policy. Coalesce absences into a single result or pending decision and compute the next eligible local day strictly after processing. An unresolved Ask holds that routine until reviewed. Resume skips occurrences elapsed while paused. A spring clock jump can create a missed minute. Advancing the stored due minute before alerting prevents a repeated clock hour from duplicating work.

A SQLite immediate transaction commits the latest local result or pending state and advances the schedule before one optional generic Windows alert per batch. A failed alert cannot replay work. An app crash between commit and notification may leave only the in-app result. Quiet hours cover the start minute and exclude the end minute. Notifications suppressed by preferences or quiet hours are not replayed. Scheduled tasks cannot wake a sleeping computer or launch a fully closed application.

## Phase 17 voice sessions

Electron keeps wake consent in memory for Main chat only. SQLite persists the microphone disable flag. Permission checks, microphone IPC and renderer controls enforce it independently of output mute. Turning off audio input aborts recognition and invalidates outstanding capture callbacks. Lock, suspend, reload and chat changes end wake mode. Disabling from the tray is available while hidden.

A Web Audio stream samples at 16 kHz. A bounded energy gate retains four onset frames, requires at least three voiced frames and ends after about 640 ms of silence or 20.48 seconds. The bundled Whisper CLI receives PCM with an in-memory WAV header via stdin. This is local utterance transcription with phrase matching. Background speech can incur CPU work and speech during decoding can be missed. No new model or external service is needed.

Only the anchored wake phrase or a time-limited follow-up can start a hands-free chat turn. Busy turns accept explicit wake-prefixed stop commands. The renderer suppresses turns during modal dialogs or manual dictation. Accepted questions use normal local routing and permissions. Spoken slash commands are refused. Spoken turns skip the typed draft save and commit only on success. F8 remains review-before-send.

## Phase 18 local personalization

Main chat and project chat use a fixed reply style plus English cues from the current message for supportive, achievement and decision prompts. This changes the chat instructions only. A separate personal.sqlite stores the reply style and Windows-protected friend records. The main process encrypts each display name, access choice and acoustic template together using Electron safeStorage. SQLite secure deletion is enabled on this database. Backups are outside this removal flow. No raw samples or template values enter chat history or storage sync.

Enrollment requires push-to-talk mode, consent and two matching samples of the fixed English greeting. Whisper checks the words. Compare the average volume-normalized log energy across 24 frequency bands for each sample. Reject weak recordings, duplicate names, inconsistent samples, distant matches and small margins between candidates. These thresholds are experimental and do not establish identity.

The owner starts an explicit supervised session. Main-process IPC blocks normal owner operations during the visit. A matched friend can receive a greeting or up to five minutes of general local questions. Each question uses only a fixed guest instruction and that question. No tool call, skill, research, account access, history retrieval or chat commit is available. Expiration, hide, lock, mic shutdown and ending the session invalidate pending work. This workflow requires owner supervision on an unlocked PC.

## Phase 20 release

Keep the original Phase 7 and Phase 19 packages available for migration tests. From the repository root run `npm.cmd test`, then `node_modules/.bin/electron-builder.cmd --win nsis --x64 --publish never --config.directories.output=release/phase20`. Keep the unsigned setup executable local. Retain the Phase 7 prerequisites and the local Ollama models selected in Models.

For a disposable installation use a distinct NSIS app ID, disable Start menu and desktop shortcuts, and package the same win-unpacked directory with --prepackaged. Set MYJARVIS_TEST_EXE to this isolated executable. Run `node release-tests/migration.mjs` and the installed workflow tests. Migration copies closed synthetic profiles, verifies conversation, draft and mute after two launches and reopens the originals in the old builds. Run with one Jarvis instance at a time for the global shortcut.

Before a personal upgrade, quit from the tray. Back up the entire MyJarvis userData folder (normally %APPDATA%\MyJarvis) and project folders separately. Keep credentials on this PC. Verify the backup before opening the new version. To recover, quit, preserve the upgraded folder separately, and use a copy of the prior backup with the matching older app. Reconcile newer project edits separately. Never open a migrated profile in an older release.

## Phase 21 guided setup

For the current build run npm.cmd test followed by npm.cmd run release. Earlier standalone builds are for local use only. Run `node release-tests/setup-packages.mjs` for simulated tool changes. Set MYJARVIS_TEST_EXE to the absolute path of the new win-unpacked/MyJarvis.exe and run release-tests/setup.mjs, migration.mjs and the packaged regression suite. The release checks use isolated user-data-dir profiles. --setup opts an isolated fresh profile into the wizard and blocks sign-in changes. The tray regression uses an alternate shortcut to avoid the installed copy.

On normal packaged launch the absence of chat.sqlite triggers the wizard. The sandboxed preload builds controls from main-process responses. IPC checks the top frame and setup window. The main process derives a fixed action list from local detection, confirms each package and rechecks before dispatch. Optional installation uses [WinGet](https://learn.microsoft.com/en-us/windows/package-manager/winget/install), pinned OpenCode through npm, or Ollama on loopback. WinGet runs noninteractively without automatic acceptance of package agreements. A provider may require manual installation. The reply test uses a fixed prompt without chat history. Setup never requests Google credentials.

Run `node release-tests/bundle.mjs` against a freshly built artifact. It screens packaged files for selected forbidden paths and credential patterns and stages a four-file folder. This is a limited check, not a guarantee of secrecy or a complete license audit. Before inviting testers verify a clean Windows installation, review third-party redistribution rights including voice binaries and model, and approve the exact release and recipients. Drive sharing is manual. No auto-updater, remote access control or cloud profile sync is added.

### Phase 21.1 offline checks

The main process checks for MSVCP140, VCRUNTIME140 and VCRUNTIME140_1 in System32 at setup, microphone activation and before transcription. This is a file check, not proof of ABI compatibility. Confirm the [Microsoft x64 redistributable](https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist) via WinGet when available. If the WinGet version check fails, confirmed actions open fixed vendor pages. The renderer cannot supply a URL or shell arguments. Missing voice support does not disable text or Windows speech output.

After bundling, run `pwsh -NoProfile -File release-tests/offline-sandbox.ps1` to generate the local release/phase212/Offline-test.wsb. Review the file and launch in Windows Sandbox. It maps a dedicated test directory containing the installer and a separately cached upstream ZIP read-only and disables networking, clipboard and device input. It verifies the copied hash and silently installs the app. Check missing prerequisites, refresh, opening chat without downloads, microphone refusal, draft persistence and removal. See [verification evidence](Redistribution.md).

### Phase 21.2 app-only distribution

Run `npm.cmd run release` from the repository root with the locked toolchain. The local Electron distribution produces a development tree under release/phase212/win-unpacked. Only resources/app is staged in a new directory for NSIS. installer/runtime.nsh validates the recipient's local archive during customInit, before upgrade removal. It keeps the file open while extracting and retains both Electron and Chromium notices. The runtime executable is renamed to MyJarvis.exe. No browser, network fetch or installer-controlled runtime mirror is used. The setup requires Windows PowerShell and room for temporary extraction. Missing and invalid archive exits are 41 and 42.

release-tests/runtime-audit.mjs opens the final NSIS file with the locked local 7-Zip reader. It checks the outer helper list and nested archive, compares each payload path and hash to resources/app, and rejects the FFmpeg DLL digest, runtime names, nested archives and unexpected native binaries. Run `node --test release-tests/runtime-audit.test.mjs` with the prior private 2.1.1 fixture present. The old installer must fail the app-only gate. Do not copy any staging or guest fixture directory to Drive. A version update requires revisiting the archive name, pin, test fixture, notices and instructions together.

## Phase 22 - Optional Colibri

The serialized router checks the fixed [Colibri API](https://github.com/JustVugg/colibri/blob/main/c/openai_server.py) on port 8000. Session approval covers a single reported ID, creation marker and context length. Recheck before dispatch. Require 4 GiB free RAM and 4096 context for planning and research or 8192 for coding. Require a passing task probe with smoothed time at most 60 seconds. Measurements share the local SQLite table with separate provider keys. A successful task over 90 seconds retires the session selection.

Long code questions (over 800 characters), repairs, dependent files and long coding goals qualify for the code route. Use OpenAI-compatible responses, schema requests and streaming for direct calls and the same isolated OpenCode configuration with the selected provider for file proposals. A failed Colibri call disables it and leaves one Ollama attempt. Cancellation stops retries. No parallel model dispatch or automatic model loading by Jarvis for Colibri.

## Phase 22.2 - Development response time

Resolve explicit build-status questions before history retrieval and the model queue. Main requires a named project. Project chats can only query themselves. Missing runs and ordinary questions retain the existing context and model path. The response uses coordinator state and the current file during development. A repair index does not represent completed work, so omit counts during repairs.

Use a fixed title for standalone OpenCode sessions so the local model spends its request on the proposal. Keep tools denied and validate the returned source. Browser exceptions yield fixed repair hints without returning arbitrary page content to a worker.

## Phase 22.3 - Conversational responsiveness

Wait ten quiet 64 ms frames for wake phrases, interruptions and short utterances. For follow-ups with at least 18 voiced frames, wait seven quiet frames. Remember whether speech began while busy and recheck at submission. No fixed post-reply cooldown. Preserve the original follow-up deadline while decoding. Typed drafts and disabled input still block wake requests.

Prepare a one-use Windows speech process when starting visible, unmuted model chat. It accepts only a brief over UTF-8 standard input and expires after 15 seconds if unused. Stop, mute and shutdown terminate pending or speaking processes. Queued model callers can cancel immediately without releasing the active worker slot. Aborted synthetic probes do not penalize the model.

## Phase 22.4 - Expressive local speech

A shared text classifier guides wording and speech without analyzing acoustic emotion. Personal preferences store only the selected Windows voice name in a separate speaker table. Check names against installed English System.Speech voices. Use the default if a voice is missing. Pass a JSON payload on standard input to the prepared speech process. Escape all spoken text before adding fixed SSML prosody and break elements. Fall back to plain text when the engine rejects markup. Keep the existing cancellation and mute path.

## Phase 22.5 - Optional neural speech

Add two optional Kokoro voices to the same local selector. Start one isolated Python worker during generation when selected and memory permits. Send a short plain text brief, speed and a fixed speaker ID via standard input. Use the pinned x64 sherpa-onnx C API. Generate 24 kHz mono audio and play from memory. On worker failure retry once with the system voice. Clear state before killing the process on Stop so cancellation never triggers fallback. See [Neural speech](NeuralSpeech.md).

## Phase 22.6 - Reuse the neural worker

Keep a single Kokoro process per desktop session while conversations are active. Serialize newline-delimited requests with one outstanding playback. Clear each completion callback before accepting another request. Ignore stale process events by child identity. Start a five-minute hands-free or 30-second standard idle timer after each completed turn, independent of the microphone timer. Maintain the 45-second generation and playback limit and the existing one-shot Windows path. See [worker lifecycle](NeuralSpeech.md).

## Phase 22.7 manual wake

SQLite stores a local manual_wake opt-in. The first microphone query consumes launch eligibility. A visible Main window, available microphone, empty draft and normal launch are required. Main rejects unprefixed strict speech even if the renderer requests a follow-up. Lock and suspend end listening.

Fable alone scales the requested Kokoro speed by 1.08 up to 1.2. The worker checks 10 ms blocks and removes the middle quarter of internal quiet gaps lasting at least 160 ms before playback.

## 2.2.9 Fable playback

Fable prepares on draft input or a recognized request. Short answers queue complete sentences. A worker playback marker gates hands-free text for up to three seconds after answer completion. See [Neural speech](NeuralSpeech.md).

## 2.3.0 Main conversations

Main chat retains scope 1. Each Main message has a thread ID that defaults to 1 for existing data. A SQLite transaction moves the outgoing draft to main_threads and restores the selected draft into chats. Recent context and automatic lookup restrict Main messages to the active conversation. Explicit search and source links can reopen another conversation. Project scopes, saved facts and worker permissions stay unchanged.

## Phase 23 performance

The main process checks the current draft directly in SQLite before accepting speech. Entering hands-free mode or submitting push-to-talk audio can prepare Fable when idle and unmuted, subject to existing memory and expiry checks. No ambient transcription triggers speculative model requests. Ordinary spoken chat asks for a short answer first. Planning and coding retain the detailed instructions.

Chat requests default to 4,096 tokens. Measure the serialized messages in UTF-8 bytes as a conservative size indicator. Quick greetings up to 512 bytes request 1,024 tokens. Ordinary chat up to 1,200 bytes requests 2,048 below 6 GiB free. Code prompts over 3,500 bytes request 8,192 when at least 8 GiB is free. Backends control actual allocation. These are request budgets, not token counts or measured memory savings.

Models shows requested context and available timings for up to five recent model chats in process memory. Timers start at chat submission after transcription. The first nonblank stream update can precede display. Speech uses the playback callback, which indicates dispatch for Windows speech. Only numbers are kept for this display.

## Phase 23.1 hands-free startup

When unmuted hands-free listening starts and Jarvis is idle, request a local 4B load with an empty prompt, 4,096 context and a ten-minute keep-alive. Later requests can replace that duration. Skip if any model is resident, if 4B is absent or failed its benchmark, or if memory cannot accommodate the model plus 6 GiB of reserve. Cancellation follows the recognition session and the preload has a twelve-second request timeout. Failure leaves normal on-demand inference available.

Short standalone spoken facts use a compact prompt without chat history. The router may prefer a resident eligible Qwen 2B for those queries. Other conversation and project tasks retain their usual paths. Hands-free timings include a separate Whisper duration. The five-entry list is in memory only and does not retain audio or message text.

## Phase 23.2 hands-free recognition

The renderer continues collecting 64 ms frames. After at least 16 voiced frames and four quiet frames, it can send a copy to local Whisper through the authenticated main process. Only one early decode is pending. The main process does not send it to the language model or evaluate commands. Speech resuming, a capture reset or microphone session change cancels pending work. Unclaimed audio expires after two seconds. Short commands, busy starts and push-to-talk use the ordinary path.

The final recording must match the early audio sample for sample with only one to six additional quiet frames. Missing, empty, failed or mismatched results fall back to full transcription. The original 10-frame silence rule (seven for longer optional follow-ups), 320-frame capture cap and wake checks still apply. Pauses can cost extra CPU when Whisper has to restart. No extra recordings are written to disk. Recent chat timings show the remaining recognition wait after the endpoint, which may be less than total Whisper runtime.

## Phase 23.3 - Conversation model retention

The main process starts one maintenance loop per hands-free session. It shares the router queue with normal tasks. Check at activation and about twelve seconds after each check. Stop on mode change, suspension, lock or quit. Muting speech leaves the microphone mode unchanged. Skip warming during active chat or when a draft pauses listening. Ending the session stops renewals and leaves the finite expiry in place.

Only local qwen3.5:4b is eligible. If present with a 4096 context and at most sixty seconds left, send an empty local generate request for another ten minutes. Later chat requests can shorten that interval. Do not displace other models for a cold preload. Require at least 8 GiB free and enough for 1.18 times the model size plus 6 GiB before loading from cold. A failed benchmark blocks speculative loads.

Below 5 GiB free, use keep_alive zero for the matching idle 4B model after Jarvis has loaded, renewed or used it. Check its digest and expiry against the last observation and recheck before release. This is a best-effort guard. Ollama is shared and another client can race the final check. Never kill the Ollama service. A failed check can retry on the next interval. Pressure tests simulate free memory in a disposable app process and observe the actual local Ollama inventory.

## Phase 23.4 - Wake recovery

Remember only whether an active Main hands-free session was interrupted. Suspend and lock abort audio and stop ongoing model renewal. Resume alone cannot start preparation. A Windows unlock consumes eligibility once. After a one-second delay, recheck cancellation, chat scope, guest state, draft, microphone, ongoing work and mute. Use the existing memory guards, Fable idle expiry and serialized local 4B preparation. Retry a failed model request once after two seconds within a fifteen-second deadline. Manual microphone changes, app shutdown and session changes invalidate work. No new microphone permission, background service or Windows startup change is involved.

## Phase 24 - NOCA Lite

The Desktop panel sends a typed inspection to Main. Main checks scope, visibility and busy state and requires a one-use native confirmation for live reads. The core maps selected checks to fixed GET routes. Simulation uses local sample responses through the same parser. Live transport checks Ubuntu registration before calling the fixed Linux CLI through System32 WSL without a shell. No process is installed or provisioned. A failed or cancelled live operation cannot fall back to local desktop control.

The parser rejects malformed, oversized and non-successful responses, drops headers and window contents, and returns only the selected findings. An optional local chat request gets counts and availability without user or target text. The model response is display-only. An abort signal stops dispatch and ignores late replies. See [NOCA](NOCA.md) for the supported contracts and limits.

### Phase 24.3 — Board execution

The main process validates a title or checklist selection and requests native consent. A deterministic executor checks the Lite link and matches the active GTK window by provider, application and title. It scopes snapshots to that root and binds actions to the latest state and element references. It checks session continuity, controller identity, window generation, structure and relevant values before proceeding. Only the task result is passed to the UI. No model selects controls or receives guest text.

The board is a trusted fixture in an isolated VM. Matching accessibility labels cannot authenticate an application on a hostile desktop. Use the dedicated lab only. A failed verification leaves any earlier edits in place. There is no background retry.

### Phase 24.4 — Planning boundary

The main process routes a short user request to local chat inference through noca-plan. Planning has no guest transport. The parser accepts only a verbatim title or a selection from the fixed checklist. The renderer shows the editable proposal. Main validates the edited data again and requires native consent. The model never supplies an accessibility reference, target, URL or executable step.

Only a board run with a positive response has permission to continue minimized. The flag is local to the run. The tray Stop NOCA action cancels the current abort controller. Lock, suspend, close, hide, renderer loss and shutdown keep their existing cancellation paths.
