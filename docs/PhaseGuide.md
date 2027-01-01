# How MyJarvis grew

[Back to MyJarvis](../README.md) · [Original delivery plan](Phases.md) · [Test evidence](Memory.md)

The first question was whether one laptop could run a useful assistant. The next was whether that assistant could build something without risking the owner's work. The job application tracker became the first end-to-end test. Later phases added more project types, voice, permissions and a Windows installer.

This is a reader’s guide to the milestones. The [delivery plan](Phases.md) keeps the original requirements and exit checks. The [verification log](Memory.md) records what actually ran, including failures and follow-up work.

| If you’re interested in… | Start here |
| --- | --- |
| Local chat, project boundaries and approvals | [1–7 · The first working prototype](#the-first-working-prototype) |
| Development agents, skills and accounts | [8–12 · Building beyond the tracker](#building-beyond-the-tracker) |
| Research, desktop controls and voice | [13–20 · Everyday Windows use](#everyday-windows-use) |
| Setup and private sharing | [21–21.2 · A guided install](#a-guided-install) |
| Model comparisons, speech and responsiveness | [22 onward · Faster local conversations](#faster-local-conversations) |

## The first working prototype

![A fresh Main chat in the current desktop app](images/main.png)

*The current interface still starts with the original choice of typing or dictating.*

| Phase | What changed | How to tell it works |
| --- | --- | --- |
| **1** | **Local feasibility.** Compare chat, coding and planning models on one PC. Test an OpenCode edit within a dedicated folder. | Check memory as well as speed. The 30B trial left very little free RAM, so large planning runs stayed optional. Test that outside reads and writes are blocked. |
| **2** | **Desktop chat.** Add typing, dictation, spoken replies and mute. | Restart to recover a chat. If Ollama is unavailable, keep the unsent draft. |
| **3** | **Projects and memory.** Give Main chat cross-project search while keeping each project’s history separate. | Search two projects from Main, repeat inside one project, then edit or forget a saved fact. |
| **4** | **Approval before coding.** Review a handoff and generate six planning documents. | Approving the blueprint leaves coding blocked until **Start development**. A proposed change can enter the plan, wait for later or be discarded. |
| **5** | **Managed work.** Stage proposals separately, record checks and limit repair attempts. | After two failed repairs, inspect both attempts. Recovery must preserve the last working version and the owner’s edits. |
| **6** | **Job application tracker.** Use a reviewed preset to exercise planning, preview and acceptance. | Add a job, change its status, reschedule a reminder and reopen the app. Review the first prototype before applying it. |
| **7** | **First Windows package.** Test the whole journey outside the development environment. | Verify installation, shutdown, speech, recovery and saved tracker data on Windows. |

**Why a preset first?** Fixed tracker files made it possible to check whether the approval and recovery process worked. Generating a different application from a brief was a separate challenge.

## Building beyond the tracker

![Project blueprint showing a local tracker and explicit exclusions](images/plan.png)

*The blueprint separates the goal from the work Jarvis must leave out. In this example it can track applications without submitting them.*

| Phase | What changed | What to inspect |
| --- | --- | --- |
| **8.1** | **Choose a local model.** Discover installed models and compare them by task. | Check available memory, saved results, cancellation and fallback if a model fails. |
| **8.2** | **Custom web projects.** Use OpenCode to propose new files and modify existing HTML, CSS and JavaScript in a staging area. | Compare the original and proposed files. Verify that the work stays inside the approved project. |
| **8.3** | **Debug and learn.** Add browser checks, bounded repairs and optional project lessons. | Inspect failed checks in Activity. Save a useful lesson only after reviewing it. |
| **8.4** | **A second app.** Start an expense tracker from an empty folder without the job tracker preset. | Test entry, reload and review in the browser. Check that local edits survive. |
| **9** | **Coordinate agents.** Break work into dependent tasks, choose managers and assign temporary specialists. | Activity shows task order, handoffs, attempts and budgets. A blocked file returns to the owner. |
| **10** | **Reusable skills.** Draft instructions or import a public Markdown file. | Test an inactive version on sample text, approve permissions and revoke access. Skills here produce text only. |
| **11** | **Selective storage.** Keep local data in SQLite and queue chosen facts or file snapshots for optional sync. | Review what leaves the PC. Exercise conflicts, quota limits and removal with simulated providers. |
| **12** | **Account permissions.** Connect specific GitHub, Google and LinkedIn operations. | Test temporary grants, revocation and disconnection with simulations. LinkedIn is limited to the signed-in profile. |

**Where the boundary sits.** A successful simulated sync or sign-in checks the app’s behavior. Live provider approval, credentials and permissions are still needed for a real account. See [storage and connections](PreviewReference.md#offline-storage-and-optional-sync).

## Everyday Windows use

<img align="right" width="275" src="images/float.png" alt="Compact Jarvis window showing a sample project question">

**13 · Research.** Review a search or a list of public pages before sending it. A comparison should cite readable sources and tell you which pages failed.

**14 · Desktop control.** Preview selected window positions, approve each move or approve a whole layout. Take over or press **Ctrl + Alt + Shift + J** to stop. This phase covers window positioning only.

**15 · Windows presence.** Summon the compact assistant with **Ctrl + Alt + J**. Hide it, return to the full window or quit from the tray. Starting at sign-in is optional.

<br clear="right">

| Phase | What changed | What to try |
| --- | --- | --- |
| **15.1** | **Routing from measurements.** Use task results and available RAM when choosing a model. | Compare a greeting, a writing task and a time calculation in Models. Simple arithmetic can bypass inference. |
| **16** | **Local schedules.** Approve reminders and project summaries with quiet hours. | Choose Ask, Catch up or Skip for missed runs. A fully closed app cannot run a local schedule. |
| **17** | **Hands-free conversation.** Add an opt-in wake phrase, follow-up window and interruption controls. | Test the timeout and persistent microphone disablement. Phase 22.7 later adds a stricter option. |
| **18** | **Personalization.** Adapt replies and support supervised guest greetings with consent. | Remove a guest profile and verify access ends. A voice match cannot authorize sensitive actions. |
| **19** | **Dark desktop design.** Use a silver ring at rest and a waveform during conversation. | Check the full and floating windows with keyboard navigation, display scaling and reduced motion. |
| **20** | **Windows 2.0 release.** Package the desktop experience and exercise upgrades in isolation. | Check migration, crash recovery, stored conversations and the path from an idea to a browser preview. |

## A guided install

| Phase | Problem | Response |
| --- | --- | --- |
| **21** | A fresh PC may lack models or development tools. | Show a setup wizard, inspect hardware, request permission for downloads and preserve existing profiles. |
| **21.1** | A clean Windows test exposed missing Visual C++ and WinGet. | Keep text usable, explain missing prerequisites and allow a retry. Verify install and uninstall offline. |
| **21.2** | Bundling the Electron runtime raised redistribution questions around FFmpeg. | Separate the invitation package from the runtime. Verify the recipient’s original ZIP and reject missing or altered archives. |

**Sharing remains restricted.** Offline Windows checks did not validate every live download. The personal 2.2.9 installer is separate from the 2.1.2 invitation package. Read the [tester instructions](Friends.md) and [redistribution review](Redistribution.md).

## Faster local conversations

| Phase | What changed | Evidence or limit |
| --- | --- | --- |
| **22** | **Colibri alongside Ollama.** Qualify local engines separately for chat, planning and code. | Ollama remains the default. Colibri requires session approval and can fall back to Ollama. |
| **22.1** | **Live model comparison.** Reuse existing local model weights and time 45 responses across five engine and model pairs. | Ollama 4B had the fastest correct planning median in this trial. See [laptop measurements](LocalBenchmarks.md). |
| **22.2** | **Development workloads.** Exercise a counter and an expense tracker, reduce repeated generation and answer project status directly. | Inspect the browser results and compare a status lookup with a model-generated answer. |
| **22.3** | **Conversation timing.** Improve speech detection, interruptions and follow-up handling. | Measure the whole turn separately from synthesis. Stopping a reply should cancel queued speech. |
| **22.4** | **Expressive delivery.** Adjust Windows voice pacing and pauses for different situations. | Compare previews, verify mute and keep code and raw links out of speech. |
| **22.5** | **Offline neural speech.** Add optional Kokoro voices, including George and Fable. | Test local playback and Windows fallback. Voice assets stay outside the repository and installer. |
| **22.6** | **Reuse the speech engine.** Keep Kokoro ready during short exchanges. | Release it after 30 idle seconds or when memory is low. This does not grant microphone access. |
| **22.7** | **Manual wake.** Remember the choice to require “Hey Jarvis” on every hands-free turn. | The owner confirmed prefixed replies and ignored unprefixed follow-ups. Windows startup stays a separate choice. |
| **Fable pacing** | **Listening comparison.** Increase Fable’s requested rate by 8% within the speed cap and shorten long quiet gaps by a quarter. | The owner chose the second sample. George’s timing stayed unchanged. |
| **Build 2.2.9** | **Pronunciation and playback.** Add dictionary coverage, queue up to three short sentences and align hands-free text with playback. | The owner heard “passed” and the complete three-sentence example. Cold starts and unfamiliar words can still cause trouble. See [speech checks](NeuralSpeech.md). |

The pacing change is recorded by name because the original plan does not assign it a separate phase number. All screenshots show the current preview with sample data.

## 2.3.0 Main conversations

Use **New chat** to start another conversation in Main. Switch back through the chat selector or a search result. Each conversation keeps its draft across restarts. This release still uses a manual installer.

## **23** Local performance and speech

Fable can get ready as listening begins. Jarvis checks for drafts without loading the conversation. Open **Models** after a chat to see how long the first text and speech signal took after submission. See the [six-request comparison](LocalBenchmarks.md).

## **23.1** Quicker hands-free replies

Jarvis can load 4B as listening starts and keep Fable ready between questions for up to five minutes when memory allows. **Models** shows five recent timings, including recognition for hands-free chat. The wake phrase remains required in strict mode.

## **23.2** Less waiting after speech

Jarvis starts local recognition during a pause in longer requests. It waits for the usual silence limit before using the result. Resuming speech cancels the early transcript. See [the timing and hesitation tests](LocalBenchmarks.md).

## **23.3** Keeping conversation ready

Jarvis checks local memory while listening and renews 4B near expiry. Under memory pressure it can release the idle model. Turning off hands-free mode stops renewals and lets Ollama expire the model normally.

## **23.4** Preparing for chat after standby

An unlock can prepare local speech and chat after an interrupted hands-free session. The microphone waits for your explicit choice. A disabled microphone stays off.

## **24** Optional NOCA Lite inspections

The Windows desktop tool can also inspect an isolated workspace through NOCA Lite. Start with [the offline simulation](NOCA.md) to learn what each read permission includes. Live deployment is deferred.

## What remains open

- Measure cold speech startup on longer everyday conversations and investigate any repeatable mid-sentence stops.
- Verify real account workflows and online setup separately before relying on them.
- Keep mobile, cloud scheduling, multi-PC sync, cloud inference and self-updates for future scope review.

[Return to the README](../README.md) · [Read the latest handoff](Memory.md)
