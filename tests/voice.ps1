$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Speech
$voice=New-Object System.Speech.Synthesis.SpeechSynthesizer
$voice.SetOutputToWaveFile("$pwd\.test-run\hello.wav")
$voice.Speak("Hello Jarvis. What is the capital of France?")
$voice.Dispose()
