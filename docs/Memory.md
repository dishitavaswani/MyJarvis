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
