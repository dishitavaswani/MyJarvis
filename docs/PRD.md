# Jarvis product requirements

## Problem and users

One developer on a Windows 11 PC wants to turn a conversation into working software without repeating decisions across chats, supervising every edit or guessing which checks ran. Jarvis owns coordination. The user owns scope, permissions and acceptance of the first build.

## First release

| ID | User outcome | Acceptance check |
|---|---|---|
| R1 | Talk to one lead assistant locally | Type or hold a shortcut to speak. Hear a brief reply and read the full answer. Muting keeps input available. Restart and reopen the chat. |
| R2 | Recall prior work with clear boundaries | Main chat finds sources across projects and reports timestamped status. Each project and its specialists retrieve only their own history. Save, inspect, edit and forget a personal fact. Verify older summaries cannot reintroduce it. |
| R3 | Plan before delegating | Ask one consequential question at a time. Offer two or three options with tradeoffs and a recommendation. Review the blueprint and edit the handoff summary. Select a folder. Approve the plan and inspect documents before separately starting development. |
| R4 | Understand and steer active work | Inspect assignments, queue, diffs and check evidence. Pause work. For a new idea, review impact and choose current plan, later or discard. Require an approved amendment before new work. |
| R5 | Preserve control over files | Block outside access pending permission. Keep repairs isolated. After two unsuccessful fixes per check, preserve both attempts, restore the last verified agent copy if available and pause. Preserve user edits. |
| R6 | Try a verified build | Run automated checks and a browser walkthrough. Open the first prototype in the default browser. Require approval before applying it. Later verified updates apply automatically unless edits overlap or scope changes. |

## First-use acceptance scenario

Ask Jarvis to build a local job tracker. Review the decisions and summary, choose a folder, approve the plan, inspect the documents and select **Start development**. Observe the lead assign implementation to OpenCode and verification to the test runner.

The tracker stores company, role, listing URL, status and an optional follow-up date in SQLite. Add two synthetic jobs, one due today and one overdue. Mark one applied. Confirm both appear above the full list in **Due today and overdue**. Complete one reminder without changing its application status. Reschedule the other to tomorrow. Restart the server against the same temporary database. Verify both jobs, their statuses and reminder changes. Advance the test date and verify the rescheduled job reappears.

Review the check results and open the prototype with a separate personal database. Confirm sample records are absent. Add a personal record and verify it survives relaunch and applying the build. Demonstrate a blocked external path, two failed repairs and an overlapping edit in controlled fixtures.

## Boundaries

All model and speech processing stays local. Approved downloads and verified Jarvis milestone pushes may use the network. Defer wake word, cloud inference, multiple PCs, general browsing, scraping, LinkedIn editing, résumé tailoring and job submissions. The tracker is a separate generated project.

The [delivery plan](Phases.md) defines exit checks. The owner will judge acceptable response time using measured results from the first milestone.

## Jarvis 2.0 approved requirements

- R7. Select installed local models using task type, complexity, capabilities, measured results and available memory. Run small repeatable benchmarks and fall back on failure. Ask before downloading models.
- R8. Build unfamiliar projects from a conversation, with a reviewed plan, scoped file operations, isolated dependency installation, builds, tests, bounded repairs and a working preview. Demonstrate a new expense tracker from an empty folder without any app preset. Retain the original tracker regression.
- R9. A lead delegates to managers, permanent specialists and task-scoped temporary agents. Show dependencies, handoffs and verified outcomes. Import skills from GitHub or create them conversationally. Require reviewed permissions before activation or expansion.
- R10. Keep active data in SQLite, approved long-term records in Supabase and selected files in Drive. Offer reviewable memory and technical lesson suggestions. Support edit, forget, offline reconciliation and usage monitoring. Keep credentials and models on this PC. Target free tiers and ask before paid services.
- R11. Connect GitHub, Google services and supported LinkedIn operations with account-level grants. Browse when fresh information is needed, cite sources and compare evidence in requested reports.
- R12. Observe, Assist and Autonomous modes share a permission center. Prefer background work, request foreground takeover and provide pause, emergency stop and manual takeover. Keep local scheduling, quiet hours, notifications and per-routine catch-up, skip or ask controls.
- R13. Support Windows sign-in, tray, full app, floating shortcut and low-resource idle. Retain push-to-talk, optional local wake word off by default, natural follow-ups, interruption and microphone disablement. Adapt tone and challenge decisions honestly. Recognize consenting friends for greetings and individual access only. Keep one personal workspace.

Defer mobile access, cloud scheduling, multiple PCs, optional cloud models and approval-based self-improvement. Keep the broad visual redesign behind functional work.

## Phase 21 invite-only setup

An invited tester can install a separate personal copy without access to the source repository. New profiles can inspect requirements, choose local models, approve individual downloads, test a response and opt into spoken replies, push-to-talk and sign-in startup. Opening the app offline remains possible. Existing users keep their choices. Private Google Drive is for owner-approved file delivery only. This does not add shared accounts, multi-PC synchronization or remote revocation of installed software.

## Phase 21.2 runtime separation

Private distribution excludes Electron and FFmpeg binaries. Recipients supply the verified upstream runtime ZIP locally. A missing or invalid archive must stop setup before replacing a previously installed copy. Keep the installer, checksum, notices and instructions together. No automatic downloads or expansion of account permissions.

## Phase 22 - Optional Colibri

Support a second, optional local model server. Enable only a reviewed chat model after synthetic checks. Preserve normal Ollama behavior without Colibri. Exclude downloads, cloud inference, automatic server startup and changes to the private installer.

## Phase 22.4 - Expressive local speech

Let the owner choose and audition available local English Windows voices. Apply Cinematic, Warm and Direct preferences to spoken pacing and conversational style. Use contextual wording to keep serious replies calm and successes specific. Keep full details on screen and speak a short lead. No extra downloads, voice cloning or cloud processing.

## Phase 22.5 - Optional neural speech

Optional local British English neural replies with George and Fable. Keep Windows voices as default and fallback. Never require a new account or network for synthesis. Keep neural assets outside the app and installer. No custom voice cloning.

## Phase 22.7 manual wake

Allow explicit opt-in to listen on manual open only. Require Hey Jarvis for every hands-free request in this mode. Retain push-to-talk as the default for new profiles.

## 2.3.0 Main conversations

Start a fresh Main conversation without creating a project. Preserve earlier conversations for manual search and reopening. Isolate recent messages and drafts while retaining approved facts and access to projects.

## Phase 24 - Isolated workspace inspection

From Main chat the owner can keep using native window layout or review selected information from an isolated workspace. The default is a labeled simulation with no target access. Connected reads require a target name and one-use confirmation. A local explanation is optional. A failed inspection must not silently substitute simulated data or act on Windows. See [NOCA](NOCA.md).

### Phase 24.3 — Local guest tasks

The owner can approve a single local board save or a set of named checklist entries on the isolated guest. Jarvis must verify each edit, skip existing checks, protect pending drafts and stop on an unexpected board. Only the supplied guest board is supported. Browser submissions, arbitrary application control and autonomous terminal access are outside this phase.

### Phase 24.4 — Describe a task

The owner can ask for one supported board task in natural language, review and change the proposed fields, and approve the exact changes. No guest contact occurs during planning. A minimized app must finish an approved board task without regaining focus. Restore the window to see the result or use Stop NOCA from the tray to cancel.
