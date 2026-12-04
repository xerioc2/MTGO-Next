param([string]$SpikeRoot=(Join-Path ([IO.Path]::GetTempPath()) 'mtgonext-xmage-1.4.63v2'),[switch]$WithServer)
$ErrorActionPreference='Stop'
$workspace=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$classes=Join-Path $workspace '.local/xmage-check-classes'
New-Item -ItemType Directory -Force $classes | Out-Null
$libs=Join-Path $SpikeRoot 'server/lib/*'
$sources=(Get-ChildItem -LiteralPath (Join-Path $workspace 'spikes/xmage/bridge') -Filter '*.java').FullName
& javac -encoding UTF-8 -classpath $libs -d $classes $sources
if($LASTEXITCODE -ne 0){throw 'Bridge check compilation failed.'}
$checks=@('ProjectionChecks','ProtocolChecks','AmountChecks','SerializationChecks','MatchChecks')
if($WithServer){$checks+=@('RemotingChecks','RestoreChecks','CrashRestoreChecks')}
foreach($check in $checks){
    & java '--add-opens=java.base/java.io=ALL-UNNAMED' '-Djava.awt.headless=true' '-Djdk.serialFilter=maxdepth=128;maxrefs=200000;maxarray=200000;maxbytes=16777216' '-Dorg.apache.commons.collections.enableUnsafeSerialization=false' -cp ($classes+';'+$libs) $check
    if($LASTEXITCODE -ne 0){throw ($check+' failed.')}
}
