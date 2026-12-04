param(
  [string]$RepositoryPath = (Split-Path -Parent $PSScriptRoot),
  [string]$TaskName = "PortfolioDudsCertificateIngestion"
)

$ErrorActionPreference = "Stop"
$RepositoryPath = (Resolve-Path -LiteralPath $RepositoryPath).Path
$scriptPath = Join-Path $RepositoryPath "automation\watch-certificates.ps1"
$launcher = Join-Path $RepositoryPath "automation\run-certificate-watch.vbs"
if (!(Test-Path -LiteralPath $scriptPath) -or !(Test-Path -LiteralPath $launcher)) { throw "Arquivos da tarefa não encontrados." }

$account = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$action = New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\wscript.exe" -Argument "//B `"$launcher`" `"$scriptPath`" `"$RepositoryPath`""
$triggers = @(
  (New-ScheduledTaskTrigger -AtLogOn -User $account),
  (New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(5) -RepetitionInterval (New-TimeSpan -Minutes 30) -RepetitionDuration (New-TimeSpan -Days 3650))
)
$settings = New-ScheduledTaskSettingsSet -Hidden -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 10) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
$principal = New-ScheduledTaskPrincipal -UserId $account -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $triggers -Settings $settings -Principal $principal -Description "Envia certificados novos do portfólio para análise no GitHub." -Force | Out-Null
Get-ScheduledTask -TaskName $TaskName | Select-Object TaskName, State
