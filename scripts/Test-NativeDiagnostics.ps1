param([string]$SpikeRoot=(Join-Path ([IO.Path]::GetTempPath()) 'mtgonext-xmage-1.4.63v2'))
$ErrorActionPreference='Stop'
$workspace=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$active=Get-Content -LiteralPath (Join-Path $workspace '.local/xmage-native/active.json') -Raw|ConvertFrom-Json
$classes=Join-Path $active.root 'check-classes';New-Item -ItemType Directory -Force $classes|Out-Null
$libs=(Join-Path $SpikeRoot 'server/lib/*')+';'+(Join-Path $SpikeRoot 'server/plugins/*')
& javac -encoding UTF-8 -cp ($active.classes+';'+$libs) -d $classes (Join-Path $workspace 'spikes/xmage/native/NativeDeliveryChecks.java')
if($LASTEXITCODE -ne 0){throw 'Native transport check compilation failed.'}
& javac -encoding UTF-8 -d $classes (Join-Path $workspace 'spikes/xmage/native/SerialShapeChecks.java')
if($LASTEXITCODE -ne 0){throw 'Native serialization-shape check compilation failed.'}
& java -cp $classes SerialShapeChecks (Join-Path $SpikeRoot 'server') $active.classes
if($LASTEXITCODE -ne 0){throw 'Diagnostic overlay changed native serialization shape.'}
$trace=Join-Path $workspace ('.local/xmage-evidence/m271-native-checks/'+[Guid]::NewGuid().ToString());New-Item -ItemType Directory -Force $trace|Out-Null
$key=New-Object byte[] 32;$rng=[Security.Cryptography.RandomNumberGenerator]::Create();try{$rng.GetBytes($key)}finally{$rng.Dispose()}
try{
    $env:MTGONEXT_NATIVE_TRACE_KEY=[Convert]::ToBase64String($key);$env:MTGONEXT_NATIVE_TRACE_DIR=$trace;$env:MTGONEXT_NATIVE_TRACE_ROLE='client'
    & java '-Djava.awt.headless=true' -cp ($classes+';'+$active.classes+';'+$libs) NativeDeliveryChecks
    if($LASTEXITCODE -ne 0){throw 'Native transport checks failed.'}
    $rows=Get-Content (Join-Path $trace 'native_client.ndjson')|ForEach-Object {$_|ConvertFrom-Json}
    if(!($rows|Where-Object {$_.stage -eq 'native.queue_dropped' -and $_.status -eq 'important_overflow'})){throw 'Important overflow not traced.'}
    if(!($rows|Where-Object {$_.stage -eq 'native.sdk_batch_exception' -and $_.callbackId -eq 1})){throw 'Actual failed SDK callback not traced.'}
    if(!($rows|Where-Object {$_.stage -eq 'native.sdk_batch_abandoned' -and $_.callbackId -eq 2 -and $_.method -eq 'GAME_PLAY_MANA'})){throw 'Abandoned native decision not traced.'}
    if((Get-Content (Join-Path $trace 'native_client.ndjson') -Raw).Contains('SYNTHETIC_PRIVATE_MESSAGE_NOT_FOR_TRACE')){throw 'Exception message leaked into metadata.'}
    [IO.File]::WriteAllText((Join-Path $workspace '.local/xmage-evidence/m271-native-checks.json'),(@{passed=$true;at=[DateTime]::UtcNow.ToString('O');trace=$trace;buildId=$active.buildId;controlledFaults=$true;historicalRootCauseProven=$false}|ConvertTo-Json),(New-Object Text.UTF8Encoding($false)))
}finally{foreach($name in @('MTGONEXT_NATIVE_TRACE_KEY','MTGONEXT_NATIVE_TRACE_DIR','MTGONEXT_NATIVE_TRACE_ROLE')){Remove-Item ('Env:'+$name) -ErrorAction SilentlyContinue}}
