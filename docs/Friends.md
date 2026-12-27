# MyJarvis 2.1.2 for Windows

This private preview is for invited testers on Windows 11 x64. Keep the files private. You do not need GitHub access or a developer account.

## Install

1. Sign in to Google Drive with the invited account. Download the setup file and checksum. Keep the setup file in a separate local folder.
2. Check the file with `Get-FileHash .\MyJarvis-Setup.exe` in PowerShell and compare the SHA-256 with the one you received directly from the owner. This personal build is unsigned. Stop if the values differ or Windows blocks installation.
3. Get electron-v45.8.2-win32-x64.zip directly from the official Electron release https://github.com/electron/electron/releases/tag/v45.8.2 (Windows x64, about 159 MB). Keep this ZIP intact beside MyJarvis-Setup.exe. The installer checks its SHA-256 against 995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3 before it installs anything. Do not use a standalone DLL or a different runtime version.
4. Close any running MyJarvis instance. If upgrading, back up your closed profile and project folders first. Run the installer and launch MyJarvis from Start.
5. On a new profile, open **Set up Jarvis**. Start with Ollama and the recommended chat model. Review each installation request and its publisher. Downloads use your network and storage. Model sizes are estimates. You can skip any optional feature.
6. Choose **Test local reply**. Spoken responses, F8 microphone access and startup in the tray are separate opt-ins. Select **Open Jarvis**. Try asking a short question. Ctrl+Alt+J summons the floating assistant.

The installer never downloads Electron. Setup uses the runtime you obtained to assemble a local installation, including Electron's FFmpeg library. Keep the installed folder private. You can remove your local copy of the ZIP after setup. A reinstall needs the same official ZIP.

## If a step fails

- If runtime verification fails, check the ZIP filename and checksum, free disk space and access to Windows PowerShell. Avoid renaming a different archive. If access is restricted, contact the owner.

- Start Ollama and refresh. If you just installed a tool, quit Jarvis from its tray icon and restart it to reload PATH. Use the tray menu **Check setup and models** to retry.
- If you see **No WinGet**, select **Official site** to review the provider page in your browser. Install the Windows x64 version manually, or update App Installer through the Microsoft Store. Some installers require administrator consent or manual license review. Ask the owner for help with a blocked package.
- If F8 is unavailable, install the Microsoft Visual C++ x64 runtime from setup or the [Microsoft instructions](https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist). Refresh setup and opt into the microphone. Spoken replies work separately. You can use text without a microphone.
- Optional features use Python 3, Chrome, Node.js 26 or newer, the pinned OpenCode CLI and a coding model. Tool detection does not guarantee a full project build. Use the default Windows install paths.
- If chat runs slowly, close other applications or try the smaller 2B model. Check the space on your actual Ollama drive before downloading.

Your chats and settings start in your own Windows profile. The owner does not receive them through Drive. Account connections, web requests and cloud sharing are separate choices. Never send your database, tokens or microphone recordings with a bug report. Share only the app version, failed step and a redacted error message.
