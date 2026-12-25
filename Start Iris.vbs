' Startet IRIS ohne Konsolenfenster
Set s = CreateObject("WScript.Shell") : Set f = CreateObject("Scripting.FileSystemObject")
e = s.ExpandEnvironmentStrings("%USERPROFILE%") & "\.iris\laufzeit\node_modules\electron\dist\electron.exe"
If Not f.FileExists(e) Then
  MsgBox "Iris ist noch nicht installiert. Bitte zuerst install.cmd doppelklicken." & vbCrLf & vbCrLf & "Iris is not installed yet. Please run install.cmd first.", 48, "Iris Agent"
Else
  s.Run """" & e & """ """ & f.GetParentFolderName(WScript.ScriptFullName) & "\app""", 1, False
End If
