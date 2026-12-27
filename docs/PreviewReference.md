# Preview reference and earlier setup notes

[Current guide](../README.md) · [Phase guide](PhaseGuide.md)

These are historical, version-specific instructions. Old release paths refer to locally generated builds. For current use, start with the README.

MyJarvis is a Windows desktop assistant for local conversations, voice control, research and supervised software development.

## Phase 22.7 manual launch and wake phrase

Choose **Main chat → Microphone settings → Listen when I open Jarvis** to remember this mode on this PC. Leave **Start this build in tray at sign-in** unchecked. Open Jarvis with an empty Main draft and say **Hey Jarvis, what time is it?** in one utterance. Include **Hey Jarvis** on every hands-free request, even immediately after a reply.

Nearby speech is processed locally to detect the phrase. Anyone nearby can use it. Closing the window hides Jarvis in the tray and listening can continue. Select **Quit MyJarvis** to exit. Choose **Use push-to-talk only** or **Disable microphone** to clear the preference. The separate session option allows 12-second follow-ups and replaces the remembered setting.

## Phase 22.6 faster neural follow-ups

In the 2.2.6 preview, open **Main chat > Personalize > Offline voice**. Choose **Kokoro - George (UK)** or **Kokoro - Fable (UK)**, then unmute and select **Preview voice**. Try George first for a measured British delivery. Select System default to return to Windows speech. The voice change applies to the current profile only.

Kokoro stays loaded for 30 seconds after a reply so follow-ups can skip model startup. Stop, mute, switching chats or voices, locking Windows and quitting release the worker. The first reply after an idle period can still take longer than Windows speech. This does not change the microphone or the 12-second hands-free follow-up window.

Kokoro is optional. It uses an independently installed pack on the owner's PC. The app does not download models. Cloning this repository or installing the preview does not supply neural voices. See [local components and checks](NeuralSpeech.md).

## Phase 22.4 expressive speech

Open **Main chat > Personalize** in the 2.2.4 preview. Choose an installed English Windows voice or leave System default selected. Unmute Jarvis and select **Preview voice** to listen. The choice stays on this PC and can be reset to System default.

Cinematic uses a measured pace and occasional dry humor. Direct is brisk and concise. Warm leaves more space between phrases. Jarvis uses wording in the conversation to slow down on setbacks and acknowledge successes. The on-screen answer stays complete. Spoken replies focus on one sentence and skip code blocks and link destinations. No additional voice model is required.

## Phase 22.3 voice conversations

In the 2.2.3 Windows preview, enable hands-free mode in Main chat for this session. After a reply, ask the next question within 12 seconds. If you want to change direction while Jarvis is talking, say **Hey Jarvis, wait** or **Hey Jarvis, hold on**. When you see **Listening for follow-up**, ask your new question without repeating the wake phrase. This cancels the previous turn. It does not resume the old reply.

**Hey Jarvis, stop** ends the turn. **Hey Jarvis, stop listening** disables the microphone. Hold F8 to interrupt and dictate a draft for review. The assistant still requires an explicit wake phrase to interrupt hands-free while busy.

## Phase 22.2 project progress

In Main chat, ask **Status of Counter?** using the exact project name. Inside a project, ask **Project status**. When a build record exists, Jarvis reads its current state directly, even while the model is busy. Open Activity in the project for the full checks and review controls.

## Phase 22 hybrid routing (development preview)

See the [Phase 22.1 laptop benchmarks and local startup instructions](LocalBenchmarks.md).

