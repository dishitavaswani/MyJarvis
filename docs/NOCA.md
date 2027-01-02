# NOCA Lite connector

The connector is optional. Your existing Windows controls, Ollama routing and voice settings work without NOCA. Phase 24.2 verified the three read-only checks and local Ollama explanation against an isolated Ubuntu 24.04 desktop using NOCA 0.0.2 and OpenShell 0.1.4.

## Try it locally

1. Open Main chat, then **Desktop** and **Inspect an isolated desktop**.
2. Leave **Simulation** selected. Choose a single check or all three.
3. Select **Run simulation**. The fixed sample shows two windows, one browser session and `/home/demo/project`. It never reads your desktop or starts WSL.
4. Optionally enable a local explanation and rerun. Ollama receives numeric counts and whether a directory was available. It receives no window titles, target identifiers or paths. It chooses between two phrasings. Jarvis fills in verified facts and skips unchecked items. The explanation cannot trigger actions.
5. Use **Back to Windows** for local window layout. Close the dialog to discard the inspection.

For example, “The simulated desktop has 2 visible windows and 1 registered browser session. The working directory is listed above.” A reported directory tells you nothing about how many terminals are open or whether a task can run. If Ollama is offline or replies with an unexpected choice, Jarvis labels the fallback “Local summary” and uses the same checked facts.

## Connected mode

The 2.4.2 preview runs `/usr/local/bin/noca` as Linux user `jarvis` in the WSL distribution named Ubuntu. This account must own the configured gateway and Lite session. Changing the default WSL user does not change the account Jarvis uses. Docker group membership gives the operator broad control inside WSL. Keep the operator separate from the guest desktop and never share personal folders with the guest.

An operator must already have a trusted, isolated desktop linked to a running Lite session. The field is the NOCA sandbox name, for example `jarvis-lite`. The connector does not install or start those services, request API credentials or create a session. NVIDIA's default installation location may differ from the fixed path above.

### Optional live test

Start the isolated guest and check that the intended X11 session owns its display. A graphical login screen can occupy the display and prevent the test desktop from starting. Start the registered controller bundle. Verify all three services are ready with `noca vm services status <vm>`. SSH reachability alone is insufficient.

Check `noca gateway status`, `noca sandbox list` and `noca task session status <sandbox>` as the operator. Verify the expected guest is linked and the Lite session is running before inspecting. A ready sandbox alone does not establish controller readiness.

Set `MYJARVIS_TEST_EXE` to the unpacked preview executable and `MYJARVIS_NOCA_TARGET` to the approved sandbox name. Run `node --test release-tests/noca-live.mjs`. Check the target and choose **Allow once** in the native dialog. The test uses a disposable profile, requires all three findings and an Ollama-selected explanation, and returns to Windows controls. Without a target it skips. Stop the session and guest after the trial.

Choose **Connected NOCA Lite**, enter the name, select the checks and choose **Review inspection**. Review the named target and permissions. Approval allows one inspection. No approval is saved. Each check issues one `noca task send` request with JSON output. Only these paths are supported.

| Check | Read-only request | Displayed result |
| --- | --- | --- |
| Desktop windows | computer GET `/accessibility/windows` | Number of returned roots or windows |
| Browser sessions | browser GET `/session/count` | Number registered, which does not guarantee a responsive page |
| Working directory | terminal GET `/command/working-directory` | Absolute Linux path, shown only in the report |

The 0.0.2 CLI returns top-level `status_code` and `body`. Jarvis checks the service, GET method, path and non-mutating flag. It counts `body.data.roots`, rejects truncated desktop lists, reads `body.active_sessions` instead of browser capacity and validates `body.working_directory`. The wrapped `data.status_code` and `data.body` format remains supported for simulation and earlier fixtures.

**Stop inspection** cancels the local client and remaining checks. A request already sent may still finish and appear in NOCA's own records. NOCA can retain request metadata independently. Jarvis does not write reports to chat, memory or a project. Closing the panel, hiding the app or locking the desktop clears local results. No screenshots, browser page contents, remote clicks, command execution or file transfers are requested.

## Local board tasks

The two tasks require the bundled example board source in [noca-board.py](../release-tests/noca-board.py) running in the guest's active X11 session. The board uses Python 3 and GTK 3. Launch it inside the guest as the desktop user with its original filename. Start a fresh board for a new test. The board appends local events to ~/jarvis-board.jsonl inside the guest. Closing it resets the visible controls but retains that file.

Choose **Desktop → Inspect an isolated desktop → Source → Local board tasks**. The target is fixed to **jarvis-lite** linked to **jarvis-lab**. Use only non-sensitive samples. The title can appear in guest records, CLI arguments and NOCA logs.

In 2.4.4, try **Please save a task called "Prepare the launch brief"** or **Mark Review draft and Check formatting as complete**. Choose **Plan task**. Your local model fills in the controls without contacting the guest. Check the exact title or selected items and edit any mistakes. One prompt covers one save or a checklist selection. Use the manual controls for unusual titles, unavailable models or ambiguous requests.

Keep Jarvis visible through the approval dialog. After approval you can minimize the app and restore it to see the result. Use **Stop NOCA** from the tray to cancel. Closing the panel, hiding to the tray, locking or suspending Windows cancels pending actions. Minimize support applies only to approved board tasks. The board must stay active inside the guest. If a restarted board is missing from accessibility discovery, verify focus and refresh the guest controllers before starting a new session.

- **Save a task** enters a title into an empty field, verifies the text, presses **Save locally** and checks the confirmation and empty field. Use up to 80 characters, starting with a letter or digit. A matching last save or existing draft blocks submission.
- **Complete checklist items** checks only the selected entries. Jarvis skips completed items and checks the entire checklist after each change.

Choose **Review task** to see the native confirmation. **Allow task once** applies to that task alone. Jarvis checks the guest controls by accessibility reference. No screenshot, arbitrary click coordinates, keyboard shortcuts, or browser or terminal requests are used. The task has two minutes after approval. **Stop task** prevents further dispatch. An action already sent can finish. Inspect the board before retrying.

For the manual packaged test, set MYJARVIS_TEST_EXE to the preview and MYJARVIS_BOARD_TEST to form or checklist. Run `node --test release-tests/noca-board.mjs`. Each test needs its own approval. The checklist test expects the first two entries to be unchecked.

Set MYJARVIS_BOARD_MINIMIZE to 1 to exercise natural-language planning and automatically minimize after consent. The test checks the proposal before approval and records the minimized state on both action responses.

## References and checks

See NVIDIA's [Lite workflow](https://github.com/NVIDIA/NOCA/blob/main/hosted_docs/docs/docs/managed.mdx#lite), [response format](https://github.com/NVIDIA/NOCA/blob/main/hosted_docs/docs/how-it-works/agent/lite-mode.mdx) and [CLI reference](https://github.com/NVIDIA/NOCA/blob/main/hosted_docs/docs/docs/cli-reference.mdx).

Run `node --test tests/noca.mjs` for request and response contracts. Set MYJARVIS_TEST_EXE to the unpacked preview and run `node --test release-tests/noca.mjs` for the simulated packaged flow. The latter uses the real local Ollama service for one sample explanation. It substitutes the WSL and registry responses, so passing does not establish live compatibility.
