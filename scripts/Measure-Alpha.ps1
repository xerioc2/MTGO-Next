param([int]$Samples=60,[int]$IntervalSeconds=10)
$ErrorActionPreference='Stop'
$workspace=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$rows=New-Object 'System.Collections.Generic.List[object]'
for($sample=0;$sample -lt $Samples;$sample++){
    $entry=@{utc=[DateTime]::UtcNow.ToString('O');processes=@()}
    foreach($port in @(5274,5280,17181)){
        $listener=Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue|Select-Object -First 1
        if($listener){$process=Get-Process -Id $listener.OwningProcess -ErrorAction SilentlyContinue;if($process){$entry.processes+=@{role=(@{5274='api';5280='bridge';17181='engine'})[$port];privateBytes=$process.PrivateMemorySize64;workingSet=$process.WorkingSet64;handles=$process.HandleCount;threads=$process.Threads.Count}}}
    }
    $rows.Add($entry)
    [IO.File]::WriteAllText((Join-Path $workspace '.local/xmage-evidence/m25-process-memory.json'),($rows.ToArray()|ConvertTo-Json -Depth 5),(New-Object Text.UTF8Encoding($false)))
    if($sample -lt $Samples-1){Start-Sleep -Seconds $IntervalSeconds}
}
Write-Output ('Recorded '+$rows.Count+' local process samples; no command lines or credentials collected.')
