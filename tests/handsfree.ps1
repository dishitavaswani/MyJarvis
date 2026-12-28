param([string]$Folder)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Speech
$voice=New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
  $samples=@{
    wake='Hey Jarvis, what is the capital of France?'
    japan='Hey Jarvis, what is the capital of Japan?'
    next='What is the capital of Japan?'
    stop='Hey Jarvis, stop.'
    pause='Hey Jarvis, wait.'
    disable='Hey Jarvis, stop listening.'
  }
  foreach($name in $samples.Keys){
    $voice.SetOutputToWaveFile((Join-Path $Folder "$name.wav"))
    $voice.Speak($samples[$name])
    $voice.SetOutputToNull()
  }
} finally {$voice.Dispose()}
