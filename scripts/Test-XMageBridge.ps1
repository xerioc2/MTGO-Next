param([string]$SpikeRoot=(Join-Path ([IO.Path]::GetTempPath()) 'mtgonext-xmage-1.4.63v2'),[switch]$WithServer)
$ErrorActionPreference='Stop'
$workspace=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$classes=Join-Path $workspace '.local/xmage-check-classes'
New-Item -ItemType Directory -Force $classes | Out-Null
$libs=Join-Path $SpikeRoot 'server/lib/*'
$sources=(Get-ChildItem -LiteralPath (Join-Path $workspace 'spikes/xmage/bridge') -Filter '*.java').FullName
$sources+=Join-Path $workspace 'spikes/xmage/native/NativeCallbackTrace.java'
$sources+=Join-Path $workspace 'spikes/xmage/native/ConsentProbe.java'
& javac -encoding UTF-8 -classpath $libs -d $classes $sources
if($LASTEXITCODE -ne 0){throw 'Bridge check compilation failed.'}
& (Join-Path $PSScriptRoot 'Prepare-XMageLimited.ps1') -Classes $classes -SpikeRoot $SpikeRoot
& (Join-Path $PSScriptRoot 'Prepare-XMageChoices.ps1') -Classes $classes -SpikeRoot $SpikeRoot
$checks=@('ProjectionChecks','ProtocolChecks','NativeDecisionChecks','GeneralChoiceChecks','PriorityPreferenceChecks','ChoiceTransportChecks','AmountChecks','SerializationChecks','FramePolicyChecks','MatchChecks','RecoveryChecks','SelectionChecks','TraceChecks','CommanderChecks','LimitedChecks','DraftChecks','ObserverChecks')
if($WithServer){$checks+=@('RemotingChecks','RestoreChecks','CrashRestoreChecks')}
foreach($check in $checks){
    & java '--add-opens=java.base/java.io=ALL-UNNAMED' '-Djava.awt.headless=true' '-Djdk.serialFilter=maxdepth=128;maxrefs=200000;maxarray=200000;maxbytes=16777216' '-Dorg.apache.commons.collections.enableUnsafeSerialization=false' -cp ($classes+';'+$libs) $check
    if($LASTEXITCODE -ne 0){throw ($check+' failed.')}
}
$evidence=Join-Path $workspace '.local/xmage-evidence';New-Item -ItemType Directory -Force $evidence|Out-Null
[IO.File]::WriteAllText((Join-Path $evidence 'm26-java-checks.json'),(@{verifiedAt=[DateTime]::UtcNow.ToString('O');passed=$true;withServer=[bool]$WithServer;programs=$checks}|ConvertTo-Json -Depth 3),(New-Object Text.UTF8Encoding($false)))
