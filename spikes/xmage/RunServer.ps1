param([string]$SpikeRoot = (Join-Path ([IO.Path]::GetTempPath()) 'mtgonext-xmage-1.4.63v2'),[string]$TraceDirectory,[switch]$NativeDiagnostics)
$ErrorActionPreference = 'Stop'
foreach ($name in @('JAVA_TOOL_OPTIONS','_JAVA_OPTIONS','JDK_JAVA_OPTIONS')) { if ([Environment]::GetEnvironmentVariable($name)) { throw 'Inherited JVM option injection is not supported by the isolated launcher.' } }
$server = Join-Path $SpikeRoot 'server'
[xml]$config = Get-Content -LiteralPath (Join-Path $server 'config/config.xml')
if ($config.config.server.serverAddress -ne '127.0.0.1' -or $config.config.server.port -ne '17181' -or $config.config.server.secondaryBindPort -ne '17182') { throw 'Refusing a non-loopback or unexpected server configuration.' }
$classes=Join-Path ([IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))) '.local/xmage-server-classes'
New-Item -ItemType Directory -Force $classes | Out-Null
if($TraceDirectory){$traceRoot=[IO.Path]::GetFullPath($TraceDirectory);$allowed=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../.local'))+[IO.Path]::DirectorySeparatorChar;if(!$traceRoot.StartsWith($allowed,[StringComparison]::OrdinalIgnoreCase)){throw 'Trace directory must remain in workspace .local.'};$env:MTGONEXT_DECISION_TRACE_DIR=$traceRoot}else{Remove-Item Env:MTGONEXT_DECISION_TRACE_DIR -ErrorAction SilentlyContinue}
& javac -encoding UTF-8 -classpath (Join-Path $server 'lib/*') -d $classes (Join-Path $PSScriptRoot 'native/NativeCallbackTrace.java') (Join-Path $PSScriptRoot 'bridge/SerializationProbe.java') (Join-Path $PSScriptRoot 'bridge/BoundedJavaSerializationManager.java') (Join-Path $PSScriptRoot 'bridge/DecisionTrace.java') (Join-Path $PSScriptRoot 'bridge/NativeRuntimeTrace.java') (Join-Path $PSScriptRoot 'bridge/LocalServer.java')
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
& (Join-Path $PSScriptRoot '../../scripts/Prepare-XMageLimited.ps1') -Classes $classes -SpikeRoot $SpikeRoot
& (Join-Path $PSScriptRoot '../../scripts/Prepare-XMageChoices.ps1') -Classes $classes -SpikeRoot $SpikeRoot
Push-Location $server
. (Join-Path $PSScriptRoot '../../scripts/Native-Diagnostics.ps1')
try { $overlay=Set-NativeDiagnostics 'server' $SpikeRoot $traceRoot ([bool]$NativeDiagnostics);$classpath=$classes+';lib/*';if($overlay){$classpath=$overlay+';'+$classpath}; & java '--add-opens=java.base/java.io=ALL-UNNAMED' '-Djava.awt.headless=true' '-Dfile.encoding=UTF-8' '-Djdk.serialFilter=maxdepth=128;maxrefs=200000;maxarray=200000;maxbytes=16777216' '-Dorg.apache.commons.collections.enableUnsafeSerialization=false' '-Xmx1500m' '-cp' $classpath 'LocalServer'; exit $LASTEXITCODE }
finally { Clear-NativeDiagnostics 'server';Pop-Location;Remove-Item Env:MTGONEXT_DECISION_TRACE_DIR -ErrorAction SilentlyContinue }
