# Jarvis interface design

## Experience

One person uses Jarvis on Windows while working in other apps. Keep the conversation readable and let the owner inspect evidence without losing their place. Speak short updates in a calm voice. Keep full details on screen.

Keep the chat selector and workspace tools in the desktop header and secondary controls in the footer. Open activity on demand. Floating mode shares the active conversation and keeps Full app, mute and Hide accessible.

## Visual system

Phase 19 uses the same matte palette in both windows.

| Role | Value | Use |
|---|---|---|
| Canvas and panels | #0C0C0B and #1B1B19 | Chat and activity surfaces |
| Primary and secondary text | #F4F1EB and #BFBCB5 | Answers and timestamps |
| Accent | #ECE5D8 | Focus rings, active project and primary actions with dark text |
| Capture | #FF643B | Microphone indicator beside written status |
| Type | Segoe UI 16 px body, 22 px headings, Consolas 14 px code | Readable conversation and aligned diffs |

Show a fine rotating ring in an empty chat. Replace it with a waveform above the status during interaction. Input amplitude follows local capture peaks. Processing and speech use timed motion for the duration of the corresponding state. Disable motion when the system requests reduced motion.

Use an 8 px spacing grid, visible keyboard focus, labeled controls, scalable text and reduced motion. Test contrast and keyboard navigation at Windows display scaling. Announce meaningful state changes to screen readers without reading streaming logs.

## R1 interaction

1. **Main chat.** Show a text composer, hold-to-talk shortcut and independent mute toggle. Show Listening only while capturing, then Transcribing and an editable transcript. On microphone failure offer text input. Link recalled answers to their sources.
2. **Plan review.** Place the blueprint beside the editable summary. Show the selected folder, unresolved choices and included context. After **Approve plan**, display project documents and a separate **Start development** control.
3. **Project activity.** Label each task queued, waiting for model, working, awaiting approval, paused, failed or finished. Expand a task for side-by-side diffs and passed, failed or skipped checks. Offer Pause and show the last update time.
4. **Decision required.** Explain affected work and offer Add to current plan, Save for later or Discard. Show outside access requests with operation, path, reason and Allow or Deny. Show conflicting versions before any overwrite.
5. **Prototype review.** Show **Open prototype** after required checks pass. While launching show progress. On failure retain evidence and offer retry. Identify the reviewed build beside **Approve and apply**. If it changes, require a fresh review.
6. **Memory.** List saved details with source links, edit and forget controls. Explain that the original chat remains readable. Confirm the recall exclusion and offer a way to inspect its scope.

## Tracker preview

Show **Due today and overdue** first, with oldest dates first. Each row offers Done and Reschedule. Keep the full job list below with Add job and inline status edits. Show an empty state when nothing is due. Preserve form entries on validation or storage failure and confirm saves only after persistence succeeds. See the [acceptance scenario](PRD.md).

## Desktop controls shipped in Phase 2

Use Enter to send and Shift+Enter for a new line. Hold F8 in the focused window or hold the microphone button, then release and edit before sending. Recording stops on focus loss or after one minute. Muting stops current speech and preserves dictation. The main chat is the only available scope until Phase 3.

## Phase 3 navigation

Use the header selector for Main chat and project chats. New project creates a chat without granting filesystem access. Search follows the active scope. Choose a result, a dated Last activity entry or a source chip to center and highlight the original message. Main chat offers Memory and Save fact. Review the warning before confirming an edit or removal. Archived messages are labeled and remain readable when scrolling.

## Phase 4 review

Open Plan from the header. Choose Draft from chat or enter the blueprint manually. Check the handoff summary, decisions and unresolved questions. Choose the folder and approve the plan. Expand each document for review. Confirm review and select Start development to record authorization.

Use Revise plan to correct a document through its source fields. For new scope, enter a change request and choose Show impact. Add to current plan opens an editable amendment. Save for later keeps the idea in the project. Discard removes it. Review and approve the amendment before authorizing the revised work.

## Phase 5 activity

After Start development, close Plan and open Activity. The right panel displays the current assignment, queued files and check results. Expand a proposal or repair for side-by-side source comparisons. Pause to interrupt work and Resume to continue. Interrupted work reopens paused. Conflict shows the owner and staged versions. Recheck owner edits after resolving the overlap. Checked means static verification has finished. The browser walkthrough and first build review follow in Phase 6.

## Phase 6 first review

Choose Plan and Job application tracker. Review the preset, choose a folder, approve the plan and inspect the documents before Start development. Close the plan and open Activity. Once the four Chrome checks pass, Open prototype launches the tracker. Try a personal entry, close the tab and reopen the tracker. Approve and apply is a separate action.

