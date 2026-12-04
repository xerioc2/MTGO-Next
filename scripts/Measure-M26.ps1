param([Parameter(Mandatory=$true)][string]$OutputPath,[ValidateRange(1,86400)][int]$Seconds=7500,[ValidateRange(1,60)][int]$IntervalSeconds=15)
$ErrorActionPreference='Stop'
$workspace=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'));$output=[IO.Path]::GetFullPath($OutputPath)
if(!$output.StartsWith($workspace+[IO.Path]::DirectorySeparatorChar)){throw 'Metrics output must remain inside this workspace.'}
[IO.Directory]::CreateDirectory((Split-Path $output))|Out-Null
$deadline=[DateTime]::UtcNow.AddSeconds($Seconds)
function NativeSample([string]$tool,[string[]]$arguments){
    $previousPreference=$ErrorActionPreference
    try{
        # A process can exit between socket discovery and JVM attachment. Keep the gap explicit.
        $ErrorActionPreference='Continue';$lines=@(& $tool @arguments 2>$null)
        return @{available=($LASTEXITCODE -eq 0);lines=$lines}
    }catch{return @{available=$false;lines=@()}}
    finally{$ErrorActionPreference=$previousPreference}
}
while([DateTime]::UtcNow -lt $deadline){
    $entry=@{utc=[DateTime]::UtcNow.ToString('O');processes=@()}
    foreach($port in @(5274,5280,17181)){
        $listener=Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue|Select-Object -First 1
        if(!$listener){continue};$process=Get-Process -Id $listener.OwningProcess -ErrorAction SilentlyContinue;if(!$process){continue}
        $connections=@(Get-NetTCPConnection -OwningProcess $process.Id -ErrorAction SilentlyContinue)
        $row=@{role=(@{5274='api';5280='bridge';17181='engine'})[$port];pid=$process.Id;privateBytes=$process.PrivateMemorySize64;workingSet=$process.WorkingSet64;handles=$process.HandleCount;threads=$process.Threads.Count;tcpConnections=$connections.Count;established=@($connections|Where-Object State -eq Established).Count}
        if($port -ne 5274){
            $heapSample=NativeSample 'jcmd' @([string]$process.Id,'GC.heap_info');$heap=if($heapSample.available){$heapSample.lines|Out-String}else{''};$row.heapSampleAvailable=$heapSample.available
            if($heap -match 'heap\s+total\s+(\d+)K,\s+used\s+(\d+)K'){$row.heapCommittedBytes=[long]$Matches[1]*1024;$row.heapUsedBytes=[long]$Matches[2]*1024}
            if($heap -match 'Metaspace\s+used\s+(\d+)K'){$row.metaspaceUsedBytes=[long]$Matches[1]*1024}
            $gcSample=NativeSample 'jstat' @('-gcutil',[string]$process.Id,'1','1');$gc=if($gcSample.available){@($gcSample.lines)}else{@()};$row.gcSampleAvailable=$gcSample.available
            if($gc.Count -ge 2){$headers=$gc[0].Trim() -split '\s+';$values=$gc[1].Trim() -split '\s+';$row.gc=@{};for($i=0;$i -lt [Math]::Min($headers.Count,$values.Count);$i++){if($headers[$i] -match '^(YGC|YGCT|FGC|FGCT|CGC|CGCT|GCT)$'){$row.gc[$headers[$i]]=$values[$i]}}}
        }
        $entry.processes+=$row
    }
    [IO.File]::AppendAllText($output,(ConvertTo-Json -InputObject $entry -Depth 5 -Compress)+[Environment]::NewLine,(New-Object Text.UTF8Encoding($false)))
    Start-Sleep -Seconds $IntervalSeconds
}
Write-Output 'Finished owned local memory, heap and connection sampling. No command lines or secrets were collected.'
