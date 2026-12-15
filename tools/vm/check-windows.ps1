# The Windows half of the clean-machine check, run inside the guest by tools/vm/check-windows.sh.
# Official Hermes (PowerShell installer) when it is missing, this plugin installed the way the README says, the
# plugin doctor, and — when the host's model is tunnelled to 127.0.0.1:$ModelPort — two real agent turns through
# the plugin's tools; the plan is then read straight from the plugin database.
param([string]$Source, [int]$ModelPort = 0, [string]$Model = '', [switch]$WithModel)
if ($WithModel -and ($ModelPort -le 0 -or -not $Model)) { throw '-WithModel needs -ModelPort and -Model' }
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
function Step($text) { "`n== $text" }

Step 'Hermes, as a person installs it on Windows (official PowerShell installer)'
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'User') + ';' + $env:Path
if (-not (Get-Command hermes -ErrorAction SilentlyContinue)) {
    & ([scriptblock]::Create((Invoke-RestMethod https://hermes-agent.nousresearch.com/install.ps1))) `
        -NonInteractive -SkipSetup -SkipBrowser -SkipComputerUse -NoGatewayService *> "$HOME\hermes-install.log"
    $env:Path = [Environment]::GetEnvironmentVariable('Path', 'User') + ';' + $env:Path
}
hermes --version | Select-Object -First 1

Step 'the plugin, as the README says (from the served repo instead of GitHub)'
hermes plugins remove hermes-orchestrator *> $null  # takes no -y: with one it refuses and removes nothing
Remove-Item -Recurse -Force "$env:LOCALAPPDATA\hermes\plugin-data\hermes-orchestrator" -ErrorAction SilentlyContinue
hermes plugins install $Source --enable 2>&1 | Select-String -Pattern 'Installed|enabled|rror'
hermes plugins doctor hermes-orchestrator 2>&1 | Select-Object -Last 3

if ($WithModel) {
    Step "two real agent turns through the plugin's tools (model $Model, tunnelled from the host)"
    hermes config set model.provider custom | Out-Null
    hermes config set model.base_url "http://127.0.0.1:$ModelPort/v1" | Out-Null
    hermes config set model.default $Model | Out-Null
    hermes config set approvals.mode off | Out-Null
    $envFile = "$env:LOCALAPPDATA\hermes\.env"
    if (-not (Test-Path $envFile) -or -not (Select-String -Path $envFile -Pattern OPENAI_API_KEY -Quiet)) {
        Add-Content -Path $envFile -Value 'OPENAI_API_KEY=local-no-key' -Encoding utf8
    }
    Set-Location $env:TEMP
    # Windows PowerShell 5.1 drops inner double quotes when it starts a native program, so they are escaped.
    $first = 'Use the orchestrator_status tool (find it with tool_search if it is not listed) and report exactly: the plugin version it reports and how many workflows exist. Answer in one short line.'
    hermes chat -Q --oneshot -q $first | Select-Object -Last 1
    $second = 'Step 1: call orchestrator_define_workflow with key "win-smoke", title "Windows smoke" and a graph with two nodes: {"id":"hello","type":"task","title":"Say hello","prompt":"Write hello.txt"} and {"id":"end","type":"terminal","title":"Done"}, plus one edge from hello to end. Step 2: call orchestrator_status. Report in one line: whether step 1 succeeded, the revision it stored, and the workflow count from step 2.'
    hermes chat -Q --oneshot -q $second.Replace('"', '\"') | Select-Object -Last 1

    Step "the plan, read straight from the guest's plugin database"
    $py = Get-ChildItem "$env:LOCALAPPDATA\hermes\installs" -Recurse -Filter python.exe -ErrorAction SilentlyContinue |
        Where-Object { $_.FullName -match 'venv\\Scripts' } | Select-Object -First 1 -ExpandProperty FullName
    $db = "$env:LOCALAPPDATA\hermes\plugin-data\hermes-orchestrator\data.db"
    $read = "import sqlite3,sys; c=sqlite3.connect(sys.argv[1]); print(c.execute('select key, title, status from workflow').fetchall())"
    Start-Process -FilePath $py -ArgumentList @('-c', "`"$read`"", "`"$db`"") -NoNewWindow -Wait
} else {
    Step 'no model tunnelled — the agent turns are skipped (install and doctor still ran)'
}
