# Prepare a disposable guest with no network and one read-only installer folder.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$build = Join-Path $root 'release\phase211'
$source = Join-Path $build 'invite-2.1.1\MyJarvis-Setup.exe'
$hash = (Get-FileHash -LiteralPath $source).Hash
if ($hash -ne ((Get-Content (Join-Path $build 'invite-2.1.1\SHA256.txt') -Raw) -split '\s+')[0]) {
  throw 'Installer checksum mismatch'
}
$inputDir = New-Item -ItemType Directory -Path (Join-Path $root ('.test-run\guest-' + [guid]::NewGuid()))
Copy-Item -LiteralPath $source -Destination $inputDir.FullName
$guest = @'
$ErrorActionPreference = 'Stop'
$file = Join-Path $env:TEMP 'MyJarvis-Setup.exe'
Copy-Item -LiteralPath 'C:\JarvisTest\MyJarvis-Setup.exe' -Destination $file
if ((Get-FileHash $file).Hash -ne 'EXPECTED_HASH') {throw 'Installer changed'}
$p = Start-Process -FilePath $file -ArgumentList '/S' -WindowStyle Hidden -Wait -PassThru
if ($p.ExitCode) {throw 'Installation failed'}
$dir = Join-Path $env:LOCALAPPDATA 'Programs\MyJarvis'
if ((Get-Content "$dir\resources\app\package.json" -Raw | ConvertFrom-Json).version -ne '2.1.1') {throw 'Version mismatch'}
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
