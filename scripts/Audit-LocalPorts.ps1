$ErrorActionPreference='Stop'
$workspace=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$rows=@()
$connections=Get-NetTCPConnection -State Listen
foreach($process in Get-CimInstance Win32_Process){
    $role=$null
    if($process.CommandLine -and $process.CommandLine.Contains((Join-Path $workspace '.local/xmage-server-classes'))){$role='XMage server'}
    elseif($process.CommandLine -and $process.CommandLine.Contains((Join-Path $workspace '.local/xmage-classes')) -and $process.CommandLine.Contains('HeadlessBridge')){$role='Java bridge'}
    elseif($process.Name -eq 'MtgoNext.Host.exe' -and $process.ExecutablePath.StartsWith($workspace)){$role='.NET API'}
    elseif($process.Name -eq 'dotnet.exe' -and $process.CommandLine -match '(^|[\s"/\\])MtgoNext\.Host\.dll(["\s]|$)' -and ($connections|Where-Object {$_.OwningProcess -eq $process.ProcessId -and $_.LocalPort -eq 5274})){$role='.NET API'}
    elseif($connections|Where-Object {$_.OwningProcess -eq $process.ProcessId -and $_.LocalPort -eq 4200}){$role='Angular dev server'}
    if(!$role){continue}
    $owner=Invoke-CimMethod -InputObject $process -MethodName GetOwner
    $isCurrentUser=($owner.Domain+'\'+$owner.User) -eq [Security.Principal.WindowsIdentity]::GetCurrent().Name
    foreach($connection in $connections|Where-Object OwningProcess -eq $process.ProcessId){
        $loopback=$connection.LocalAddress -eq '127.0.0.1' -or $connection.LocalAddress -eq '::1'
        $rows+=@{role=$role;pid=$process.ProcessId;parentPid=$process.ParentProcessId;ownerIsCurrentUser=$isCurrentUser;address=$connection.LocalAddress;port=$connection.LocalPort;loopback=$loopback}
        if(!$loopback){throw 'An owned application listener is not loopback-only.'}
    }
}
$report=@{verifiedAt=[DateTime]::UtcNow.ToString('o');listeners=$rows}
$path=Join-Path $workspace '.local/xmage-evidence/m22-network.json'
[IO.File]::WriteAllText($path,($report|ConvertTo-Json -Depth 5),(New-Object Text.UTF8Encoding($false)))
Write-Output ('PASS listener audit: '+$rows.Count+' owned TCP listeners, all loopback-only; process roles/owners recorded without command lines.')
