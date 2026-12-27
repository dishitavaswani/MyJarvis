# MyJarvis private preview review

## 2.1.2 app-only distribution

**Only the audited 2.1.2 invite folder is a candidate for private sharing.** Its installer does not contain Electron, Chromium or an FFmpeg binary. Each recipient obtains the official Electron Windows x64 ZIP independently from [Electron v45.8.2](https://github.com/electron/electron/releases/tag/v45.8.2). Setup checks that ZIP and assembles the runtime on the recipient's own PC. It preserves LICENSE.electron.txt and LICENSES.chromium.html. The installed DLL is separate and replaceable. Setup performs no ongoing runtime integrity enforcement. The ZIP itself is never included in the four-file handoff.

### What the owner can stage

Use only the four files in release/phase212/invite-2.1.2 after verifying the checksums and reviewing the recipients. They are MyJarvis-Setup.exe, SHA256.txt, Notices.txt and Start here.txt. Keep the folder restricted and communicate the installer checksum independently. The browser and model downloads in the guide are for the recipient to perform. Do not resend or mirror the runtime ZIP. Never distribute win-unpacked, a copied installation, the Sandbox fixture or any older installer. Do not restrict recipients' rights to modify or debug third-party libraries. Keep the repository private. Installed application code remains inspectable. No signing, publishing or recipient access is implied by a passing audit.

### Basis and limits

The [FFmpeg compliance checklist](https://ffmpeg.org/legal.html) calls for corresponding source for a distributed binary. [LGPL 2.1 sections 4 through 6](https://opensource.org/license/lgpl-2-1) address object-code distribution and linking. The chosen packaging removes the runtime from the owner's transfer. MyJarvis application code runs through Electron and does not link directly against FFmpeg. Do not rely on a link to a generic FFmpeg source tree to clear an older installer. Any future distribution of the runtime needs a new review of the exact code, build settings, patches, notices and applicable licenses. This technical review does not certify all legal rights, codec patent issues or unrelated dependencies.

### Offline evidence

- Installer SHA-256 41761F8E0653257B95AA8152DFE54ACE247F9A16A7554CFDD9BB560A91338648. The audit checked the outer installer helpers, extracted its embedded 7z and compared the full 156-file application tree by path and SHA-256. The same audit rejected the old 2.1.1 package.
- The cached upstream ZIP matched 995589212D0DACEB6E37E828DCC565765C343ABA9BF2B7ACBC4F912C8B1BE3B3. The isolated guest received this independent fixture and the installer via a read-only test folder. Networking was disabled. Silent setup rejected absent and altered archives (41 and 42), accepted the verified archive, and installed 2.1.2. The resulting local FFmpeg DLL matched 267CB4E0F138E1461555F44030EE9A175FDE05638ED9E106CA912BC3E4DE4AD1.
- The wizard and offline chat opened. A bad upgrade archive was rejected without removing the running app or its chat database. Silent uninstall removed the app while retaining the test profile. The guest was discarded. No live prerequisite downloads or public uploads were tested.

## Historical releases

Hold every earlier build. The following findings apply to their all-in-one packages.

## 2.1.1 offline verification

The reviewed 2.1.1 installer SHA-256 is 56D46DF35E5F2DB9F242351C3D5032251E3F989449FCBA1D297FDBDC76A9BA04. A new disconnected Windows Sandbox received the installer only. Silent installation passed. The guest had neither WinGet nor MSVCP140.dll. The installed file resources/app/dist/Notices.txt included OpenAI attribution. Electron and Chromium notices were present. The voice directory excluded llama.dll, parakeet.dll and SDL2.dll. The build now includes only the Whisper CLI, whisper.dll, GGML libraries and the tiny.en model for voice input.

All nine wizard rows appeared. The official Microsoft fallback was available and all opt-ins remained unchecked. Refresh, offline entry and a forced restart with a synthetic draft passed. Enabling push-to-talk in chat correctly returned a Visual C++ warning. The microphone stayed off and no Whisper process was running. No sign-in shortcut was added. Silent removal cleared the app and Start menu shortcut while retaining the disposable chat database. The guest was discarded. Host Jarvis 2.0.0 and its --tray shortcut remained in place.

Simulated tests cover WinGet dispatch, cancellation, fallback URL and retry. No real downloads were tested. Before sharing, review the matching FFmpeg source and other licensing items below. Interactive installer and networked clean-PC tests remain separate. This build is an internal preview.

## 2.1.0 baseline evidence

The reviewed installer SHA-256 is 8FD80B32C92DFD6EBE18137997B4A309E5B0A23BC39C9FF9C27B114CF6D205C2. Review used the corresponding win-unpacked tree and the staged installer checksum. Verify the installed tree in a clean guest before release.

- The Electron 45.8.2 tree contains LICENSE.electron.txt and LICENSES.chromium.html. Preserve both. [Electron dependencies](https://github.com/electron/electron/blob/v45.8.2/DEPS) identify Chromium 156.0.8078.159. The package includes ffmpeg.dll. The Chromium notices contain FFmpeg license text. Identify the exact build, patches, configuration and licenses, and provide the corresponding FFmpeg source with the binary distribution as applicable. Do not assume an upstream homepage satisfies this. See [FFmpeg compliance guidance](https://ffmpeg.org/legal.html). Also check other copyleft entries in Chromium and the installer plugins against the [NSIS license](https://nsis.sourceforge.io/License).
- React, React DOM, Scheduler, Lucide, Lodash, esbuild and Playwright licenses are in the staged Notices.txt. Playwright also includes NOTICE and ThirdPartyNotices.txt in the payload. Those two are now copied to the staged notices. Keep applicable notices with every copy, including standalone installers. The external file is not automatically installed.
- The tiny.en file matches the pinned SHA-256 in setup-voice.ps1. [OpenAI](https://github.com/openai/whisper#license) covers its model weights under MIT. The model is the [GGML conversion](https://huggingface.co/ggerganov/whisper.cpp). All 16 packaged voice executables and DLLs matched files in the pinned [b5907 archive](https://github.com/ggml-org/whisper.cpp/releases/tag/b5907). Added the OpenAI and [whisper.cpp](https://github.com/ggml-org/whisper.cpp/blob/b5907/LICENSE) MIT notices to the local sidecar. Verify any further conversion and component notices.
- The broad DLL pattern also includes llama.dll, parakeet.dll and SDL2.dll 2.28.5. No separate Parakeet model was found. Do not assume the archive license settles every component. Check exact component revisions and [SDL terms](https://github.com/libsdl-org/SDL/blob/release-2.28.5/LICENSE.txt), or narrow the file list and rerun speech tests. Check Visual C++ runtime availability in a clean guest. Binary strings reference MSVCP140 and VCRUNTIME140 libraries.
- The wizard requests Ollama, Python, Node.js, Chrome, OpenCode and Qwen models separately. These are not supplied as full packages in the invite folder. Leave their downloads and vendor agreements with each recipient. Recheck terms if bundling them later. Keep all third-party license and attribution materials with the release and review any proprietary assets before approving it.

## 2.1.0 original Windows Sandbox test

After the host restart, release/phase21/Offline-test.wsb ran with an 8 GiB disposable guest. Only the installer folder was mapped read-only. Networking, clipboard, microphone, camera and printer redirection were disabled. The host provisioned its Windows Sandbox client on first launch. No prerequisite or model downloads were attempted in the guest.

- Passed checksum, silent per-user install, installed version and presence of the Electron and Chromium notices. The external Notices.txt was not part of the installer.
- Failed the standalone Whisper CLI help probe twice. The Windows loader reported MSVCP140.dll missing. System32 also lacked VCRUNTIME140.dll and VCRUNTIME140_1.dll. The first probe blocked the test script before its app launch. This was a voice dependency failure, not an installer failure. Close the probe before continuing. Detect missing runtimes, explain remediation and prevent a broken voice launch before distributing.
- Guest WinGet was absent. The wizard showed Needs WinGet, eight rows, an offline route and three unchecked choices. Refresh completed and model testing was disabled. The Open Jarvis action opened chat with no available model, muted speech and disabled push-to-talk. A forced restart preserved a synthetic draft and these settings without replaying setup or adding a sign-in link.
- Silent uninstall removed the application directory and Start menu shortcut. The chat database remained in the guest user profile. The guest was then discarded. The host retained version 2.0.0 and --tray startup.

Remaining checks include the interactive NSIS flow, voice after runtime remediation, a working WinGet path, interrupted prerequisite downloads and real inference on a new PC. The owner requested offline testing only. Obtain approval before online testing. Keep distribution paused for the license items above.
