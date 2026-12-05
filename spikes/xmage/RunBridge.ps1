param([string]$SpikeRoot = (Join-Path ([IO.Path]::GetTempPath()) 'mtgonext-xmage-1.4.63v2'), [ValidateSet('play','default','smoke','triggers','combat','advanced','mana','stack','effects','m24-first','m24-first-double','m24-combo','m24-trample','m24-prevent','m24-targets','m24-target-partial','m24-target-all','m24-repeat','m24-revise','m24-replace-exile','m24-replace-library','m26-modal','m26-phyrexian','m27-payment')][string]$Scenario = 'play', [switch]$Restore, [switch]$ForgetRecovery, [switch]$ManagedRecovery, [switch]$TestControl, [string]$TraceDirectory,[switch]$NativeDiagnostics,[switch]$DelayRestoreStart)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '../../scripts/Native-Diagnostics.ps1')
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
    & javac '-encoding' 'UTF-8' '-classpath' $libs '-d' $classes (Join-Path $PSScriptRoot 'bridge/NativeDecisionRegistry.java') (Join-Path $PSScriptRoot 'bridge/NativeCapabilities.java') (Join-Path $PSScriptRoot 'native/NativeCallbackTrace.java') (Join-Path $PSScriptRoot 'bridge/DecisionTrace.java') (Join-Path $PSScriptRoot 'bridge/TraceSnapshot.java') (Join-Path $PSScriptRoot 'bridge/NativeRuntimeTrace.java') (Join-Path $PSScriptRoot 'bridge/DecisionSelections.java') (Join-Path $PSScriptRoot 'bridge/RecoveryVault.java') (Join-Path $PSScriptRoot 'bridge/ConstructedFormats.java') (Join-Path $PSScriptRoot 'bridge/MatchLane.java') (Join-Path $PSScriptRoot 'bridge/RulesFixtures.java') (Join-Path $PSScriptRoot 'bridge/AmountAnswer.java') (Join-Path $PSScriptRoot 'bridge/SerializationProbe.java') (Join-Path $PSScriptRoot 'bridge/BoundedJavaSerializationManager.java') (Join-Path $PSScriptRoot 'bridge/HeadlessBridge.java') (Join-Path $PSScriptRoot 'bridge/DecisionProtocol.java') (Join-Path $PSScriptRoot 'bridge/BridgeAccess.java') (Join-Path $PSScriptRoot 'bridge/CallbackOrder.java') (Join-Path $PSScriptRoot 'bridge/RemotingPolicy.java')
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    $privatePath = Split-Path $credentialPath
    New-Item -ItemType Directory -Force $privatePath | Out-Null
    if ((Get-Item -LiteralPath $privatePath).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Refusing a reparse-point credential directory.' }
    $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User
    $acl = New-Object Security.AccessControl.DirectorySecurity
    $acl.SetAccessRuleProtection($true, $false)
    $acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule($sid, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow')))
    (New-Object IO.DirectoryInfo($privatePath)).SetAccessControl($acl)
    $lifecyclePath=Join-Path $privatePath 'lifecycle.json'
    if(Test-Path -LiteralPath $lifecyclePath){Remove-Item -LiteralPath $lifecyclePath}
    if($Restore -and $ForgetRecovery){throw 'Choose restore or explicit discard, not both.'}
    if(($Restore -or $ForgetRecovery) -and $Scenario -ne 'play'){throw 'Native recovery is limited to the playable match lane.'}
    if($Scenario -eq 'play'){
        Add-Type -AssemblyName System.Security
        $recoveryPath=Join-Path $privatePath 'recovery.enc'
        $recoveryKeyPath=Join-Path $privatePath 'recovery-key.bin'
        foreach($file in @($recoveryPath,$recoveryKeyPath)){if((Test-Path -LiteralPath $file) -and ((Get-Item -LiteralPath $file).Attributes -band [IO.FileAttributes]::ReparsePoint)){throw 'Recovery files must not be reparse points.'}}
        if($Restore -and (!(Test-Path -LiteralPath $recoveryPath) -or !(Test-Path -LiteralPath $recoveryKeyPath))){throw 'No protected recovery record exists for this local owner.'}
        if((Test-Path -LiteralPath $recoveryPath) -and !$Restore -and !$ForgetRecovery){throw 'An interrupted native session is recorded. Use -Restore, or explicitly -ForgetRecovery to start a new session.'}
        if($ForgetRecovery){foreach($file in @($recoveryPath,$recoveryKeyPath)){if(Test-Path -LiteralPath $file){Remove-Item -LiteralPath $file}}}
        $entropy=[Text.Encoding]::UTF8.GetBytes('MTGO Next M2.6 native recovery')
        if(!(Test-Path -LiteralPath $recoveryKeyPath)){
            $newRecoveryKey=New-Object byte[] 32;$keyRng=[Security.Cryptography.RandomNumberGenerator]::Create()
            try{$keyRng.GetBytes($newRecoveryKey);[IO.File]::WriteAllBytes($recoveryKeyPath,[Security.Cryptography.ProtectedData]::Protect($newRecoveryKey,$entropy,[Security.Cryptography.DataProtectionScope]::CurrentUser))}finally{$keyRng.Dispose();[Array]::Clear($newRecoveryKey,0,$newRecoveryKey.Length)}
        }
        try{$recoveryKey=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($recoveryKeyPath),$entropy,[Security.Cryptography.DataProtectionScope]::CurrentUser)}catch{throw 'Recovery key cannot be opened by this Windows owner.'}
        try{$env:MTGONEXT_RECOVERY_KEY=[Convert]::ToBase64String($recoveryKey)}finally{[Array]::Clear($recoveryKey,0,$recoveryKey.Length)}
        $env:MTGONEXT_RECOVERY_PATH=$recoveryPath
        $env:MTGONEXT_RECOVERY_OWNER=$sid.Value
        $env:MTGONEXT_RECOVERY_MODE=if($Restore){'restore'}else{'fresh'}
    }
    $bytes = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    $env:MTGONEXT_BRIDGE_TOKEN = [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+','-').Replace('/','_')
    $env:MTGONEXT_BRIDGE_SESSION = [Guid]::NewGuid().ToString()
    $env:MTGONEXT_BRIDGE_SCENARIO = $Scenario
    $env:MTGONEXT_MANAGED_RECOVERY=if($ManagedRecovery){'1'}else{'0'}
    $env:MTGONEXT_TEST_CONTROL=if($TestControl){'1'}else{'0'}
    if($DelayRestoreStart -and !$TestControl){throw 'Delayed native startup is a test-control-only fault.'}
    $env:MTGONEXT_TEST_DELAY_RESTORE_START=if($DelayRestoreStart){'1'}else{'0'}
    if($TraceDirectory){$traceRoot=[IO.Path]::GetFullPath($TraceDirectory);if(!$traceRoot.StartsWith((Join-Path $workspace '.local')+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)){throw 'Trace directory must remain in workspace .local.'};$env:MTGONEXT_DECISION_TRACE_DIR=$traceRoot}else{Remove-Item Env:MTGONEXT_DECISION_TRACE_DIR -ErrorAction SilentlyContinue}
    $bootstrap = @{ token=$env:MTGONEXT_BRIDGE_TOKEN; sessionId=$env:MTGONEXT_BRIDGE_SESSION } | ConvertTo-Json -Compress
    # Directory ACL is established before any credential bytes are written. No secret in process arguments or output.
    if (Test-Path -LiteralPath $credentialPath) { Remove-Item -LiteralPath $credentialPath }
    $credentialCreated = $true
    [IO.File]::WriteAllText($credentialPath, $bootstrap, (New-Object Text.UTF8Encoding($false)))
    $overlay=Set-NativeDiagnostics 'client' $SpikeRoot $traceRoot ([bool]$NativeDiagnostics);$classpath=$classes+';'+$libs;if($overlay){$classpath=$overlay+';'+$classpath}
    & java '--add-opens=java.base/java.io=ALL-UNNAMED' '-Djava.awt.headless=true' '-Dfile.encoding=UTF-8' '-Dh2.bindAddress=127.0.0.1' '-Djdk.serialFilter=maxdepth=128;maxrefs=200000;maxarray=200000;maxbytes=16777216' '-Dorg.apache.commons.collections.enableUnsafeSerialization=false' '-Dsun.net.httpserver.maxReqTime=10' '-Dsun.net.httpserver.maxRspTime=30' '-Djdk.httpserver.maxConnections=32' '-cp' $classpath 'HeadlessBridge'
    $bridgeExitCode = $LASTEXITCODE
} finally {
    Clear-NativeDiagnostics 'client'
    if ($owned) {
        if ($credentialCreated -and (Test-Path -LiteralPath $credentialPath)) { Remove-Item -LiteralPath $credentialPath }
        Remove-Item Env:MTGONEXT_BRIDGE_TOKEN -ErrorAction SilentlyContinue
        Remove-Item Env:MTGONEXT_BRIDGE_SESSION -ErrorAction SilentlyContinue
        Remove-Item Env:MTGONEXT_BRIDGE_SCENARIO -ErrorAction SilentlyContinue
        foreach($variable in @('MTGONEXT_RECOVERY_KEY','MTGONEXT_RECOVERY_PATH','MTGONEXT_RECOVERY_OWNER','MTGONEXT_RECOVERY_MODE','MTGONEXT_MANAGED_RECOVERY','MTGONEXT_TEST_CONTROL','MTGONEXT_TEST_DELAY_RESTORE_START','MTGONEXT_DECISION_TRACE_DIR')){Remove-Item -LiteralPath ('Env:'+ $variable) -ErrorAction SilentlyContinue}
        $mutex.ReleaseMutex()
    }
    $mutex.Dispose()
}
exit $bridgeExitCode
