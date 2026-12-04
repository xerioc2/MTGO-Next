param([switch]$UseExistingServer,[ValidateSet('first','first-double','combo','trample','prevent','targets','target-partial','target-all','repeat','revise','replace-exile','replace-library')][string[]]$Only=@('first','first-double','combo','trample','prevent','targets','target-partial','target-all','repeat','revise','replace-exile','replace-library'))
$ErrorActionPreference='Stop'
$workspace=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
Add-Type -Path (Join-Path $PSScriptRoot 'OwnedProcessJob.cs')
function Listening([int]$port){$socket=New-Object Net.Sockets.TcpClient;try{$socket.Connect('127.0.0.1',$port);return $true}catch [Net.Sockets.SocketException]{return $false}finally{$socket.Dispose()}}
Push-Location $workspace
try{foreach($fixture in $Only){
    if(Listening 5280){throw 'Existing bridge occupies the test port; stop its owner before this suite.'}
    $runPath=Join-Path $workspace ('.local/m24-runs/'+[Guid]::NewGuid().ToString());New-Item -ItemType Directory -Force $runPath|Out-Null
    $job=New-Object OwnedProcessJob;$supervisor=$null;$ownership=$null
    try{
        $arguments='-NoProfile -ExecutionPolicy Bypass -File "'+(Join-Path $PSScriptRoot 'Run-LocalEngine.ps1')+'" -TestControl -Scenario m24-'+$fixture
        if($UseExistingServer){$arguments+=' -UseExistingServer'}
        $supervisor=Start-Process powershell.exe -ArgumentList $arguments -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $runPath 'supervisor.out.log') -RedirectStandardError (Join-Path $runPath 'supervisor.err.log');$job.Assign($supervisor)
        $deadline=[DateTime]::UtcNow.AddSeconds(170)
        while(!$ownership){
            if($supervisor.HasExited -or [DateTime]::UtcNow -gt $deadline){throw ('Fixture startup failed: '+$fixture+'; logs '+$runPath)}
            foreach($file in Get-ChildItem (Join-Path $workspace '.local/engine-runs/*/ownership.json')){
                $candidate=Get-Content -LiteralPath $file.FullName -Raw|ConvertFrom-Json
                if($candidate.supervisorPid -eq $supervisor.Id){$ownership=Split-Path $file.FullName;break}
            }
            if(!$ownership){Start-Sleep -Milliseconds 200}
        }
        Write-Output ('RUN real-engine/browser '+$fixture)
        if(@('first','first-double','combo','trample','prevent') -contains $fixture){& node spikes/xmage/m24-combat.mjs $fixture}
        elseif($fixture.StartsWith('replace-')){& node spikes/xmage/m24-replacements.mjs $fixture.Substring(8)}
        else{& node spikes/xmage/m24-targets.mjs $fixture}
        if($LASTEXITCODE -ne 0){throw ('Real-engine assertion failed: '+$fixture)}
    }finally{
        if($ownership){[IO.File]::WriteAllText((Join-Path $ownership 'control'),'stop')}
        if($supervisor){$supervisor.WaitForExit(12000)|Out-Null};$job.Dispose()
    }
}}finally{Pop-Location}
