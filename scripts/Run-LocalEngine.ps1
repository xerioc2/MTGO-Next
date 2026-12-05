param([string]$SpikeRoot=(Join-Path ([IO.Path]::GetTempPath()) 'mtgonext-xmage-1.4.63v2'),[ValidateSet('play','default','smoke','triggers','combat','advanced','mana','stack','effects','m24-first','m24-first-double','m24-combo','m24-trample','m24-prevent','m24-targets','m24-target-partial','m24-target-all','m24-repeat','m24-revise','m24-replace-exile','m24-replace-library','m26-modal','m26-phyrexian','m27-payment')][string]$Scenario='play',[switch]$UseExistingServer,[switch]$TestControl,[switch]$Restore,[switch]$DisableBridgeRecovery,[switch]$ForgetRecovery,[ValidateRange(0,5)][int]$MaxBridgeRestores=3,[string]$TraceDirectory,[switch]$NativeDiagnostics)
$ErrorActionPreference='Stop'
$workspace=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
if($TraceDirectory){$TraceDirectory=[IO.Path]::GetFullPath($TraceDirectory);if(!$TraceDirectory.StartsWith((Join-Path $workspace '.local')+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)){throw 'Trace directory must remain in workspace .local.'};New-Item -ItemType Directory -Force $TraceDirectory|Out-Null}
Add-Type -Path (Join-Path $PSScriptRoot 'OwnedProcessJob.cs')
$serverJob=New-Object OwnedProcessJob
$bridgeJob=New-Object OwnedProcessJob
if($SpikeRoot.IndexOfAny([IO.Path]::GetInvalidPathChars()) -ge 0){throw 'Invalid runtime directory.'}
$run=Join-Path $workspace ('.local/engine-runs/'+[Guid]::NewGuid().ToString())
New-Item -ItemType Directory -Force $run | Out-Null
$serverProcess=$null;$bridgeProcess=$null;$sessionId=$null;$stopRequested=$false;$recoveryAttempts=0
function Listening([int]$port){$socket=New-Object Net.Sockets.TcpClient;try{$socket.Connect('127.0.0.1',$port);return $true}catch [Net.Sockets.SocketException]{return $false}finally{$socket.Dispose()}}
function Launch([string]$script,[string]$extra,[string]$label){
    if($TraceDirectory){$extra+=' -TraceDirectory "'+$TraceDirectory+'" '}
    if($NativeDiagnostics){$extra+=' -NativeDiagnostics '}
    $arguments='-NoProfile -ExecutionPolicy Bypass -File "'+(Join-Path $workspace $script)+'" -SpikeRoot "'+$SpikeRoot+'" '+$extra
    return Start-Process powershell.exe -ArgumentList $arguments -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $run ($label+'.out.log')) -RedirectStandardError (Join-Path $run ($label+'.err.log'))
}
function BridgeFlags([string]$extra){
    if($Scenario -eq 'play' -and !$DisableBridgeRecovery -and $recoveryAttempts -lt $MaxBridgeRestores){$extra+=' -ManagedRecovery'}
    if($TestControl){$extra+=' -TestControl'}
    if($TestControl -and $env:MTGONEXT_TEST_DELAY_RESTORE_START -eq '1'){$extra+=' -DelayRestoreStart'}
    return $extra
}
try{
    if(Listening 5280){throw 'Bridge port already occupied; no process was adopted or terminated.'}
    if($UseExistingServer){if(!(Listening 17181)-or !(Listening 17182)){throw 'Requested existing server is unavailable.'}}
    else{
        if((Listening 17181)-or(Listening 17182)){throw 'Server ports occupied. Explicitly select -UseExistingServer or stop the owned server.'}
        $serverProcess=Launch 'spikes/xmage/RunServer.ps1' '' 'server'
        $serverJob.Assign($serverProcess)
        $deadline=[DateTime]::UtcNow.AddSeconds(120)
        while(!(Listening 17181)){if($serverProcess.HasExited -or [DateTime]::UtcNow -gt $deadline){throw 'Owned server did not become ready; inspect the local run logs.'};Start-Sleep -Milliseconds 250}
    }
    $bridgeExtra='-Scenario '+$Scenario
    if($Restore){if(!$UseExistingServer){throw 'Explicit restoration requires the original running server (-UseExistingServer).'};$bridgeExtra+=' -Restore'}
    if($ForgetRecovery){$bridgeExtra+=' -ForgetRecovery'}
    $bridgeProcess=Launch 'spikes/xmage/RunBridge.ps1' (BridgeFlags $bridgeExtra) 'bridge'
    $bridgeJob.Assign($bridgeProcess)
    $deadline=[DateTime]::UtcNow.AddSeconds(45)
    while(!(Listening 5280)){if($bridgeProcess.HasExited -or [DateTime]::UtcNow -gt $deadline){throw 'Owned bridge did not become ready; inspect the local run logs.'};Start-Sleep -Milliseconds 250}
    $credentialPath=Join-Path $workspace '.local/xmage-private/credentials.json'
    $sessionId=(Get-Content $credentialPath -Raw|ConvertFrom-Json).sessionId
    @{supervisorPid=$PID;serverOwned=(!$UseExistingServer);serverPid=if($serverProcess){$serverProcess.Id}else{$null};bridgePid=$bridgeProcess.Id;sessionId=$sessionId;scenario=$Scenario;testControls=[bool]$TestControl}|ConvertTo-Json|Set-Content (Join-Path $run 'ownership.json')
    Write-Output 'Local engine ready. Ctrl+C closes the owned bridge and any server started by this supervisor. No actions are replayed.'
    while($true){
        if($serverProcess -and $serverProcess.HasExited){
            @{reason='engineLost';sessionId=$sessionId;utc=[DateTime]::UtcNow.ToString('O')}|ConvertTo-Json|Set-Content -LiteralPath (Join-Path $workspace '.local/xmage-private/lifecycle.json') -Encoding UTF8
            throw 'Owned rules-engine process exited. The active match is lost; it cannot be rebuilt from UI snapshots.'
        }
        if($bridgeProcess.HasExited){
            $candidate=Join-Path $workspace '.local/xmage-private/recovery.enc'
            if($DisableBridgeRecovery -or $Scenario -ne 'play' -or $recoveryAttempts -ge $MaxBridgeRestores -or !(Test-Path -LiteralPath $candidate) -or !(Listening 17181)){break}
            $recoveryAttempts++;Write-Output 'Owned bridge failed. Attempting a bounded native session restoration; no gameplay commands will be replayed.'
            $bridgeJob.Dispose();$bridgeJob=New-Object OwnedProcessJob
            $bridgeProcess=Launch 'spikes/xmage/RunBridge.ps1' (BridgeFlags '-Scenario play -Restore') ('bridge-restore-'+$recoveryAttempts);$bridgeJob.Assign($bridgeProcess)
            $deadline=[DateTime]::UtcNow.AddSeconds(45)
            while(!(Listening 5280)){if($bridgeProcess.HasExited -or [DateTime]::UtcNow -gt $deadline){throw 'Native restoration failed or timed out. The match was not reconstructed or replayed.'};Start-Sleep -Milliseconds 250}
            $sessionId=(Get-Content -LiteralPath $credentialPath -Raw|ConvertFrom-Json).sessionId
            @{supervisorPid=$PID;serverOwned=(!$UseExistingServer);serverPid=if($serverProcess){$serverProcess.Id}else{$null};bridgePid=$bridgeProcess.Id;sessionId=$sessionId;scenario=$Scenario;testControls=[bool]$TestControl;recoveryAttempts=$recoveryAttempts}|ConvertTo-Json|Set-Content (Join-Path $run 'ownership.json')
            Write-Output 'Replacement bridge is available. Fresh native callbacks establish restored decisions.'
        }
        if($TestControl -and (Test-Path (Join-Path $run 'control'))){
            $action=(Get-Content (Join-Path $run 'control') -Raw).Trim();Remove-Item -LiteralPath (Join-Path $run 'control')
            if($action -eq 'reload'){
                $credential=Get-Content -LiteralPath $credentialPath -Raw|ConvertFrom-Json
                $current=Invoke-RestMethod 'http://127.0.0.1:5280/match' -Headers @{Authorization=('Bearer '+$credential.token)} -TimeoutSec 5
                if($current.status -notin @('idle','finished','failed')){Write-Output 'Refused test reload: the active native match was left running.';continue}
                Invoke-RestMethod 'http://127.0.0.1:5280/shutdown' -Method Post -ContentType 'application/json' -Headers @{Authorization=('Bearer '+$credential.token)} -Body '{}' -TimeoutSec 5|Out-Null
                $bridgeProcess.WaitForExit(8000)|Out-Null;$bridgeJob.Dispose();$bridgeJob=New-Object OwnedProcessJob
                $recoveryAttempts=0;$bridgeProcess=Launch 'spikes/xmage/RunBridge.ps1' (BridgeFlags ('-Scenario '+$Scenario)) ('bridge-reload-'+[Guid]::NewGuid().ToString('N'));$bridgeJob.Assign($bridgeProcess)
                $deadline=[DateTime]::UtcNow.AddSeconds(45)
                while(!(Listening 5280)){if($bridgeProcess.HasExited -or [DateTime]::UtcNow -gt $deadline){throw 'Owned test bridge reload failed'};Start-Sleep -Milliseconds 250}
                $sessionId=(Get-Content -LiteralPath $credentialPath -Raw|ConvertFrom-Json).sessionId;$recoveryAttempts=0
                @{supervisorPid=$PID;serverOwned=(!$UseExistingServer);serverPid=if($serverProcess){$serverProcess.Id}else{$null};bridgePid=$bridgeProcess.Id;sessionId=$sessionId;scenario=$Scenario;testControls=$true;recoveryAttempts=0}|ConvertTo-Json|Set-Content (Join-Path $run 'ownership.json')
            }
            elseif($action -eq 'bridge'){$bridgeJob.Dispose()}
            elseif($action -eq 'server' -and $serverProcess){$serverJob.Dispose()}
            elseif($action -eq 'stop'){$stopRequested=$true;break}
            elseif($action -eq 'supervisor'){[Diagnostics.Process]::GetCurrentProcess().Kill()}
        }
        Start-Sleep -Milliseconds 250
    }
    if(!$stopRequested){throw 'Bridge exited; restart explicitly to create a new game.'}
}finally{
    if($bridgeProcess -and !$bridgeProcess.HasExited){
        try{$credentialPath=Join-Path $workspace '.local/xmage-private/credentials.json';$credential=Get-Content $credentialPath -Raw|ConvertFrom-Json
            if($credential.sessionId -eq $sessionId){Invoke-RestMethod 'http://127.0.0.1:5280/shutdown' -Method Post -ContentType 'application/json' -Headers @{Authorization=('Bearer '+$credential.token)} -Body '{}' -TimeoutSec 5|Out-Null;$bridgeProcess.WaitForExit(5000)|Out-Null}}
        catch{Write-Output 'Orderly bridge shutdown unavailable; terminating only the owned process tree.'}
    }
    $bridgeJob.Dispose()
    $serverJob.Dispose()
    # A killed owned wrapper cannot run its credential-file finally block.
    # Remove only this supervisor's generation; never delete a replacement bridge's bootstrap.
    if($sessionId -and (Test-Path -LiteralPath $credentialPath)){
        try{if((Get-Content -LiteralPath $credentialPath -Raw|ConvertFrom-Json).sessionId -eq $sessionId){Remove-Item -LiteralPath $credentialPath}}catch{}
    }
}
