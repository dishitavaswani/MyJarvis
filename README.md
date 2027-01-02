# MyJarvis

A Windows assistant that runs local AI models on your PC. Talk to Jarvis, pick up an earlier project, or turn a rough idea into a web prototype you can try in your browser.

**Windows 11 x64** · **Personal preview 2.4.0** · **Private preview**

[Get started](#get-started) · [Voice flow](#from-hey-jarvis-to-fable) · [Architecture](#how-jarvis-works) · [Model selection](#how-jarvis-chooses-a-model) · [How Jarvis builds](#from-idea-to-working-prototype) · [Build a tracker](#build-a-job-tracker) · [Voice controls](#talk-to-jarvis) · [Explore every phase](docs/PhaseGuide.md)

![MyJarvis main window with the silver idle ring, chat selector, Plan button and message box](docs/images/main.png)

## Get started

| Where are you starting? | What to do |
| --- | --- |
| **Jarvis is already installed** | Start Ollama, open **MyJarvis** from Start and choose **Main chat**. Try “Help me plan a job tracker. Ask one question at a time.” |
| **You received a private invitation** | Follow the [invited tester guide](docs/Friends.md). The 2.1.2 installer needs a separate, verified Electron ZIP. Some features shown here came later. |
| **You have repository access** | Follow the [developer setup](#run-from-source). A source ZIP alone does not include the models or voice tools. |

For a quick check, ask **“What is 14:40 plus 45 minutes?”** Jarvis can calculate 15:25 locally. Then ask **“Write a friendly follow-up email after an interview.”** Open **Models** to see which model handled the request and how long it took.

## Start a new conversation

In the full desktop app, choose **Main chat → New chat**. A blank conversation opens without creating a project. Use the chat selector to reopen an earlier conversation by number and first message, or choose **Search** to jump to a specific message. Jarvis restores the last active Main conversation when you reopen the app.

Each conversation has its own draft and message history. New conversations still use your approved memories and can find project information. Messages from other Main conversations stay out of automatic context. The original Main conversation is #1.

## Talk to Jarvis

<img align="right" width="310" src="docs/images/float.png" alt="Floating Jarvis chat asking whether overdue follow-ups should appear first">

Press **Ctrl + Alt + J** to bring up the floating chat over your work. Choose **Full app** to return to the project tools.

- **Type** a message and press Enter.
- **Hold F8** with the app in focus to dictate. Review the draft before sending.
- **Hands-free** mode sends recognized questions straight to Main chat. Open **F8 · Mic** with an empty draft to choose a mode.
- **Personalize** lets you preview installed voices. Fable and George need the optional [offline voice pack](docs/NeuralSpeech.md).
- **Mute** silences replies. **Disable microphone** stops listening.

<br clear="right">

| Microphone choice | What happens after a reply? |
| --- | --- |
| **Listen when I open Jarvis** | Say “Hey Jarvis” before every request. Jarvis remembers this choice for manual launches. |
| **Enable Hey Jarvis for this session** | Ask a follow-up within 12 seconds without repeating the wake phrase. This replaces the remembered choice. |
| **Use push-to-talk only** | Hold F8 for each draft. This also clears the remembered wake preference. |

> **Closing the window leaves Jarvis in the tray.** Hands-free mode can still hear nearby speakers. Anyone nearby can use the wake phrase. Say “Hey Jarvis, stop listening” to disable the microphone, or choose **Quit MyJarvis** from the tray to exit. Windows sign-in startup is a separate setting.

## From Hey Jarvis to Fable

Say **“Hey Jarvis, what’s the capital of Japan?”** in one go. This example follows an ordinary chat question with **Listen when I open Jarvis** enabled, Fable selected and speech unmuted.

![Whisper transcribes speech locally. Jarvis checks for Hey Jarvis, then sends the question to a model running in Ollama. Main chat shows the full answer while Kokoro reads a short reply in Fable’s voice. Jarvis then waits for the next wake phrase.](docs/images/voice-flow.svg)

**After sleep or lock.** If hands-free listening was on, Jarvis can prepare local 4B and unmuted Fable after Windows unlocks. Open **Microphone settings** and choose **Listen when I open Jarvis** to resume strict wake. Unlocking alone never restarts listening.

**Coming back after a break.** While hands-free listening is on, Jarvis can keep the local 4B conversation model ready. If free RAM drops below 5 GiB, Jarvis asks Ollama to release its idle copy. After memory recovers, Jarvis can load it again. Your next answer may take longer during memory pressure. [See the idle tests](docs/LocalBenchmarks.md).

**Pausing mid-question.** For longer hands-free requests, Whisper can start during a pause. If you continue before the usual silence limit, Jarvis discards the early transcript and keeps listening. [See the pause tests](docs/LocalBenchmarks.md).

**Why the order matters.** Whisper transcribes nearby speech on your PC before Jarvis checks the first words. In this mode, asking “And France?” on its own gets no reply. Say “Hey Jarvis, what about France?” instead.

**Why the second reply can start sooner.** Jarvis can prepare Kokoro while the model writes the answer and keep it ready for up to five idle minutes in hands-free mode or 30 seconds otherwise. Fable reads up to three short sentences. If Kokoro is unavailable, Jarvis can use a Windows voice. [Read about local speech and timing](docs/NeuralSpeech.md).

## How Jarvis works

Jarvis coordinates the work. Ollama and Colibri run local models. OpenCode uses the selected model to propose code. Follow the arrows down to see how a request reaches an engine, or look right to see what Jarvis remembers between sessions.

![Jarvis routes chats directly and approved builds through specialist agents and OpenCode to Ollama or Colibri. Four local SQLite databases store chat and build history, preferences, benchmark results and routines.](docs/images/architecture.svg)

**Ask a question.** The router checks the task, available memory and local benchmarks. Ordinary chat goes directly to Ollama. Colibri can handle eligible planning, research and coding tasks after you enable it for the session. If Colibri fails, Jarvis can retry once with Ollama.

**Request a build.** The coordinator orders the files. Each manager selects a specialist role for a ready file. These roles use the same local model infrastructure. OpenCode returns a proposal to Jarvis, which checks it in a separate folder before you review the prototype.

**Save your work.** Jarvis manages the four databases shown above. The job tracker has its own `applications.sqlite` for your applications. Optional sync sends only selected facts to Supabase or confirmed file snapshots to Google Drive. [Explore the technical architecture](docs/Architecture.md).

## How Jarvis chooses a model

“Plan a weekend trip” and “Design the architecture for a booking app” both ask for a plan. Jarvis treats the first as ordinary planning and the second as deep planning. That changes which models it considers. Simple calculations and supported project status lookups can skip the model entirely.

![Model selection starts with task complexity. A qualified Colibri session gets priority for eligible work. Otherwise Jarvis filters Ollama models by memory, context and failed tests, then ranks them by task fit, reliability and latency.](docs/images/model-routing.svg)

**Why a smaller model can win.** Suppose you ask for a system design with 8 GiB of RAM free and no model loaded. The preferred 30B model won't fit. With Colibri off, Jarvis can choose 4B if it fits and passes the other checks. The 2B model is reserved for quick requests, even if it won a speed comparison.

<details>
<summary>See the memory and benchmark rules</summary>

- **Task complexity.** Jarvis uses the request type and wording. Architecture and dependency graphs count as deep planning. Code repairs, files with prerequisites and long coding requests can qualify for Colibri.
- **Colibri.** Enable it for the session and pass the relevant task test with a smoothed time of at most 60 seconds. Jarvis requires at least 4 GiB of free RAM and a context window of 4,096 tokens for planning or 8,192 for code.
- **Ollama.** Jarvis reserves 3 GiB and estimates the additional memory needed as 1.18 times the model size minus memory already occupied by that model, with a minimum of zero additional memory. It checks context size when reported. Models of 12 GiB or more are restricted to deep planning.
- **Benchmarks.** A failed task test excludes that model for the task. Among eligible models, a good task match and a history of successful answers can outweigh a faster response. Jarvis tests unfamiliar models with no recorded result before sending the real task.

Open **Models → Run benchmarks** to refresh measurements. After a request, check **Models** for the selected model, task and elapsed time. Expand **Recent chat timings** for the last five model requests. Recognition shows the remaining wait after silence detection. It excludes work Whisper finished while you were pausing. First text and speech start are both measured from chat submission, so their times overlap. See [laptop benchmark results](docs/LocalBenchmarks.md) and the [routing code](core/models.ts).

</details>

## From idea to working prototype

> “Build me an expense tracker. I want to enter a purchase, see the total and keep my entries when I reopen it.”

### 1. You decide when coding starts

```mermaid
flowchart LR
    idea["Plan with Jarvis"] --> approve["Approve the plan"]
    approve --> start["Start development"]
    classDef owner fill:#183c32,stroke:#86d5b3,color:#f2fff9
    class approve,start owner
```

For a custom web app, choose a project folder and refine the blueprint together. **Approve plan** creates the documents. Review all six documents before you choose **Start development** to authorize coding.

### 2. Jarvis assigns one ready file at a time

```mermaid
flowchart TD
    lead["Jarvis picks the next file"] -->|package.json| deps["Integration manager"]
    lead -->|HTML or CSS| ui["Interface manager"]
    lead -->|JavaScript| app["Application manager"]
    deps --> packages["Dependencies"]
    ui --> layout["Markup or styling"]
    app --> logic["Browser logic"]
    packages --> code["OpenCode drafts the file"]
    layout --> code
    logic --> code
    code --> check["Jarvis checks the file"]
    classDef manager fill:#27272a,stroke:#a1a1aa,color:#fafafa
    classDef specialist fill:#342b40,stroke:#d0b4ea,color:#faf5ff
    class deps,ui,app manager
    class packages,layout,logic specialist
```

The purple boxes are specialist roles. Jarvis repeats this step for each file, passing along checked work as it becomes available. Managers can add instructions for currency handling or accessibility.

**Follow one task.** The markup specialist gives the expense field an ID. Jarvis passes that ID to the styling and browser logic specialists. One makes the field readable. The other reads its value and updates the total.

### 3. Jarvis tests the build and you try it

After the file checks, Jarvis builds the app in a separate folder. A browser check can enter a sample purchase and verify the total.

```mermaid
flowchart TD
    checks{"Checks pass?"} -->|Yes| preview["Open prototype"]
    preview --> apply["Approve and apply"]
    checks -->|No| repair{"Repairs left?"}
    repair -->|Yes| retry["Specialist fixes file"]
    retry --> checks
    repair -->|No| pause["Restore safe copy<br/>Pause for review"]
    classDef owner fill:#183c32,stroke:#86d5b3,color:#f2fff9
    classDef review fill:#44321d,stroke:#edbd76,color:#fff4dd
    class preview,apply owner
    class repair,retry,pause review
```

Jarvis allows **two repairs per file**. Open **Activity** to inspect assignments, changes and test results. You decide whether to apply the first working prototype. [See how delegation works](docs/Architecture.md#phase-9-delegation).

## Build a job tracker

For a first run, try the built-in tracker. It uses a reviewed set of files and its own browser walkthrough. You still control when development starts and when the first prototype is applied.

> “I keep losing track of applications. Show me what’s overdue and let me reschedule a follow-up without opening each job.”

Start in **Main chat** to work out the details. Main chat can search across projects. Each project chat keeps its own history. Review the summary before bringing a conversation into a project.

![The tracker blueprint showing its goal, scope, exclusions and local architecture before approval](docs/images/plan.png)

1. **Choose the project.** Open **Plan → Job application tracker**, choose a dedicated folder and review the blueprint. For your own idea, try **Draft from chat**.
2. **Approve the plan.** Jarvis prepares six project documents. Read them and change anything that looks wrong. Coding waits for **Start development**.
3. **Watch the work.** Open **Activity** to inspect assignments, proposed changes, checks and failed attempts. If two repairs fail, Jarvis pauses for review.
4. **Try the result.** Choose **Open prototype**. Add a sample job, mark it applied, set a follow-up for today and reschedule it. Reopen the tracker to check that the new date survived.
5. **Decide what to keep.** Choose **Approve and apply** after reviewing the first prototype. Later verified changes can apply automatically within scope. Overlapping edits pause the update.

The tracker records your applications locally. It does not submit them. See the [custom web project examples](docs/PreviewReference.md#trying-a-custom-web-prototype) for other builds.

## What else can I try?

| I want to… | Open | What to expect |
| --- | --- | --- |
| Compare two articles | **Research** | Paste public HTTPS links, review the request and compare cited results. Unreadable pages are listed separately. |
| Reuse a writing instruction | **Skills** | Draft a text skill or import public Markdown. Inspect its permissions, test it and activate the version you trust. |
| Get a weekday reminder | **Routines** | Pick a time and decide whether missed runs should catch up, skip or ask. Local routines need Jarvis running. |
| Arrange two windows | **Desktop** | Preview the layout and approve moves. **Ctrl + Alt + Shift + J** stops desktop moves. This Windows permission only covers layout. |
| Inspect an isolated workspace | **Desktop → Inspect an isolated desktop** | Start with **Run simulation**. [NOCA Lite](docs/NOCA.md) can read window and browser session counts and the working directory. |
| Save a task or finish checklist items | **Desktop → Inspect an isolated desktop → Local board tasks** | Describe a task, select **Plan task**, edit the proposal and approve it once. In the 2.4.4 preview, [guest board tasks](docs/NOCA.md#local-board-tasks) continue while minimized. |
| Review account access | **Connections** | Choose individual operations such as GitHub issue lists or Gmail unread counts. LinkedIn supports your basic profile only. |

## Try NOCA without setting it up

In Main chat, open **Desktop**, select **Inspect an isolated desktop** and choose **Run simulation**. The sample workspace has two windows, one registered browser session and a project folder. Select the optional explanation to ask your local model what those numbers mean. Use **Back to Windows** to return to local window controls.

Connected mode needs a running NVIDIA NOCA Lite session. Jarvis asks before each inspection. The 2.4.2 preview passed a live read-only test against an isolated Ubuntu desktop using NOCA 0.0.2. Desktop accessibility entries can include more than ordinary windows. No NOCA software, target machine or model is included. [Read the connector guide](docs/NOCA.md).

## What stays on my PC?

Local chat uses Ollama by default. Jarvis stores history and approved memories in SQLite. Local Whisper handles dictation. You can edit or forget saved facts. Hands-free mode processes nearby speech locally and saves recognized requests as messages. It does not save ambient audio.

**Network access depends on the task.** Research sends approved searches or fetches public pages. Account connections use scoped permissions. Optional sync sends selected facts to Supabase or confirmed file snapshots to Google Drive. Review the queue before **Sync now**. The [connection and storage notes](docs/PreviewReference.md#offline-storage-and-optional-sync) explain revocation and limits. Provider tests used simulations.

**Model choice depends on the job.** On the tested laptop, Ollama handles everyday chat and OpenCode uses a local coding model. Colibri is optional and requires approval each session. See [local benchmarks](docs/LocalBenchmarks.md) before choosing a larger model.

## Run from source

Use a private checkout on Windows 11 x64 with PowerShell 7, Node.js 26, npm and Ollama. The tested chat setup uses `qwen3.5:4b`. Check [Windows prerequisites](docs/Architecture.md#phase-7-windows-release) for coding tools, Chrome and voice dependencies. Quit other Jarvis copies before launching.

```powershell
npm.cmd ci
ollama list
npm.cmd start
```

For local dictation, `npm.cmd run voice` downloads the pinned Whisper tools and English model. Run `npm.cmd test` for the automated checks after preparing the test dependencies. Back up the closed profile and project folders before trying a different build.

> **Distribution is restricted.** Keep personal builds, model files and profiles private. Only the separately reviewed invitation package is intended for approved testers. Read the [distribution checklist](docs/PreviewReference.md#owner-distribution-checklist) and [redistribution review](docs/Redistribution.md) before sharing anything.

## Project library

| Read this | To understand |
| --- | --- |
| [Illustrated phase guide](docs/PhaseGuide.md) | How the project grew from a local feasibility test into the desktop assistant |
| [Delivery plan](docs/Phases.md) · [Verification log](docs/Memory.md) | Original acceptance checks, results and open limitations |
| [Requirements](docs/PRD.md) · [Design](docs/Design.md) | User journeys and interface decisions |
| [Architecture](docs/Architecture.md) · [Rules](docs/Rules.md) | Components, permissions and safety boundaries |
| [Preview reference](docs/PreviewReference.md) | Detailed setup instructions, earlier releases and advanced examples |

*Screenshots use the Windows 2.2.9 and 2.3.0 previews with a disposable profile and a scripted example conversation.*
