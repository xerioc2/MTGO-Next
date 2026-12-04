param([Parameter(Mandatory=$true)][string]$OutputDirectory)
$ErrorActionPreference='Stop'
$workspace=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'));$output=[IO.Path]::GetFullPath($OutputDirectory)
if(!$output.StartsWith((Join-Path $workspace '.local')+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)){throw 'Diagnostic output must remain inside workspace .local.'}
New-Item -ItemType Directory -Force $output|Out-Null
$rows=@()
foreach($port in @(5280,17181)){
 $listener=Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue|Select-Object -First 1;if(!$listener){continue}
 $process=Get-CimInstance Win32_Process -Filter ('ProcessId='+$listener.OwningProcess)
 $expected=if($port -eq 5280){'.local/xmage-classes'}else{'.local/xmage-server-classes'}
 if(!$process.CommandLine -or !$process.CommandLine.Replace('\','/').Contains($expected)){throw 'Refusing to inspect an unrelated JVM.'}
 $raw=@();$previous=$ErrorActionPreference
 try{$ErrorActionPreference='Continue';$raw=@(& jcmd $process.ProcessId Thread.print 2>$null)}finally{$ErrorActionPreference=$previous}
 $threads=@();$current=$null
 foreach($line in $raw){
  if($line -match '^"'){if($current -and $current.frames.Count){$threads+=$current};$current=@{index=$threads.Count;state='unknown';frames=@()}}
  elseif($current -and $line -match 'java.lang.Thread.State:\s+([A-Z_]+)'){$current.state=$Matches[1]}
  elseif($current -and $line -match '^\s+at\s+((?:mage\.player\.human\.HumanPlayer|mage\.server\.game\.(?:GameController|GameSessionPlayer)|mage\.game\.GameImpl|mage\.remote\.SessionImpl|HeadlessBridge|java\.(?:lang|util\.concurrent|net|nio)|sun\.nio|org\.jboss\.remoting)[A-Za-z0-9_.$<>]*)\('){if($current.frames.Count -lt 48){$current.frames+=$Matches[1]}}
 }
 if($current -and $current.frames.Count){$threads+=$current}
 $rows+=@{role=if($port -eq 5280){'bridge'}else{'engine'};pid=$process.ProcessId;threads=$threads;waitingHumanResponse=@($threads|Where-Object {$_.state -match 'WAITING' -and ($_.frames -match 'HumanPlayer.waitForResponse')}).Count;waitingMana=@($threads|Where-Object {$_.state -match 'WAITING' -and ($_.frames -match 'HumanPlayer.playManaHandling')}).Count}
}
[IO.File]::WriteAllText((Join-Path $output 'native-threads.json'),(@{at=[DateTime]::UtcNow.ToString('O');processes=$rows;redaction='Thread names, object values, card/effect frames, native session IDs and command arguments omitted'}|ConvertTo-Json -Depth 8),(New-Object Text.UTF8Encoding($false)))
Write-Output 'Captured sanitized owned JVM wait-state evidence. No gameplay command was sent.'
