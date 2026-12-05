param([ValidateSet('duplicate','delay','late','reorder','mana','recovery-mana')][string[]]$Only=@('duplicate','delay','late','reorder','mana','recovery-mana'),[switch]$SkipM26,[switch]$NativeDiagnostics)
$ErrorActionPreference='Stop'
$workspace=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
Add-Type -Path (Join-Path $PSScriptRoot 'OwnedProcessJob.cs')
$trace=Join-Path $workspace $(if($NativeDiagnostics){'.local/xmage-evidence/m271-regression-trace'}else{'.local/xmage-evidence/m27-trace'})
$env:MTGONEXT_TEST_TRACE_ROOT=$trace
$root=Join-Path $workspace ('.local/m27-runs/'+[Guid]::NewGuid());New-Item -ItemType Directory -Force $root|Out-Null
function Listening([int]$port){$socket=New-Object Net.Sockets.TcpClient;try{$socket.Connect('127.0.0.1',$port);return $true}catch [Net.Sockets.SocketException]{return $false}finally{$socket.Dispose()}}
function StartBridge([string]$scenario){
 $job=New-Object OwnedProcessJob
 $args='-NoProfile -ExecutionPolicy Bypass -File "'+(Join-Path $PSScriptRoot 'Run-LocalEngine.ps1')+'" -Scenario '+$scenario+' -UseExistingServer -TestControl -TraceDirectory "'+$trace+'"'
 if($NativeDiagnostics){$args+=' -NativeDiagnostics'}
 $p=Start-Process powershell.exe -ArgumentList $args -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $root ($scenario+'-'+[Guid]::NewGuid()+'.out.log')) -RedirectStandardError (Join-Path $root ($scenario+'-'+[Guid]::NewGuid()+'.err.log'));$job.Assign($p)
 $owned=$null;$deadline=[DateTime]::UtcNow.AddSeconds(150)
 while(!$owned){if($p.HasExited -or [DateTime]::UtcNow -gt $deadline){$job.Dispose();throw ('Fixture startup failed; logs '+$root)};foreach($file in Get-ChildItem (Join-Path $workspace '.local/engine-runs/*/ownership.json')){if((Get-Content -LiteralPath $file.FullName -Raw|ConvertFrom-Json).supervisorPid -eq $p.Id){$owned=Split-Path $file.FullName;break}};if(!$owned){Start-Sleep -Milliseconds 200}}
 return @{job=$job;process=$p;directory=$owned}
}
function StopBridge($run){if($run){if(!$run.process.HasExited){[IO.File]::WriteAllText((Join-Path $run.directory 'control'),'stop');$run.process.WaitForExit(12000)|Out-Null};$run.job.Dispose()}}
$serverJob=$null;$run=$null
Push-Location $workspace
try{
 if((Listening 5280)-or(Listening 17181)-or(Listening 17182)){throw 'Stop the existing owned native stack before isolated M2.7 validation.'}
 $serverJob=New-Object OwnedProcessJob
 $serverArgs='-NoProfile -ExecutionPolicy Bypass -File spikes/xmage/RunServer.ps1 -TraceDirectory "'+$trace+'"';if($NativeDiagnostics){$serverArgs+=' -NativeDiagnostics'}
 $server=Start-Process powershell.exe -ArgumentList $serverArgs -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $root 'server.out.log') -RedirectStandardError (Join-Path $root 'server.err.log');$serverJob.Assign($server)
 $deadline=[DateTime]::UtcNow.AddSeconds(150);while(!(Listening 17181)){if($server.HasExited -or [DateTime]::UtcNow -gt $deadline){throw ('Owned server failed; logs '+$root)};Start-Sleep -Milliseconds 250}
 foreach($mode in $Only){
  if($mode -eq 'recovery-mana'){$env:MTGONEXT_TEST_DELAY_RESTORE_START='1'}else{Remove-Item Env:MTGONEXT_TEST_DELAY_RESTORE_START -ErrorAction SilentlyContinue}
  $run=StartBridge $(if($mode -eq 'mana'){'mana'}elseif($mode -eq 'recovery-mana'){'play'}else{'m27-payment'})
  if($mode -eq 'recovery-mana'){& node spikes/xmage/m26-recovery.mjs mana --verify-reload-guard --verify-late-start}elseif($mode -eq 'mana'){$env:XMAGE_BROWSER='1';& node spikes/xmage/mana-smoke.mjs;Remove-Item Env:XMAGE_BROWSER -ErrorAction SilentlyContinue}else{& node spikes/xmage/m27-delivery.mjs $mode}
  if($LASTEXITCODE -ne 0){throw ('Native decision regression failed: '+$mode)}
  StopBridge $run;$run=$null
 }
 & powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Test-XMageBridge.ps1 -WithServer;if($LASTEXITCODE -ne 0){throw 'Java/native checks failed'}
}finally{StopBridge $run;if($serverJob){$serverJob.Dispose()};Remove-Item Env:MTGONEXT_TEST_DELAY_RESTORE_START -ErrorAction SilentlyContinue;Pop-Location}
if(!$SkipM26){& (Join-Path $PSScriptRoot 'Test-M26.ps1') -SkipSoak -NativeDiagnostics:$NativeDiagnostics;if($LASTEXITCODE -ne 0){throw 'Existing M2.6 native recovery/security regressions failed'}}
Write-Output 'PASS requested M2.7 native callback/mana regressions and any requested M2.6 checks. Endurance is a separate 120-minute measurement.'
