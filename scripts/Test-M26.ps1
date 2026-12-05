param([switch]$UseExistingServer,[switch]$SkipSoak,[ValidateRange(0,43200)][int]$Seconds=7200,[ValidateRange(2,1000)][int]$Games=20,[ValidateRange(0,10000)][int]$DelayMilliseconds=1500,[switch]$NativeDiagnostics)
$ErrorActionPreference='Stop'
$workspace=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
Add-Type -Path (Join-Path $PSScriptRoot 'OwnedProcessJob.cs')
function Listening([int]$port){$socket=New-Object Net.Sockets.TcpClient;try{$socket.Connect('127.0.0.1',$port);return $true}catch [Net.Sockets.SocketException]{return $false}finally{$socket.Dispose()}}
Push-Location $workspace
try{foreach($scenario in @('play','m26-modal','m26-phyrexian')){
 if(Listening 5280){throw 'Existing bridge occupies the validation port; stop its owner before this suite.'}
 $run=Join-Path $workspace ('.local/m26-runs/'+[Guid]::NewGuid().ToString());New-Item -ItemType Directory -Force $run|Out-Null
 $job=New-Object OwnedProcessJob;$supervisor=$null;$ownership=$null
 try{
  $arguments='-NoProfile -ExecutionPolicy Bypass -File "'+(Join-Path $PSScriptRoot 'Run-LocalEngine.ps1')+'" -Scenario '+$scenario+' -TestControl -MaxBridgeRestores 5'
  if($UseExistingServer){$arguments+=' -UseExistingServer'}
  if($NativeDiagnostics){$arguments+=' -NativeDiagnostics -TraceDirectory "'+(Join-Path $workspace '.local/xmage-evidence/m271-regression-trace')+'"'}
  $supervisor=Start-Process powershell.exe -ArgumentList $arguments -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $run 'supervisor.out.log') -RedirectStandardError (Join-Path $run 'supervisor.err.log');$job.Assign($supervisor)
  $deadline=[DateTime]::UtcNow.AddSeconds(180)
  while(!$ownership){
   if($supervisor.HasExited -or [DateTime]::UtcNow -gt $deadline){throw ('M2.6 fixture startup failed: '+$scenario+'; logs '+$run)}
   foreach($file in Get-ChildItem (Join-Path $workspace '.local/engine-runs/*/ownership.json')){if((Get-Content -LiteralPath $file.FullName -Raw|ConvertFrom-Json).supervisorPid -eq $supervisor.Id){$ownership=Split-Path $file.FullName;break}}
   if(!$ownership){Start-Sleep -Milliseconds 200}
  }
  if($scenario -eq 'play'){
   & powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Test-XMageBridge.ps1 -WithServer;if($LASTEXITCODE -ne 0){throw 'Java/native recovery checks failed'}
   foreach($mode in @('priority','target','sideboard')){& node spikes/xmage/m26-recovery.mjs $mode --verify-reload-guard;if($LASTEXITCODE -ne 0){throw ('Native recovery failed: '+$mode)}}
   & node spikes/xmage/hardening-smoke.mjs;if($LASTEXITCODE -ne 0){throw 'Bridge/session security checks failed'}
   foreach($mode in @('transition','termination','decision-recovery','decision-recovery-lost-ack')){& node spikes/xmage/m26-sync.mjs $mode;if($LASTEXITCODE -ne 0){throw ('Synchronization failed: '+$mode)}}
   if(!$SkipSoak){
    $sampler=$null
    try{
     # The node driver writes its run index before the first native match begins.
     $driver=Start-Process node.exe -ArgumentList @('spikes/xmage/m26-soak.mjs',('--seconds='+$Seconds),('--games='+$Games),('--delay='+$DelayMilliseconds),'--decks=red','--opponent=computer','--finish-existing=true') -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $run 'soak.out.log') -RedirectStandardError (Join-Path $run 'soak.err.log');$job.Assign($driver)
     $indexPath=Join-Path $workspace '.local/xmage-evidence/m26-soak-current.json';$index=$null;$indexDeadline=[DateTime]::UtcNow.AddSeconds(20)
     while(!$index){if($driver.HasExited -or [DateTime]::UtcNow -gt $indexDeadline){throw 'Soak driver did not start'};if((Test-Path -LiteralPath $indexPath)-and (Get-Item -LiteralPath $indexPath).LastWriteTimeUtc -ge $driver.StartTime.ToUniversalTime().AddSeconds(-1)){$index=Get-Content -LiteralPath $indexPath -Raw|ConvertFrom-Json}else{Start-Sleep -Milliseconds 200}}
     $metrics=Join-Path ([IO.Path]::GetFullPath((Join-Path $workspace $index.directory))) 'process.ndjson'
     $samplerArgs='-NoProfile -ExecutionPolicy Bypass -File "'+(Join-Path $PSScriptRoot 'Measure-M26.ps1')+'" -OutputPath "'+$metrics+'" -Seconds '+($Seconds+600)
     $sampler=Start-Process powershell.exe -ArgumentList $samplerArgs -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $run 'metrics.out.log') -RedirectStandardError (Join-Path $run 'metrics.err.log');$job.Assign($sampler)
     $driver.WaitForExit();if($driver.ExitCode -ne 0){throw ('Real-engine soak failed; evidence '+$index.directory)}
    }finally{if($sampler -and !$sampler.HasExited){Stop-Process -Id $sampler.Id}}
   }
   if(!$UseExistingServer){& node spikes/xmage/m26-sync.mjs engine-loss;if($LASTEXITCODE -ne 0){throw 'Owned engine-loss check failed'}}
  }else{& node ('spikes/xmage/'+$scenario+'.mjs');if($LASTEXITCODE -ne 0){throw ('Native decision check failed: '+$scenario)}}
  & node spikes/xmage/api-security.mjs;if($LASTEXITCODE -ne 0){throw 'API authentication checks failed'}
 }finally{
  if($ownership){[IO.File]::WriteAllText((Join-Path $ownership 'control'),'stop')}
  if($supervisor){$supervisor.WaitForExit(12000)|Out-Null};$job.Dispose()
 }
}}finally{Pop-Location}
Write-Output 'PASS M2.6 native recovery/modal/security suite and any requested real-engine soak. No gameplay commands were replayed.'
