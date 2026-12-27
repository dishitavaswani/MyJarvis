# Prepare a disposable guest with no network and one read-only installer folder.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$build = Join-Path $root 'release\phase212'
$source = Join-Path $build 'invite-2.1.2\MyJarvis-Setup.exe'
$hash = (Get-FileHash -LiteralPath $source).Hash
if ($hash -ne ((Get-Content (Join-Path $build 'invite-2.1.2\SHA256.txt') -Raw) -split '\s+')[0]) {
  throw 'Installer checksum mismatch'
}
$inputDir = New-Item -ItemType Directory -Path (Join-Path $root ('.test-run\guest-' + [guid]::NewGuid()))
Copy-Item -LiteralPath $source -Destination $inputDir.FullName
# Test fixture only. This ZIP is separately acquired and must never enter the invite folder.
$name = 'electron-v45.8.2-win32-x64.zip'
$archive = Get-ChildItem (Join-Path $env:LOCALAPPDATA 'electron\Cache') -Filter $name -Recurse -File | Select-Object -First 1
if (!$archive -or (Get-FileHash $archive.FullName).Hash -ne '995589212D0DACEB6E37E828DCC565765C343ABA9BF2B7ACBC4F912C8B1BE3B3') {
  throw 'A verified local Electron test fixture is required'
}
Copy-Item -LiteralPath $archive.FullName -Destination $inputDir.FullName
$guest = @'
$ErrorActionPreference = 'Stop'
$file = Join-Path $env:TEMP 'MyJarvis-Setup.exe'
Copy-Item -LiteralPath 'C:\JarvisTest\MyJarvis-Setup.exe' -Destination $file
if ((Get-FileHash $file).Hash -ne 'EXPECTED_HASH') {throw 'Installer changed'}
$dir = Join-Path $env:LOCALAPPDATA 'Programs\MyJarvis'
$zip = Join-Path $env:TEMP 'electron-v45.8.2-win32-x64.zip'
function Test-JarvisInstaller([int]$expected) {
  $p = Start-Process -FilePath $file -ArgumentList '/S' -WindowStyle Hidden -Wait -PassThru
  Add-Content "$env:TEMP\jarvis-results.txt" $p.ExitCode
  if ($p.ExitCode -ne $expected) {throw "Unexpected setup exit $($p.ExitCode)"}
  if ($expected -and (Test-Path "$dir\MyJarvis.exe")) {throw 'Unexpected installation'}
  Add-Content "$env:TEMP\jarvis-checks.txt" $expected
}
if ((Test-Path $zip) -or (Test-Path "$dir\MyJarvis.exe")) {throw 'Expected a fresh guest'}
Test-JarvisInstaller 41
Set-Content -LiteralPath $zip -Value 'test corruption'
Test-JarvisInstaller 42
Copy-Item -LiteralPath 'C:\JarvisTest\electron-v45.8.2-win32-x64.zip' -Destination $zip -Force
Test-JarvisInstaller 0
if ((Get-Content "$dir\resources\app\package.json" -Raw | ConvertFrom-Json).version -ne '2.1.2') {throw 'Version mismatch'}
if ((Get-FileHash "$dir\ffmpeg.dll").Hash -ne '267CB4E0F138E1461555F44030EE9A175FDE05638ED9E106CA912BC3E4DE4AD1') {throw 'Local runtime mismatch'}
Add-Content "$env:TEMP\jarvis-checks.txt" 'verified'
if (!(Get-Process MyJarvis -ErrorAction SilentlyContinue)) {Start-Process -FilePath "$dir\MyJarvis.exe" -WindowStyle Hidden}
'@
$command = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($guest.Replace('EXPECTED_HASH',$hash)))
$config = Join-Path $build 'Offline-test.wsb'
@"
<Configuration>
  <Networking>Disable</Networking>
  <ClipboardRedirection>Disable</ClipboardRedirection>
  <AudioInput>Disable</AudioInput>
  <VideoInput>Disable</VideoInput>
  <PrinterRedirection>Disable</PrinterRedirection>
  <MemoryInMB>8192</MemoryInMB>
  <MappedFolders><MappedFolder>
    <HostFolder>$([Security.SecurityElement]::Escape($inputDir.FullName))</HostFolder>
    <SandboxFolder>C:\JarvisTest</SandboxFolder>
    <ReadOnly>true</ReadOnly>
  </MappedFolder></MappedFolders>
  <LogonCommand><Command>powershell.exe -NoProfile -NonInteractive -EncodedCommand $command</Command></LogonCommand>
</Configuration>
"@ | Set-Content -LiteralPath $config -Encoding UTF8
$config
