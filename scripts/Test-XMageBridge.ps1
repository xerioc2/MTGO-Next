param([string]$SpikeRoot=(Join-Path ([IO.Path]::GetTempPath()) 'mtgonext-xmage-1.4.63v2'),[switch]$WithServer,[string[]]$Checks=@())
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
& (Join-Path $PSScriptRoot 'Prepare-XMageStack.ps1') -Classes $classes -SpikeRoot $SpikeRoot
$available=@('ProjectionChecks','ProtocolChecks','NativeDecisionChecks','GeneralChoiceChecks','PriorityPreferenceChecks','StackInteractionChecks','BroadcastChecks','ChoiceTransportChecks','AmountChecks','SerializationChecks','FramePolicyChecks','MatchChecks','RecoveryChecks','SelectionChecks','TraceChecks','CommanderChecks','LimitedChecks','DraftChecks','ObserverChecks','CompetitionValidationChecks','DeckPreflightChecks','SwissPairingChecks')
if($WithServer){$available+=@('RemotingChecks','RestoreChecks','CrashRestoreChecks')}
$selectedChecks=if($Checks.Count){$Checks}else{$available}
foreach($name in $selectedChecks){if($name -notin $available){throw ('Unknown or unavailable native check: '+$name)}}
foreach($check in $selectedChecks){
    # Native Deck.load requires the real initialized card database. Isolate its writable H2 copy.
    $validatorRoot=$null
    if($check -in @('CompetitionValidationChecks','DeckPreflightChecks')){
        $validatorRoot=Join-Path $classes ('validator-'+[Guid]::NewGuid().ToString('N'))
        New-Item -ItemType Directory -Path (Join-Path $validatorRoot 'db') -Force|Out-Null
        Copy-Item -LiteralPath (Join-Path $SpikeRoot 'server/db/cards.h2.mv.db') -Destination (Join-Path $validatorRoot 'db/cards.h2.mv.db')
        Push-Location $validatorRoot
    }
    try{
    & java '--add-opens=java.base/java.io=ALL-UNNAMED' '-Djava.awt.headless=true' '-Dh2.bindAddress=127.0.0.1' '-Djdk.serialFilter=maxdepth=128;maxrefs=200000;maxarray=200000;maxbytes=16777216' '-Dorg.apache.commons.collections.enableUnsafeSerialization=false' -cp ($classes+';'+$libs+';'+(Join-Path $SpikeRoot 'server/plugins/*')) $check
    if($LASTEXITCODE -ne 0){throw ($check+' failed.')}
    }finally{if($validatorRoot){Pop-Location}}
}
$evidence=Join-Path $workspace '.local/xmage-evidence';New-Item -ItemType Directory -Force $evidence|Out-Null
[IO.File]::WriteAllText((Join-Path $evidence 'm26-java-checks.json'),(@{verifiedAt=[DateTime]::UtcNow.ToString('O');passed=$true;withServer=[bool]$WithServer;programs=$selectedChecks}|ConvertTo-Json -Depth 3),(New-Object Text.UTF8Encoding($false)))
