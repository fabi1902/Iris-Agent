param($ziel, [string[]]$saetze)
Add-Type -A System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.SelectVoice('Microsoft Hedda Desktop'); $s.SetOutputToWaveFile($ziel, (New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(48000, 'Sixteen', 'Mono')))
$b = New-Object System.Speech.Synthesis.PromptBuilder; $b.AppendBreak([TimeSpan]::FromSeconds(1)); foreach ($t in $saetze) { $b.AppendText($t); $b.AppendBreak([TimeSpan]::FromSeconds(3.2)) }; $s.Speak($b); $s.Dispose()
