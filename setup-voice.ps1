$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
New-Item -Type Directory -Force .voice | Out-Null
function Download($url,$file,$hash) {
  if (!(Test-Path $file) -or (Get-FileHash $file).Hash -ne $hash) {
    curl.exe -fLsS --retry 2 $url -o "$file.download"
    if ($LASTEXITCODE -or (Get-FileHash "$file.download").Hash -ne $hash) { throw "Download check failed for $file" }
    Move-Item "$file.download" $file -Force
  }
}
Download https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-bin-x64.zip .voice/bin.zip ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b
Expand-Archive .voice/bin.zip .voice/bin -Force
Download https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.en.bin .voice/tiny.bin 921e4cf8686fdd993dcd081a5da5b6c365bfde1162e72b08d75ac75289920b1f
Get-ChildItem .voice/bin -Recurse -Filter whisper-cli.exe | Select-Object FullName
