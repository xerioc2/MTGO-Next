param([string]$SpikeRoot = (Join-Path ([IO.Path]::GetTempPath()) 'mtgonext-xmage-1.4.63v2'), [ValidateSet('play','default','smoke','triggers','combat','advanced','mana','stack','effects','m24-first','m24-first-double','m24-combo','m24-trample','m24-prevent','m24-targets','m24-target-partial','m24-target-all','m24-repeat','m24-revise','m24-replace-exile','m24-replace-library')][string]$Scenario = 'play')
$ErrorActionPreference = 'Stop'
foreach ($name in @('JAVA_TOOL_OPTIONS','_JAVA_OPTIONS','JDK_JAVA_OPTIONS')) { if ([Environment]::GetEnvironmentVariable($name)) { throw 'Inherited JVM option injection is not supported by the isolated launcher.' } }
$workspace = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$classes = Join-Path $workspace '.local/xmage-classes'
$libs = Join-Path $SpikeRoot 'server/lib/*'
New-Item -ItemType Directory -Force $classes | Out-Null
$mutex = New-Object Threading.Mutex($false, 'Local\MTGONextXMageBridge')
$owned = $false
$credentialCreated = $false
$credentialPath = Join-Path $workspace '.local/xmage-private/credentials.json'
try {
    try { $owned = $mutex.WaitOne(0) } catch [Threading.AbandonedMutexException] { $owned = $true }
    if (!$owned) { throw 'A bridge launcher already owns this local session.' }
    $probe = New-Object Net.Sockets.TcpClient
    try { $probe.Connect('127.0.0.1',5280); $occupied=$true } catch [Net.Sockets.SocketException] { $occupied=$false } finally { $probe.Dispose() }
    if ($occupied) { throw 'The bridge port is already occupied; refusing to rotate an active credential.' }
    & javac '-encoding' 'UTF-8' '-classpath' $libs '-d' $classes (Join-Path $PSScriptRoot 'bridge/MatchLane.java') (Join-Path $PSScriptRoot 'bridge/RulesFixtures.java') (Join-Path $PSScriptRoot 'bridge/AmountAnswer.java') (Join-Path $PSScriptRoot 'bridge/HeadlessBridge.java') (Join-Path $PSScriptRoot 'bridge/DecisionProtocol.java') (Join-Path $PSScriptRoot 'bridge/BridgeAccess.java') (Join-Path $PSScriptRoot 'bridge/CallbackOrder.java') (Join-Path $PSScriptRoot 'bridge/RemotingPolicy.java')
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    $privatePath = Split-Path $credentialPath
    New-Item -ItemType Directory -Force $privatePath | Out-Null
    if ((Get-Item -LiteralPath $privatePath).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Refusing a reparse-point credential directory.' }
    $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User
    $acl = New-Object Security.AccessControl.DirectorySecurity
    $acl.SetAccessRuleProtection($true, $false)
    $acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule($sid, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow')))
    (New-Object IO.DirectoryInfo($privatePath)).SetAccessControl($acl)
    $bytes = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    $env:MTGONEXT_BRIDGE_TOKEN = [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+','-').Replace('/','_')
    $env:MTGONEXT_BRIDGE_SESSION = [Guid]::NewGuid().ToString()
    $env:MTGONEXT_BRIDGE_SCENARIO = $Scenario
    $bootstrap = @{ token=$env:MTGONEXT_BRIDGE_TOKEN; sessionId=$env:MTGONEXT_BRIDGE_SESSION } | ConvertTo-Json -Compress
    # Directory ACL is established before any credential bytes are written. No secret in process arguments or output.
    if (Test-Path -LiteralPath $credentialPath) { Remove-Item -LiteralPath $credentialPath }
    $credentialCreated = $true
    [IO.File]::WriteAllText($credentialPath, $bootstrap, (New-Object Text.UTF8Encoding($false)))
    & java '--add-opens=java.base/java.io=ALL-UNNAMED' '-Djava.awt.headless=true' '-Dfile.encoding=UTF-8' '-Dh2.bindAddress=127.0.0.1' '-Djdk.serialFilter=maxdepth=128;maxrefs=200000;maxarray=200000;maxbytes=16777216' '-Dorg.apache.commons.collections.enableUnsafeSerialization=false' '-Dsun.net.httpserver.maxReqTime=10' '-Dsun.net.httpserver.maxRspTime=30' '-Djdk.httpserver.maxConnections=32' '-cp' ($classes + ';' + $libs) 'HeadlessBridge'
    $bridgeExitCode = $LASTEXITCODE
} finally {
    if ($owned) {
        if ($credentialCreated -and (Test-Path -LiteralPath $credentialPath)) { Remove-Item -LiteralPath $credentialPath }
        Remove-Item Env:MTGONEXT_BRIDGE_TOKEN -ErrorAction SilentlyContinue
        Remove-Item Env:MTGONEXT_BRIDGE_SESSION -ErrorAction SilentlyContinue
        Remove-Item Env:MTGONEXT_BRIDGE_SCENARIO -ErrorAction SilentlyContinue
        $mutex.ReleaseMutex()
    }
    $mutex.Dispose()
}
exit $bridgeExitCode
