$ErrorActionPreference='Stop'
# Explicit source diagnostic overlay only. No original jar, engine configuration or browser capability is modified.
function Set-NativeDiagnostics([string]$Role,[string]$SpikeRoot,[string]$TraceDirectory,[bool]$Enabled){
    foreach($name in @('MTGONEXT_NATIVE_TRACE_KEY','MTGONEXT_NATIVE_TRACE_DIR','MTGONEXT_NATIVE_TRACE_ROLE','MTGONEXT_NATIVE_PLUGIN_CLASSES')){Remove-Item ('Env:'+$name) -ErrorAction SilentlyContinue}
    if(!$Enabled){return ''}
    if(!$TraceDirectory){throw 'Native diagnostics requires an explicit workspace TraceDirectory.'}
    $workspace=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'));$allowed=(Join-Path $workspace '.local')+[IO.Path]::DirectorySeparatorChar
    $trace=[IO.Path]::GetFullPath($TraceDirectory);if(!$trace.StartsWith($allowed,[StringComparison]::OrdinalIgnoreCase)){throw 'Native trace directory outside workspace .local.'}
    $activePath=Join-Path $workspace '.local/xmage-native/active.json';if(!(Test-Path -LiteralPath $activePath)){throw 'Prepare the pinned source overlay with node spikes/xmage/native/prepare.mjs first.'}
    $active=Get-Content -LiteralPath $activePath -Raw|ConvertFrom-Json
    $classes=[IO.Path]::GetFullPath($active.classes);if(!$classes.StartsWith((Join-Path $workspace '.local/xmage-native')+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)){throw 'Native classes outside isolated build directory.'}
    if([IO.Path]::GetFullPath($active.server) -ne [IO.Path]::GetFullPath((Join-Path $SpikeRoot 'server'))){throw 'Native overlay was prepared against a different runtime.'}
    if((Get-FileHash -LiteralPath (Join-Path $workspace 'spikes/xmage/native/NativeCallbackTrace.java') -Algorithm SHA256).Hash.ToLowerInvariant() -ne $active.helperSha256){throw 'Native helper changed; rebuild the diagnostic overlay.'}
    if((Get-FileHash -LiteralPath (Join-Path $workspace 'spikes/xmage/native/pin.json') -Algorithm SHA256).Hash.ToLowerInvariant() -ne $active.pinSha256){throw 'Native pins changed; rebuild the diagnostic overlay.'}
    if((Get-FileHash -LiteralPath (Join-Path $workspace 'spikes/xmage/native/prepare.mjs') -Algorithm SHA256).Hash.ToLowerInvariant() -ne $active.prepareSha256){throw 'Native preparation changed; rebuild the diagnostic overlay.'}
    if((Get-FileHash -LiteralPath (Join-Path $workspace 'spikes/xmage/native/BytecodeAudit.java') -Algorithm SHA256).Hash.ToLowerInvariant() -ne $active.auditSha256){throw 'Native audit changed; rebuild the diagnostic overlay.'}
    foreach($entry in $active.artifactHashes.PSObject.Properties){$artifact=[IO.Path]::GetFullPath((Join-Path $active.root $entry.Name));if(!$artifact.StartsWith($active.root+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)-or (Get-FileHash -LiteralPath $artifact -Algorithm SHA256).Hash.ToLowerInvariant() -ne $entry.Value){throw 'Native diagnostic class hash mismatch.'}}
    $private=Join-Path $workspace '.local/xmage-private';New-Item -ItemType Directory -Force $private|Out-Null
    if((Get-Item -LiteralPath $private).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Refusing a reparse-point diagnostic key directory.'}
    $sid=[Security.Principal.WindowsIdentity]::GetCurrent().User;$acl=New-Object Security.AccessControl.DirectorySecurity
    $acl.SetAccessRuleProtection($true,$false);$rule=New-Object Security.AccessControl.FileSystemAccessRule($sid,'FullControl','ContainerInherit,ObjectInherit','None','Allow');$acl.AddAccessRule($rule);(New-Object IO.DirectoryInfo($private)).SetAccessControl($acl)
    $keyPath=Join-Path $private 'native-diagnostics.key'
    if($Role -eq 'server'){
        if(Get-NetTCPConnection -State Listen -LocalPort 17181,17182 -ErrorAction SilentlyContinue){throw 'Refusing to rotate a diagnostic key while a native server is listening.'}
        if((Test-Path -LiteralPath $keyPath)-and ((Get-Item -LiteralPath $keyPath).Attributes -band [IO.FileAttributes]::ReparsePoint)){throw 'Refusing a reparse-point diagnostic key.'}
        $key=New-Object byte[] 32;$rng=[Security.Cryptography.RandomNumberGenerator]::Create();try{$rng.GetBytes($key)}finally{$rng.Dispose()};[IO.File]::WriteAllBytes($keyPath,$key)
    }else{
        if(!(Test-Path -LiteralPath $keyPath)){throw 'No owned native diagnostic server key exists.'}
        if((Get-Item -LiteralPath $keyPath).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Refusing a reparse-point diagnostic key.'}
        if((Get-Acl -LiteralPath $keyPath).GetOwner([Security.Principal.SecurityIdentifier]) -ne $sid){throw 'Native diagnostic key owner mismatch.'};$key=[IO.File]::ReadAllBytes($keyPath)
    }
    if($key.Length -ne 32){throw 'Invalid native diagnostic correlation key.'}
    New-Item -ItemType Directory -Force $trace|Out-Null
    $env:MTGONEXT_NATIVE_TRACE_KEY=[Convert]::ToBase64String($key);$env:MTGONEXT_NATIVE_TRACE_DIR=$trace;$env:MTGONEXT_NATIVE_TRACE_ROLE=$Role
    if($Role -eq 'server'){$env:MTGONEXT_NATIVE_PLUGIN_CLASSES=$active.pluginClasses}
    return $classes
}
function Clear-NativeDiagnostics([string]$Role){
    if($Role -eq 'server' -and $env:MTGONEXT_NATIVE_TRACE_KEY){
        $keyPath=Join-Path $PSScriptRoot '../.local/xmage-private/native-diagnostics.key'
        try{if((Test-Path -LiteralPath $keyPath)-and [Convert]::ToBase64String([IO.File]::ReadAllBytes($keyPath)) -eq $env:MTGONEXT_NATIVE_TRACE_KEY){Remove-Item -LiteralPath $keyPath}}catch{}
    }
    foreach($name in @('MTGONEXT_NATIVE_TRACE_KEY','MTGONEXT_NATIVE_TRACE_DIR','MTGONEXT_NATIVE_TRACE_ROLE','MTGONEXT_NATIVE_PLUGIN_CLASSES')){Remove-Item ('Env:'+$name) -ErrorAction SilentlyContinue}
}
