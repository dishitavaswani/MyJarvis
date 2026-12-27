; The recipient supplies this unmodified archive. Never embed it with File.
!define RUNTIME_ZIP "electron-v45.8.2-win32-x64.zip"
!define RUNTIME_SHA "995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3"

!macro customInit
  ; Validate and stage before electron-builder can remove an earlier installation.
  InitPluginsDir
  StrCpy $2 45
  IfFileExists "$EXEDIR\${RUNTIME_ZIP}" runtimeFound
    MessageBox MB_OK|MB_ICONINFORMATION "Get ${RUNTIME_ZIP} from Electron's official GitHub release v45.8.2. Leave it zipped beside this installer and try again. See Start here.txt." /SD IDOK
    SetErrorLevel 41
    Quit
  runtimeFound:
  System::Call 'kernel32::SetEnvironmentVariable(t "JARVIS_ARCHIVE", t "$EXEDIR\${RUNTIME_ZIP}") i.r0'
  StrCmp $0 0 runtimeError
  System::Call 'kernel32::SetEnvironmentVariable(t "JARVIS_STAGE", t "$PLUGINSDIR\runtime") i.r0'
  StrCmp $0 0 runtimeError
  ; Paths stay out of PowerShell code. Hold a read lock through extraction.
  StrCpy $2 46
  nsExec::ExecToStack '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -Command "try { $$ErrorActionPreference = $\'Stop$\'; Add-Type -AssemblyName System.IO.Compression.FileSystem; $$f=[IO.File]::OpenRead($$env:JARVIS_ARCHIVE); if ([BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($$f)).Replace($\'-$\',$\'$\') -ne $\'${RUNTIME_SHA}$\') { exit 42 }; [IO.Compression.ZipFile]::ExtractToDirectory($$env:JARVIS_ARCHIVE,$$env:JARVIS_STAGE) } catch { exit 43 } finally { if ($$f) { $$f.Dispose() } }"'
  Pop $0
  Pop $1
  StrCmp $0 "42" 0 +2
  StrCpy $2 42
  StrCmp $0 "43" 0 +2
  StrCpy $2 43
  StrCmp $0 "0" 0 runtimeError
  StrCpy $2 47
  IfFileExists "$PLUGINSDIR\runtime\ffmpeg.dll" 0 runtimeError
  StrCpy $2 48
  ClearErrors
  Rename "$PLUGINSDIR\runtime\electron.exe" "$PLUGINSDIR\runtime\MyJarvis.exe"
  Rename "$PLUGINSDIR\runtime\LICENSE" "$PLUGINSDIR\runtime\LICENSE.electron.txt"
  ; Electron's sample app is unrelated to MyJarvis.
  Rename "$PLUGINSDIR\runtime\resources" "$PLUGINSDIR\sample"
  IfErrors runtimeError runtimeReady
  runtimeError:
    MessageBox MB_OK|MB_ICONSTOP "Could not verify or extract the official Electron ZIP. Check its version and checksum, Windows PowerShell access and disk space." /SD IDOK
    SetErrorLevel $2
    Quit
  runtimeReady:
!macroend

!macro customInstall
  ClearErrors
  CopyFiles /SILENT "$PLUGINSDIR\runtime\*.*" "$INSTDIR"
  IfErrors copyFailed
  IfFileExists "$INSTDIR\MyJarvis.exe" 0 copyFailed
  IfFileExists "$INSTDIR\ffmpeg.dll" 0 copyFailed
  IfFileExists "$INSTDIR\locales\en-US.pak" runtimeCopied
  copyFailed:
    MessageBox MB_OK|MB_ICONSTOP "Runtime installation failed. Check disk space and run setup again." /SD IDOK
    SetErrorLevel 44
    Abort
  runtimeCopied:
!macroend
