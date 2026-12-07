param([Parameter(Mandatory=$true)][string]$GatewayExecutable,[Parameter(Mandatory=$true)][string]$Address,[switch]$Remove)
$ErrorActionPreference='Stop'
try{
 $taskExecutable=[IO.Path]::GetFullPath($GatewayExecutable)
 if(!(Test-Path -LiteralPath $taskExecutable -PathType Leaf) -or [IO.Path]::GetFileName($taskExecutable) -ne 'MtgoNext.Multiplayer.Server.exe'){throw 'Expected the owned gateway executable'}
 $taskIp=[Net.IPAddress]::Parse($Address);$taskBytes=$taskIp.GetAddressBytes()
 if($taskBytes.Length -ne 4 -or !($taskBytes[0] -eq 10 -or ($taskBytes[0] -eq 172 -and $taskBytes[1] -ge 16 -and $taskBytes[1] -le 31) -or ($taskBytes[0] -eq 192 -and $taskBytes[1] -eq 168))){throw 'Private IPv4 address required'}
 $taskAdapter=Get-NetIPAddress -AddressFamily IPv4 -IPAddress $Address -ErrorAction Stop
 if(@($taskAdapter).Count -ne 1 -or $taskAdapter.PrefixLength -lt 8 -or $taskAdapter.PrefixLength -gt 30){throw 'Expected one selected active interface'}
 $taskHash=[Security.Cryptography.SHA256]::Create();try{$taskId=([BitConverter]::ToString($taskHash.ComputeHash([Text.Encoding]::UTF8.GetBytes($taskExecutable.ToLowerInvariant()+'|'+$Address)))).Replace('-','').Substring(0,16)}finally{$taskHash.Dispose()}
 $taskName='MTGONext-PrivateLAN-'+$taskId
 if($Remove){Get-NetFirewallRule -Name $taskName -ErrorAction SilentlyContinue|Remove-NetFirewallRule;exit 0}
 $taskProfile=Get-NetConnectionProfile -InterfaceIndex $taskAdapter.InterfaceIndex -ErrorAction Stop
 if($taskProfile.NetworkCategory -ne 'Private'){throw 'This network is not Private; the application will not change its trust profile'}
 $taskNetwork=New-Object byte[] 4
 for($taskIndex=0;$taskIndex -lt 4;$taskIndex++){$taskBits=[Math]::Min(8,[Math]::Max(0,$taskAdapter.PrefixLength-$taskIndex*8));$taskMask=(255 -shl (8-$taskBits)) -band 255;$taskNetwork[$taskIndex]=$taskBytes[$taskIndex] -band $taskMask}
 $taskSubnet=([Net.IPAddress]::new($taskNetwork)).ToString()+'/'+$taskAdapter.PrefixLength
 Get-NetFirewallRule -Name $taskName -ErrorAction SilentlyContinue|Remove-NetFirewallRule
 New-NetFirewallRule -Name $taskName -DisplayName 'MTGO Next - selected private LAN' -Direction Inbound -Action Allow -Enabled True -Profile Private -Program $taskExecutable -Protocol TCP -LocalAddress $Address -LocalPort 5443 -RemoteAddress $taskSubnet -InterfaceAlias $taskAdapter.InterfaceAlias -EdgeTraversalPolicy Block | Out-Null
 exit 0
}catch{exit 1}
