If WScript.Arguments.Count <> 2 Then WScript.Quit 2
Set Shell = CreateObject("WScript.Shell")
Quote = Chr(34)
Command = "powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -File " _
    & Quote & WScript.Arguments(0) & Quote & " -RepositoryPath " _
    & Quote & WScript.Arguments(1) & Quote
WScript.Quit Shell.Run(Command, 0, True)
