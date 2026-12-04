param([string]$SpikeRoot = (Join-Path ([IO.Path]::GetTempPath()) 'mtgonext-xmage-1.4.63v2'))
$ErrorActionPreference = 'Stop'
foreach ($name in @('JAVA_TOOL_OPTIONS','_JAVA_OPTIONS','JDK_JAVA_OPTIONS')) { if ([Environment]::GetEnvironmentVariable($name)) { throw 'Inherited JVM option injection is not supported by the isolated launcher.' } }
$server = Join-Path $SpikeRoot 'server'
[xml]$config = Get-Content -LiteralPath (Join-Path $server 'config/config.xml')
if ($config.config.server.serverAddress -ne '127.0.0.1' -or $config.config.server.port -ne '17181' -or $config.config.server.secondaryBindPort -ne '17182') { throw 'Refusing a non-loopback or unexpected server configuration.' }
$classes=Join-Path ([IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))) '.local/xmage-server-classes'
New-Item -ItemType Directory -Force $classes | Out-Null
& javac -encoding UTF-8 -classpath (Join-Path $server 'lib/*') -d $classes (Join-Path $PSScriptRoot 'bridge/LocalServer.java')
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Push-Location $server
try { & java '--add-opens=java.base/java.io=ALL-UNNAMED' '-Djava.awt.headless=true' '-Dfile.encoding=UTF-8' '-Djdk.serialFilter=maxdepth=128;maxrefs=200000;maxarray=200000;maxbytes=16777216' '-Dorg.apache.commons.collections.enableUnsafeSerialization=false' '-Xmx1500m' '-cp' ($classes+';lib/*') 'LocalServer'; exit $LASTEXITCODE }
finally { Pop-Location }
