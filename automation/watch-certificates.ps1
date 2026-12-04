param(
  [string]$RepositoryPath = (Split-Path -Parent $PSScriptRoot)
)

$ErrorActionPreference = "Stop"
$env:GIT_TERMINAL_PROMPT = "0"
$env:GCM_INTERACTIVE = "Never"
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
Set-Location -LiteralPath $RepositoryPath
$logPath = Join-Path $RepositoryPath "automation\certificate-watch.log"

function Write-Log([string]$Message) {
  "$(Get-Date -Format o) $Message" | Add-Content -LiteralPath $logPath -Encoding utf8
}

function Invoke-Git {
  $result = & git @args
  if ($LASTEXITCODE -ne 0) { throw "Git falhou em '$($args[0])' com código $LASTEXITCODE." }
  $result
}

$expectedOrigin = '^https://github\.com/dudsstar16/data-ai-portfolio(?:\.git)?$'
$certPath = '^curriculo/06-certificados/[^/]+\.pdf$'
$commitSubject = 'chore(content): add new certificates'
try {
  if ((Invoke-Git remote get-url origin) -notmatch $expectedOrigin) { throw "O origin não corresponde ao portfólio." }
  if ((Invoke-Git branch --show-current) -ne 'master') { Write-Log "Aguardando a branch master."; exit 0 }

  $status = @(Invoke-Git -c core.quotepath=false status --porcelain --untracked-files=all)
  $files = @($status | Where-Object { $_.StartsWith('?? ') } | ForEach-Object { $_.Substring(3) } | Where-Object { $_ -match $certPath })
  $pending = (Invoke-Git log -1 --format=%s) -eq $commitSubject -and (Invoke-Git rev-parse HEAD) -ne (Invoke-Git rev-parse origin/master)
  if (!$files.Count -and !$pending) { exit 0 }
  if ($status.Count -ne $files.Count) { Write-Log "Aguardando o término de outras alterações locais."; exit 0 }

  Invoke-Git fetch origin master | Out-Null
  $ahead = @(Invoke-Git log --format=%s origin/master..HEAD)
  if ($ahead.Count) {
    $paths = @(Invoke-Git -c core.quotepath=false diff --name-only origin/master...HEAD)
    if ($ahead.Count -ne 1 -or $ahead[0] -ne $commitSubject -or !$paths.Count -or @($paths | Where-Object { $_ -notmatch $certPath }).Count) {
      Write-Log "Aguardando commits locais que não pertencem à automação."
      exit 0
    }
    & git merge-base --is-ancestor origin/master HEAD
    if ($LASTEXITCODE -ne 0) { Write-Log "O remoto avançou. Sincronize o commit de certificados com master."; exit 1 }
    Invoke-Git push origin HEAD:master | Out-Null
    Write-Log "Envio de certificados pendentes recuperado."
  }
  if (!$files.Count) { exit 0 }

  Invoke-Git merge --ff-only origin/master | Out-Null
  foreach ($file in $files) {
    if (!(Test-Path -LiteralPath $file -PathType Leaf) -or (Get-Item -LiteralPath $file).Attributes.HasFlag([IO.FileAttributes]::ReparsePoint)) {
      throw "O caminho não é um PDF local comum."
    }
    $stream = [IO.File]::Open($file, 'Open', 'Read', 'None')
    try {
      $header = New-Object byte[] 5
      if ($stream.Read($header, 0, 5) -ne 5 -or [Text.Encoding]::ASCII.GetString($header) -ne '%PDF-') {
        throw "PDF inválido ou ainda sendo copiado: $file"
      }
    } finally { $stream.Dispose() }
  }
  Invoke-Git add -- $files | Out-Null
  $staged = @(Invoke-Git -c core.quotepath=false diff --cached --name-only)
  if (!$staged.Count -or @(Compare-Object ($files | Sort-Object) ($staged | Sort-Object)).Count) {
    throw "Os arquivos preparados mudaram durante a execução. Confira o índice do Git."
  }
  Invoke-Git -c 'user.name=Eduarda portfolio automation' -c 'user.email=eduarda-portfolio-automation@users.noreply.github.com' commit --only -m $commitSubject -- $files | Out-Null
  Invoke-Git push origin HEAD:master | Out-Null
  Write-Log "PDFs enviados ao GitHub para análise: $($files.Count)."
} catch {
  Write-Log $_.Exception.Message
  exit 1
}
