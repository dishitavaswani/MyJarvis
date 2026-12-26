# MyJarvis
## Windows release

Launch **MyJarvis** from the Start menu. Start Ollama before sending messages. The app uses local Qwen 3.5 4B for chat, Qwen 2.5 Coder 7B through OpenCode for coding, and bundled Whisper for English dictation. Hold F8 while the window is focused, review the text, then press Enter.

To try the job tracker, open **Plan**, choose **Job application tracker**, select a folder and review the blueprint. Approve the plan, inspect the six documents, then choose **Start development**. Open **Activity** to follow checks and launch **Open prototype**. **Approve and apply** is a separate decision.

The Windows build targets this PC. See [build and recovery instructions](docs/Architecture.md#phase-7-windows-release), [milestones](docs/Phases.md) and [test results](docs/Memory.md).

## Jarvis 2.0 development

Phase 8.1 adds local model routing. Run npm start from the working tree or open the separate Windows preview. Choose Models in the footer to compare eligible Ollama models. The installed Phase 7 version remains the stable release.

Phase 8.2 supports staged static web projects. Choose a dedicated folder containing only project sources you want the local models to see. In a custom plan, specify relative HTML, CSS and JavaScript filenames and the desired changes. After approval and Start development, inspect the original and proposed files and build evidence in Activity. Checked means the temporary build passed. HTML projects also support the review flow below.

Phase 8.3 checks HTML pages at startup in headless Chrome. Open **Activity** to compare failed attempts and inspect browser evidence. A file gets up to two repairs across its checks. If both fail, Jarvis stops and retains the proposals for review. Source-only projects skip Chrome. A successful repair may offer **Save project lesson**. Review the text before saving it for future coding in that project. Use **Forget lesson** to stop reuse.

### Trying a custom web prototype

In Plan, describe the app and let Jarvis choose the files, or put one explicit assignment such as `@file index.html` on its own line in scope. In checks, you can include up to 20 browser steps, each on a separate line. Use element IDs and sample values. For example, a note app could use these steps.

```text
@browser fill #note Buy milk
@browser click #save
@browser reload
@browser contains #notes Buy milk
```

After the checks pass, choose **Activity → Open prototype**. Chrome opens a dedicated local profile for the project. Test data from the automated checks stays separate. Preview data persists between launches and revisions. Use synthetic data during review. **Approve and apply** writes a separate version folder in the project. Later approved revisions can produce a new version automatically after verification. A conflict stops application. The original source and previous versions remain in place.

Run `node release-tests/expense.mjs` for the live expense acceptance exercise using Ollama, OpenCode and Chrome. It creates a disposable test project under the ignored .test-run directory and simulates owner approval there only. No generated tracker source is bundled.

To reproduce the separate build after npm run build, run the following in PowerShell.

```powershell
node_modules/.bin/electron-builder.cmd --win dir --x64 --publish never --config.directories.output=release/phase84 --config.extraMetadata.version=0.3.3
$env:MYJARVIS_TEST_EXE=(Resolve-Path 'release/phase84/win-unpacked/MyJarvis.exe').Path
npm.cmd run test:installed
```
