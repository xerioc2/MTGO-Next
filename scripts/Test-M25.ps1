param([switch]$UseExistingServer,[switch]$SkipStress,[switch]$NativeDiagnostics)
$ErrorActionPreference='Stop'
$workspace=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
Add-Type -Path (Join-Path $PSScriptRoot 'OwnedProcessJob.cs')
$run=Join-Path $workspace ('.local/m25-runs/'+[Guid]::NewGuid().ToString());New-Item -ItemType Directory -Force $run|Out-Null
$job=New-Object OwnedProcessJob;$supervisor=$null;$ownership=$null
Push-Location $workspace
try{
    $socket=New-Object Net.Sockets.TcpClient
    try{$socket.Connect('127.0.0.1',5280);throw 'Stop the current owned bridge before running this suite.'}catch [Net.Sockets.SocketException]{}finally{$socket.Dispose()}
    $arguments='-NoProfile -ExecutionPolicy Bypass -File "'+(Join-Path $PSScriptRoot 'Run-LocalEngine.ps1')+'" -Scenario play -TestControl'
    if($UseExistingServer){$arguments+=' -UseExistingServer'}
    if($NativeDiagnostics){$arguments+=' -NativeDiagnostics -TraceDirectory "'+(Join-Path $workspace '.local/xmage-evidence/m271-regression-trace')+'"'}
    $supervisor=Start-Process powershell.exe -ArgumentList $arguments -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $run 'supervisor.out.log') -RedirectStandardError (Join-Path $run 'supervisor.err.log');$job.Assign($supervisor)
    $deadline=[DateTime]::UtcNow.AddSeconds(180)
    while(!$ownership){
        if($supervisor.HasExited -or [DateTime]::UtcNow -gt $deadline){throw ('Alpha engine startup failed; logs '+$run)}
        foreach($file in Get-ChildItem (Join-Path $workspace '.local/engine-runs/*/ownership.json')){if((Get-Content -LiteralPath $file.FullName -Raw|ConvertFrom-Json).supervisorPid -eq $supervisor.Id){$ownership=Split-Path $file.FullName;break}}
        if(!$ownership){Start-Sleep -Milliseconds 200}
    }
    foreach($scenario in @('three','sweep','computer')){& node spikes/xmage/m25-match.mjs $scenario;if($LASTEXITCODE -ne 0){throw ('Full-match browser check failed: '+$scenario)}}
    if(!$SkipStress){& node spikes/xmage/m25-match.mjs stress;if($LASTEXITCODE -ne 0){throw 'Long game/large battlefield check failed'}}
    & node spikes/xmage/m25-decks.mjs;if($LASTEXITCODE -ne 0){throw 'Native deck validation checks failed'}
    & node spikes/xmage/api-security.mjs;if($LASTEXITCODE -ne 0){throw 'API security checks failed'}
    Write-Output 'PASS alpha match suite. Evidence is in .local/xmage-evidence. Test decks remain in the selected library.'
}finally{
    if($ownership){[IO.File]::WriteAllText((Join-Path $ownership 'control'),'stop')}
    if($supervisor){$supervisor.WaitForExit(12000)|Out-Null};$job.Dispose();Pop-Location
}
