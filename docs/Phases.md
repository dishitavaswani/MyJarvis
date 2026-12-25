# Jarvis delivery plan

## Active work

Development authorized. Phase 1 feasibility checks passed. Phase 2 desktop checks passed. Phase 3 projects and memory checks passed. Phase 4 plan and approval checks passed. Phase 5 managed development checks passed. Phase 6 tracker checks passed. Phase 7 Windows release checks passed. The owner retains the first personal prototype review. See [Memory](Memory.md) for measured results and blockers.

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

## Deferred work

Revisit voice activation, wider browser permissions, career workflows, remote models and additional PCs after the local workflow succeeds. Each expansion needs a reviewed scope and acceptance check.