The tracker displays due and overdue reminders first, then all applications. Done clears a date while preserving status. Choose a new date and Reschedule to move a reminder. The full list allows inline status and date updates. A conflicting save refreshes the list and prompts a retry.

## Jarvis 2.0 interaction plan

The Models control in the chat footer runs local benchmarks and reports per-model task results, latency and skipped checks. Retain the editable draft if routing fails. The current desktop and sign-in links launch the installed application. See Phase 15 for preview startup and floating controls.

Prioritize visible decisions over a visual redesign. Show manager assignments, dependencies, execution environment, redacted commands and evidence in Activity. Present fine-grained permission choices with purpose, duration, account and revocation. Review suggested memories and lessons before saving. Keep friend controls limited to enrollment, name, permissions and removal.

Later provide an always-visible stop control during foreground automation, microphone and listening indicators, accessible keyboard shortcuts, quiet hours and per-routine missed-run controls. Preserve keyboard navigation and readable status labels through the Phase 19 redesign.

### Phase 8.3 repair review

Activity lists the original proposal and up to two repairs with source comparisons and failure messages. Browser evidence identifies each HTML entry. An exhausted run stops for review. A checked repair offers the exact project lesson before saving or replacing it. Forget removes it from future coding prompts. Leaving the suggestion untouched saves nothing.

### Phase 8.4 prototype review

Plan provides optional assignment and browser step examples. Activity shows successful interaction counts, failed attempts and the file comparisons. Open prototype launches a dedicated Chrome window for verified HTML. Approve and apply remains disabled until the first preview opens. A recheck resets that gate. Display the published path or conflicting files after the decision.

### Phase 9 delegation and escalation

Show planning usage and generated bytes in project Activity. Each task names its manager and specialist, marks temporary roles, lists prerequisites and reports the checked attempt received from each parent. File checks and integrated Chrome evidence remain separate. On exhaustion show the failed file, the path from specialist to manager to lead, and the reason for owner review. Last activity in main chat flags the file while the detailed attempts remain in the project.

### Phase 10 skill review

The Skills panel belongs to the current chat. One column contains drafting, refinement, optional history and public import controls. The other shows the version, source, digest, full text and effective access. Keep new versions inactive. Show the sample reply before the review checkbox. The approval button explicitly replaces the current active version. Revoke remains available during an invocation. A failed or revoked slash command leaves the message in the composer for correction.

### Phase 11 memory and file consent

Main chat highlights likely preferences for review without creating a fact automatically. Storage separates saved facts from sharing consent. Display local, queued, synced, conflicting and removing states. Confirm each file snapshot by path and size. Show destination identities before sync. Unresolved edits offer a local or cloud choice. A forgotten memory cannot be restored from the conflict panel. Show unconfirmed Drive removals and label meters as local safety caps.

### Phase 12 connection review

Main chat offers a Connections panel with unchecked operation choices. Show provider requirements before opening sign-in. Display the account name, provider identifier and requested operations before temporary or saved approval. Each operation has a separate revoke control. Show the expiry and a disconnect control for each account. Keep results in the panel and clear them on close. Drive linking leads back to a separate sync confirmation in Storage.

## Phase 13 interaction

Show the question immediately and reveal ordinary replies as they arrive. Keep the composer editable for the next turn. Stop cuts off playback or generation. Holding F8 interrupts and begins a new dictation. Releasing F8 leaves a reviewable draft. A muted chat stays silent. Research asks permission first, shows reading and comparison progress, then presents the report and sources together.

## Phase 14 desktop permissions

Main chat opens a local permission panel in Observe mode. The owner requests the inventory, chooses one or two windows and reviews the ordered move list. The primary display is the only destination. Assist requests one move at a time. Autonomous confirms all selected moves together. Show progress, intervention controls and the stop shortcut during execution. After cancellation or a changed window, require a fresh scan.

## Phase 15 presence

Use Ctrl + Alt + J or the tray menu to toggle a compact, always-on-top chat near the pointer display’s lower-right corner. Keep the active chat name, draft, messages, mute, push-to-talk, Send, Hide and Full app controls together. Full app restores the prior window layout. Closing hides the assistant. Explicit quit lives in the tray menu. Show shortcut unavailability in that menu and keep click access available.

Models offers a dedicated chat comparison separately from the routing benchmark. Show correctness, median elapsed time and missing or unavailable models.

## Phase 15.1 route feedback

