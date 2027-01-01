# NOCA Lite connector

The connector is optional. Your existing Windows controls, Ollama routing and voice settings work without NOCA. Phase 24 was scoped for offline verification. **A live Ubuntu target has not been tested.**

## Try it locally

1. Open Main chat, then **Desktop** and **Inspect an isolated desktop**.
2. Leave **Simulation** selected. Choose a single check or all three.
3. Select **Run simulation**. The fixed sample shows two windows, one browser session and `/home/demo/project`. It never reads your desktop or starts WSL.
4. Optionally enable a local explanation and rerun. Ollama receives numeric counts and whether a directory was available. It receives no window titles, target identifiers or paths. It chooses between two phrasings. Jarvis fills in verified facts and skips unchecked items. The explanation cannot trigger actions.
5. Use **Back to Windows** for local window layout. Close the dialog to discard the inspection.

For example, “The simulated desktop has 2 visible windows and 1 registered browser session. The working directory is listed above.” A reported directory tells you nothing about how many terminals are open or whether a task can run. If Ollama is offline or replies with an unexpected choice, Jarvis labels the fallback “Local summary” and uses the same checked facts.

## Connected mode for a later live trial

This preview expects an existing WSL distribution named Ubuntu, an executable at `/usr/local/bin/noca` inside it, and a configured CLI that works without an interactive shell. An operator must already have a trusted, isolated desktop linked to a running Lite session. The field is the NOCA sandbox name, for example `lite-1`. The connector does not install or start those services, request API credentials or create a session. NVIDIA's default installation location may differ from the fixed path above.

Choose **Connected NOCA Lite**, enter the name, select the checks and choose **Review inspection**. Review the named target and permissions. Approval allows one inspection. No approval is saved. Each check issues one `noca task send` request with JSON output. Only these paths are supported.

| Check | Read-only request | Displayed result |
| --- | --- | --- |
| Desktop windows | computer GET `/accessibility/windows` | Number of returned roots or windows |
| Browser sessions | browser GET `/session/count` | Number registered, which does not guarantee a responsive page |
| Working directory | terminal GET `/command/working-directory` | Absolute Linux path, shown only in the report |

The controller must expose these routes to the linked Lite session. The adapter expects `data.status_code` and `data.body`. It accepts a window list or a windows/roots array, a count or count field, and a path or working_directory/cwd field. Unknown schemas and HTTP errors fail closed. Validate actual response shapes before relying on any live observation.

**Stop inspection** cancels the local client and remaining checks. A request already sent may still finish and appear in NOCA's own records. NOCA can retain request metadata independently. Jarvis does not write reports to chat, memory or a project. Closing the panel, hiding the app or locking the desktop clears local results. No screenshots, browser page contents, remote clicks, command execution or file transfers are requested.

## References and checks

See NVIDIA's [Lite workflow](https://github.com/NVIDIA/NOCA/blob/main/hosted_docs/docs/docs/managed.mdx#lite), [response format](https://github.com/NVIDIA/NOCA/blob/main/hosted_docs/docs/how-it-works/agent/lite-mode.mdx) and [CLI reference](https://github.com/NVIDIA/NOCA/blob/main/hosted_docs/docs/docs/cli-reference.mdx).

Run `node --test tests/noca.mjs` for request and response contracts. Set MYJARVIS_TEST_EXE to the unpacked preview and run `node --test release-tests/noca.mjs` for the simulated packaged flow. The latter uses the real local Ollama service for one sample explanation. It substitutes the WSL and registry responses, so passing does not establish live compatibility.
