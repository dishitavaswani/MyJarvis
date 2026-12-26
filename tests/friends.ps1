param([string]$Folder)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Speech
$voice=New-Object System.Speech.Synthesis.SpeechSynthesizer
$format=New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000,[System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,[System.Speech.AudioFormat.AudioChannel]::Mono)
try {
  foreach($name in 'David','Zira'){
    $voice.SelectVoice("Microsoft $name Desktop")
    foreach($rate in 0,1,-1){
      $voice.Rate=$rate
      $voice.SetOutputToWaveFile((Join-Path $Folder "$name$rate.wav"),$format)
      $voice.Speak('Hey Jarvis, nice to meet you.')
      $voice.SetOutputToNull()
    }
  }
  $voice.SetOutputToWaveFile((Join-Path $Folder 'question.wav'),$format)
  $voice.Speak('What is the capital of France?')
  $voice.SetOutputToNull()
} finally {$voice.Dispose()}