Open Models to inspect the latest task across the app. Show the chosen local model, task group, elapsed milliseconds and whether another attempt was needed. Direct arithmetic reports a local calculation. The footer continues to show model availability. The comparison button leaves routing history intact.

## Phase 16 routine review

Main chat shows a Routines count for unread results and pending decisions. Schedule a named one-time, daily or weekday reminder or a project status count. Default to Ask and in-app delivery. Require explicit approval on creation and replacement. Present the next local time, pause state, pending choice and latest result together. Keep missed choices available after marking results read. Require a separate confirmation to delete. Allow global Windows alerts, per-routine requests and configurable quiet hours. Keep Windows alerts generic and silent.

## Phase 17 hands-free conversation

Microphone settings sit above the composer in full and floating views. Explain session scope, nearby speaker access and transcript storage before opt-in. Show wake listening, decoding, draft pause and follow-up states. A wake request from the tray summons the compact window. A wake phrase alone opens the question window. After generation and speech finish, allow 12 seconds for another question. End returns to wake-only listening. Disable microphone stops input and persists. The independent speaker button changes only output.

## Phase 18 style and friends

Personalize in Main chat offers Cinematic, Direct and Warm tones. Keep the same honest recommendations and permission controls across styles. Explain the purpose of the enrollment phrase and ask for explicit consent before capture. Show separate controls for each sample and saving. Default to greeting only. Make offline Q&A an explicit per-person choice and confirm removal. Cover the workspace during a supervised visit, keep End visit available and use a neutral greeting when uncertain.

## Phase 21 setup

Use a single dark, keyboard-accessible checklist. Put the local hardware summary first, tool and model requirements next, then optional voice and startup settings. Display the purpose and current status of each tool. Confirm every installation using a native prompt with Cancel selected. Keep a visible status line during detection and allow refresh after an error. The tray can reopen the checklist without showing first-run preferences.

When transcription dependencies are missing, disable only the microphone option and explain its Visual C++ requirement there. Keep spoken replies and text independent. An attempt to enable an unavailable microphone from chat returns to chat with a tray setup instruction. Without WinGet the setup row offers a confirmed vendor link.

## Phase 22 - Optional Colibri

Main chat > Models shows Check Colibri, then the detected model and Test and enable Colibri. Show exercise results and Disable Colibri. Keep the existing last-task indicator and Ollama controls. Setup mentions the optional connection without adding a required step.

## Phase 22.3 - Conversational responsiveness

During a hands-free reply, the explicit wake phrase followed by wait, hold on, pause or one moment cancels the current reply and invites a follow-up. Stop returns to wake-only listening. F8 retains editable dictation. The existing 12-second window permits an in-time submission to finish recognition.

## Phase 22.4 - Expressive local speech

In Main chat, Personalize pairs Reply style with Windows voice and Preview voice. The fixed preview uses the chosen style without accessing conversation history. Mute also blocks preview. Use restrained pitch and rate changes, with longer pauses during setbacks. Do not suggest that Jarvis detects a person’s emotions from their voice.

## Phase 22.5 - Optional neural speech

Personalize groups Windows and available Kokoro voices in Offline voice. Show a latency and fallback note for neural choices. The same mute, stop, preview and follow-up controls apply. No voice change occurs on upgrade.

## Phase 22.7 manual wake

Separate the remembered manual-launch choice from session-only follow-ups. Return directly to the wake prompt after strict replies. Keep push-to-talk available to clear the preference even after a lock.

## 2.3.0 Main conversations

In the full Main window, New chat sits beside the chat selector. Other conversations are listed by number and first searchable user message. An empty or archived conversation uses a neutral title. Switching restores the draft and stops ongoing speech.

## NOCA Lite

Desktop opens on the existing Windows layout controls. The isolated workspace panel starts in Simulation. Keep the simulation label visible with the sample result. In connected mode, show the requested target, the selected checks, the local explanation option and the approval step. Present observations as text. Stop inspection and Back to Windows return control without changing the native layout. Clear reports on dismissal.

Local board tasks have a separate source option, a fixed sandbox and a named guest. Show the exact title or checklist items in the native approval dialog. Default to Cancel. Keep Stop task available during execution. Distinguish verified changes from already completed items and warn that interrupted operations can leave partial edits.

The dark NOCA panel puts the guest identity at the top. Use muted green for the primary controls and the sequence of steps. Separate the plain-language request from the editable fields. Changing the request clears the prior selection. Keep manual controls available if inference fails. Explain minimized execution and the tray stop command before approval.
