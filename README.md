# MyJarvis

A Windows assistant that runs local AI models on your PC. Talk to Jarvis, pick up an earlier project, or turn a rough idea into a web prototype you can try in your browser.

**Windows 11 x64** · **Personal build 2.2.9** · **Private preview**

[Get started](#get-started) · [How Jarvis builds](#from-idea-to-working-prototype) · [Build a tracker](#build-a-job-tracker) · [Voice controls](#talk-to-jarvis) · [Explore every phase](docs/PhaseGuide.md)

![MyJarvis main window with the silver idle ring, chat selector, Plan button and message box](docs/images/main.png)

## Get started

| Where are you starting? | What to do |
| --- | --- |
| **Jarvis is already installed** | Start Ollama, open **MyJarvis** from Start and choose **Main chat**. Try “Help me plan a job tracker. Ask one question at a time.” |
| **You received a private invitation** | Follow the [invited tester guide](docs/Friends.md). The 2.1.2 installer needs a separate, verified Electron ZIP. Some features shown here came later. |
| **You have repository access** | Follow the [developer setup](#run-from-source). A source ZIP alone does not include the models or voice tools. |

For a quick check, ask **“What is 14:40 plus 45 minutes?”** Jarvis can calculate 15:25 locally. Then ask **“Write a friendly follow-up email after an interview.”** Open **Models** to see which model handled the request and how long it took.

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

## From idea to working prototype

> “Build me an expense tracker. I want to enter a purchase, see the total and keep my entries when I reopen it.”

For a **custom web app**, Jarvis acts as the lead coordinator. You decide what to build and when coding can begin. Jarvis works out which files depend on each other and assigns each ready file to a specialist.

```mermaid
flowchart TD
    idea(["You describe the idea"]) --> plan["Brainstorm with Jarvis<br/>Choose a folder and refine the blueprint"]
    plan --> approve["You approve the plan<br/>Jarvis prepares six documents"]
    approve --> start["You review the documents<br/>and choose Start development"]
    start --> lead["Jarvis coordinates the build<br/>Order tasks by dependency"]
    lead --> route{"Which file is ready?"}
    route -->|package.json| integration["Integration manager<br/>Dependency specialist"]
    route -->|HTML or CSS| interfaceMgr["Interface manager<br/>Markup or styling specialist"]
    route -->|JavaScript| application["Application manager<br/>Browser logic specialist"]
    integration --> work["OpenCode proposes one file<br/>Jarvis checks it in a staging folder"]
    interfaceMgr --> work
    application --> work
    work -->|More files| route
    work -->|All files checked| build["Build the app and run browser checks"]
    work -->|Failed| repair{"Repair available?"}
    build -->|Failed| repair
    repair -->|Yes| retry["Send the failure back<br/>to the responsible specialist"]
    retry --> work
    repair -->|Limit reached| pause["Restore the last safe copy<br/>Pause for your review"]
    build -->|Passed| preview["You open and try the prototype"]
    preview --> apply(["You choose Approve and apply"])

    classDef owner fill:#183c32,stroke:#86d5b3,color:#f2fff9
    classDef agent fill:#27272a,stroke:#a1a1aa,color:#fafafa
    classDef review fill:#44321d,stroke:#edbd76,color:#fff4dd
    class idea,approve,start,preview,apply owner
    class lead,integration,interfaceMgr,application,work,build agent
    class repair,retry,pause review
```

**Follow one task.** The markup specialist gives the expense field an ID. Once that file passes its checks, Jarvis passes the ID to the styling and browser logic specialists. One makes the field readable. The other reads its value and updates the total. A browser check can then enter a sample purchase and verify the result.

The branches show **who gets each task**. Managers use local rules to select a role and can add expertise such as currency handling or accessibility. Jarvis runs coding requests in dependency order and allows up to two repairs per file. Open **Activity** to inspect assignments, changes and check results. [See how delegation works](docs/Architecture.md#phase-9-delegation).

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
| Arrange two windows | **Desktop** | Preview the layout and approve moves. **Ctrl + Alt + Shift + J** stops desktop moves. This tool only arranges windows. |
| Review account access | **Connections** | Choose individual operations such as GitHub issue lists or Gmail unread counts. LinkedIn supports your basic profile only. |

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

*Screenshots use the Windows 2.2.9 preview with a disposable profile and a scripted example conversation.*
