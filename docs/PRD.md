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