Ollama remains the default. If you already run [Colibri](https://github.com/JustVugg/colibri) with a local chat model, open **Main chat > Models > Check Colibri**. Review the model and choose **Test and enable Colibri**. Use only a trusted server at `127.0.0.1:8000`. Local server metadata cannot prove who operates it. Jarvis never installs Colibri or fetches a model through this option.

The sample planning and coding exercises qualify tasks separately. Supported planning, research and complex code requests may include private project content. Quick replies and ordinary chat stay on Ollama. Use **Disable Colibri** to stop new requests or quit Jarvis to clear approval. Closing to the tray keeps the session running. Stop any current task separately.

The 2.2.0 preview is a separate local build. The 2.1.2 distribution instructions below still apply to that earlier release.

## Invite-only Windows distribution

**Phase 21.2 · 2.1.2 private preview.** The packaged Windows app opens a setup wizard for a new profile. Existing profiles keep their preferences. Use **Check setup and models** in the tray menu to revisit tools and models. See the [tester guide](Friends.md).

**The friends installer now requires a separate Electron ZIP.** Each recipient obtains `electron-v45.8.2-win32-x64.zip` from the [official Electron release](https://github.com/electron/electron/releases/tag/v45.8.2) and leaves it zipped beside the installer. The installer validates it locally. Never send an Electron ZIP, ffmpeg.dll, an installed folder, win-unpacked, the full release directory or an older installer.

Keep this build private pending approval. Live prerequisite downloads remain untested. See the [redistribution review](Redistribution.md).

### Owner distribution checklist

1. Use `npm.cmd run release` for the [app-only package](Architecture.md#phase-212-app-only-distribution). Direct electron-builder builds can include the runtime and must stay local. Keep development files, test profiles and installer output out of Git.
2. Review the four files in `release/phase212/invite-2.1.2`. Review third-party redistribution terms and remaining source exposure before releasing a build. The unsigned app includes readable Python, tracker scripts and minified JavaScript. The repository stays private, but recipients can inspect installed files.
3. After approval, create a new unshared folder in My Drive. Avoid inherited access from shared folders. Keep **General access** set to **Restricted**. Upload only the four reviewed files. Invite each approved Google account as a **Viewer** with download access. See [Google Drive sharing](https://support.google.com/drive/answer/2494822).
4. Verify the access list and communicate the installer checksum independently. Remove individual access to stop future downloads. Copies already downloaded cannot be recalled. No GitHub access is needed.

### What the wizard checks

The wizard shows the CPU, graphics, RAM and profile-drive space. RAM and space guide the model suggestion. Each installation or model download requires confirmation. Tool download sizes depend on the current provider release. Chat can be tested locally. Microphone input requires the x64 Visual C++ runtime. Without WinGet, setup offers official installation pages after confirmation. Text entry, spoken replies and sign-in startup remain available independently. The wizard does not sign in to Drive, collect tester profiles or publish files.

## Windows 2.0.0 release

The local Phase 20 build is in `release/phase20`. To try it without installing, quit Jarvis from the tray and launch `win-unpacked/MyJarvis.exe` with a separate `--user-data-dir` for a disposable profile. A normal launch can migrate existing data. Back up the closed profile and project folders before upgrading. See [release and recovery](Architecture.md#phase-20-release).

Both windows use a dark theme with a silver idle ring, audio feedback and system reduced motion. Press Ctrl+Alt+J for the floating assistant.

### Everyday use

Launch **MyJarvis** from the Start menu. Start Ollama before sending messages. The app routes simple greetings to Qwen 3.5 2B and uses local Qwen 3.5 4B for chat, Qwen 2.5 Coder 7B through OpenCode for coding, and bundled Whisper for English dictation. Hold F8 while the window is focused, review the text, then press Enter.

To try the job tracker, open **Plan**, choose **Job application tracker**, select a folder and review the blueprint. Approve the plan, inspect the six documents, then choose **Start development**. Open **Activity** to follow checks and launch **Open prototype**. **Approve and apply** is a separate decision.

The Windows build targets this PC. See [build and recovery instructions](Architecture.md#phase-7-windows-release), [milestones](Phases.md) and [test results](Memory.md).

## Jarvis 2.0 development

Phase 8.1 adds local model routing. Run npm start from the working tree or open the separate Windows preview. Choose Models in the footer to compare eligible Ollama models. Earlier preview instructions below document individual milestones.

Phase 8.2 supports staged static web projects. Choose a dedicated folder containing only project sources you want the local models to see. In a custom plan, specify relative HTML, CSS and JavaScript filenames and the desired changes. After approval and Start development, inspect the original and proposed files and build evidence in Activity. Checked means the temporary build passed. HTML projects also support the review flow below.

Phase 8.3 checks HTML pages at startup in headless Chrome. Open **Activity** to compare failed attempts and inspect browser evidence. A file gets up to two repairs across its checks. If both fail, Jarvis stops and retains the proposals for review. Source-only projects skip Chrome. A successful repair may offer **Save project lesson**. Review the text before saving it for future coding in that project. Use **Forget lesson** to stop reuse.

### Trying a custom web prototype

In Plan, describe the app and let Jarvis choose the files, or put one explicit assignment such as `@file index.html` on its own line in scope. In checks, you can include up to 20 browser steps, each on a separate line. Use element IDs and sample values. For example, a note app could use these steps.

```text
@browser fill #note Buy milk
@browser click #save
@browser reload
@browser contains #notes Buy milk
```

After the checks pass, choose **Activity → Open prototype**. Chrome opens a dedicated local profile for the project. Test data from the automated checks stays separate. Preview data persists between launches and revisions. Use synthetic data during review. **Approve and apply** writes a separate version folder in the project. Later approved revisions can produce a new version automatically after verification. A conflict stops application. The original source and previous versions remain in place.

Run `node release-tests/expense.mjs` for the live expense acceptance exercise using Ollama, OpenCode and Chrome. It creates a disposable test project under the ignored .test-run directory and simulates owner approval there only. No generated tracker source is bundled.

### Following a delegated build

For custom web projects, the lead orders the work and assigns each file to an Interface, Application or Integration manager. Jarvis uses role-specific OpenCode calls on the local model queue. Specialists work one at a time to limit memory pressure. Activity shows file prerequisites, checked inputs, attempts and escalation reasons. You can let the planner choose or put explicit assignments in scope.

```text
@file index.html
@file styles.css after index.html
@file app.js after index.html, styles.css
```

When you specify any dependencies, list all needed edges. Lines without an after clause then start with no prerequisites. The lead rejects cycles and missing references before coding. Limits per custom revision are eight planning attempts, eight files, three dispatches per file and 500,000 UTF-8 bytes across generated proposals. A failed or interrupted dispatch consumes a slot. If a limit stops a run, review Activity before approving a revised plan. The live test `node release-tests/team.mjs` builds a counter in a disposable folder using local OpenCode and checks the result in Chrome.

### Creating and using a skill

1. Open **Skills** in the footer of Main chat or a project. Enter a command name such as `proofread`.
2. Describe what you want and choose **Draft with Jarvis**. Ask for refinements or edit the result. Choose **Save inactive version**. Alternatively, paste a public GitHub file URL such as `https://github.com/OWNER/REPO/blob/main/path/SKILL.md` and choose **Import for review**.
3. Inspect the instructions and requested access. Choose **Test in isolation** to try the version on synthetic text with local Ollama. A test reply shows how the model responded to one input. Review the content yourself before checking the approval box and choosing **Approve and activate**.
4. Send a message such as `/proofread Please review this sentence.` in that same chat. The default gives the skill only the text after the command. The optional permission adds excerpts from up to four recent messages in this chat.
5. Reopen **Skills** to revoke access. Reimporting or saving under an existing name creates an inactive version. Select an earlier version and review its permissions to switch back.

Skills produce text only. The importer reads one public Markdown file up to 12,000 UTF-8 bytes. It never loads dependencies or linked files. Skills requiring tools, accounts or shell access cannot perform those actions. Imported versions and their approvals are local to this PC. Revocation stops use and keeps version history and earlier chat replies.

### Offline storage and optional sync

Jarvis works offline without cloud accounts. Review a suggested fact in Main chat and choose **Save fact** to keep it in SQLite. Open **Storage** in the footer to manage sharing.

- **Queue for Supabase** selects a fact and future edits. **Stop sharing** keeps the local fact and queues removal of the cloud text. **Forget** removes the local fact and queues removal if shared. Other facts remain saved. Earlier messages remain readable but leave automatic recall and search across chats to avoid resurfacing old wording.
- **Select file** queues a snapshot for Google Drive after you confirm the path and size. Later file edits stay local. **Remove snapshot** cancels an unsent copy or queues a move to Drive Trash.
- **Sync now** shows destinations before sending anything. After working offline, reconnect and sync again. If the local and remote memories differ, review both versions. Keep local to queue a conditional replacement or accept the cloud version to change the local fact.

The preview takes temporary user sessions through **Storage → Connect a temporary session**. Supabase requires the [database setup](supabase.sql) in your own project, a project reference, publishable key and a signed-in user's short-lived access token. Drive uses a user access token with the drive.file scope. Enter credentials only in the app. Never provide passwords, refresh tokens or service keys. Connection checks contact the provider. Disconnect or quit to discard the sessions. Each provider is bound to its first sync destination on this profile. Google sign-in through Connections also supports linking Drive to Storage.

Jarvis caps selected fact text at 256 KiB and snapshots at 20 MiB total, 2 MiB each. These are app limits. Check your provider dashboards for actual usage and billing. Cloud setup and live transfers have not been verified against personal accounts.

### Account connections

Open **Main chat → Connections**. Choose a provider, enter your registered OAuth client ID and select the operations you want. No provider credentials ship with the app. Check the app name in your browser before approving access. Back in Jarvis, verify the signed-in account and choose **Allow 15 minutes** or **Save access on this PC**.

| Provider | Registration and supported operations |
|---|---|
| GitHub | Enable [device flow](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps#device-flow) for your OAuth app. Enter the code at github.com/login/device and return to Jarvis. The app requests read:user and lists accessible repositories or assigned issues. No private repo scope or writes are requested. |
| Google | Use a [desktop OAuth client](https://developers.google.com/identity/protocols/oauth2/native-app) and enable the corresponding APIs. Select the Gmail unread count, upcoming primary calendar events, app-accessible Drive file names or linking Drive for snapshot sync. Use the desktop client secret field if your registration requires it. |
| LinkedIn | Requires [native PKCE approval](https://learn.microsoft.com/en-us/linkedin/shared/authentication/authorization-code-flow-native) and [OpenID Connect](https://learn.microsoft.com/en-us/linkedin/consumer/integrations/self-serve/sign-in-with-linkedin-v2). Only the signed-in member's basic profile is supported. No scraping, edits, messages or applications. |

Choose an operation in the account panel to fetch results. For Drive sync, choose **Use Drive for confirmed Storage sync** and then review the queue in Storage. Linking alone sends no snapshots. The older manual Storage sessions can be disconnected in Storage.

**Revoke** removes an individual local permission. **Disconnect** removes that account's local grant and saved access token. Remove provider-side consent in the provider's settings if needed. To expand permissions or renew expired access, disconnect and sign in again. Saved access uses Windows Credential Manager and lasts only as long as the token. Jarvis does not store refresh tokens. Temporary access also ends when the desktop app exits.

To reproduce the separate build after npm run build, run the following in PowerShell.

```powershell
node_modules/.bin/electron-builder.cmd --win dir --x64 --publish never --config.directories.output=release/phase12 --config.extraMetadata.version=0.7.0
$env:MYJARVIS_TEST_EXE=(Resolve-Path 'release/phase12/win-unpacked/MyJarvis.exe').Path
npm.cmd run test:installed
node --test release-tests/skills.mjs
node --test release-tests/storage.mjs
node --test release-tests/connections.mjs
```

## Phase 13 preview

Open release/phase13/win-unpacked/MyJarvis.exe after closing other MyJarvis windows. Start Ollama. Type a follow-up while Jarvis answers. Press Stop to interrupt or hold F8 to dictate, then review and send. Mute silences speech while text continues.

Choose Research or ask for the latest news. Review the exact search before sending it. For a comparison without a search engine, paste up to five public HTTPS links into the request. Reports include numbered sources with copyable addresses and list unreadable pages separately. Check important claims yourself.

## Phase 14 desktop preview

Close other MyJarvis windows and open release/phase14/win-unpacked/MyJarvis.exe. In Main chat choose **Desktop → Scan windows**. Choose visible, restored windows for the left or right half of your primary display. Observe previews the layout. Assist requests permission for each move. Autonomous requests permission for the whole selection.

Use **Pause**, **Resume**, **Take over** or **Emergency stop**. Ctrl + Alt + Shift + J stops desktop moves even when Jarvis lacks focus. Closing the panel drops remaining moves. Completed moves stay in place. This preview does not type, click, submit forms or change your Windows settings.

## Phase 15 Windows preview

Close older builds first. Open release/phase15/win-unpacked/MyJarvis.exe. Press **Ctrl + Alt + J** to summon or hide the floating chat. Choose **Full app** to expand it. Closing the window hides it. Click the tray icon to reopen or right-click it and choose **Quit MyJarvis** to exit.

To use this build at sign-in, choose **Start this build in tray at sign-in** from its tray menu and confirm the executable path. Keep the build in place. Turn this off before moving or removing the build to restore the previous MyJarvis startup link.

### Compare local chat speed

Optionally download Qwen 3.5 2B with `ollama pull qwen3.5:2b` in PowerShell. Check `ollama list` for both qwen3.5:2b and qwen3.5:4b. Plug in the laptop and finish other heavy tasks. Choose **Models → Compare 2B and 4B**. Each model gets a warm-up and three timed answers to the same arithmetic prompt. Compare median total milliseconds among models scoring 3/3. This is a short speed check. Try more realistic prompts before choosing a model for daily use. **Run benchmarks** tests all eligible local models across tasks and updates routing history.

## Phase 15.1 routing preview

Quit any running MyJarvis copy from its tray menu, then launch release/phase151/win-unpacked/MyJarvis.exe. Open **Models** after a request for the most recent task, selected model and elapsed time. Try “Hello Jarvis”, “Draft a follow-up email”, “Review my code” and “14:40 plus 45 minutes”. The last example runs locally without inference. Typed and dictated messages follow the same rules.

## Phase 16 local routines

Quit the previous build from its tray menu and open release/phase16/win-unpacked/MyJarvis.exe. In **Main chat → Routines**, enter a name and pick a reminder or a project summary. Choose once, daily or weekdays, set the local time, choose a missed-run policy and select **Approve routine**. The summary counts development runs by status. No model or online account is required.

- **Ask** keeps a missed occurrence here for Run now or Skip this run.
- **Catch up** produces one result for the missed period.
- **Skip** discards overdue work and records the skip.

Keep Jarvis running in the tray. After sleep or a full quit it checks overdue routines on resume or next launch. Pausing intentionally skips elapsed occurrences. Edit replaces the previous result and any pending choice. Delete removes the routine and its result.

The Routines count shows unread results and decisions. Optional silent Windows alerts contain no reminder text. Allow them in Windows, enable the per-routine alert and check **Notifications and quiet hours**. By default, alerts are quiet from 22:00 to 07:00. In-app results are still available.

## Phase 17 local voice preview

Quit the previous copy from its tray menu. Open release/phase17/win-unpacked/MyJarvis.exe. F8 still produces an editable draft. To opt in, open **Main chat → F8 · Mic → Enable Hey Jarvis for this session**. Leave the composer empty and close dialogs. Say **Hey Jarvis, what is the capital of France?** Pause briefly at the end. After the reply, ask a follow-up within 12 seconds. After timeout, use the wake phrase again.

- Say **Hey Jarvis, stop** to interrupt a reply, or use Stop or F8.
- Say **Hey Jarvis, stop listening** to disable the mic. The tray menu and microphone settings also offer **Disable microphone**. This persists after restart. Muting output alone leaves input enabled.
- Hands-free mode continues in the tray and ends on restart, Windows lock, suspend or leaving Main chat. The tray tooltip indicates wake mode. A typed draft pauses wake capture.
- Anyone nearby can trigger this mode. Nearby speech is processed locally. Successful requests are stored in Main chat, where they may use personal context. Audio is not saved. Web searches still require approval. For sensitive conversations, disable the microphone.

## Phase 18 personalization preview

Quit the previous build from its tray menu and open release/phase18/win-unpacked/MyJarvis.exe. In **Main chat → Personalize**, choose Cinematic, Direct or Warm. The style guides local chat replies. Jarvis uses serious prompts for signs of distress and more direct advice for technical decisions.

For an optional supervised visit, select push-to-talk in microphone settings first. With your friend present, enter their name. Have them read and accept the consent notice, record “Hey Jarvis, nice to meet you” twice and select **Save friend**. Greeting only is the default. You can change access or remove a friend in the same panel.

Choose **Start supervised visit**. Have the friend consent to a local check and say the phrase again. A match greets them by name. Optional local Q&A is available for five minutes, one spoken question at a time. The visit does not use your chat history, tools or accounts. Select **End visit** when done.

Stay with your friend. Voice comparisons can be wrong or fooled by playback. Anyone at the keyboard can exit the panel. Ordinary hands-free Main chat still uses owner context, so keep it off around guests. This feature does not secure an unlocked PC.
