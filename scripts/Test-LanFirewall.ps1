param([Parameter(Mandatory=$true)][string]$GatewayExecutable)
$ErrorActionPreference='Stop'
$taskWorkspace=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$taskProof=Join-Path $taskWorkspace '.local/m35/firewall-policy.json'
$taskHelper=Join-Path $PSScriptRoot '../src/desktop/Configure-LanFirewall.ps1'
$taskScript=Join-Path $taskWorkspace '.local/m35/firewall-policy-child.ps1'
# Run the real helper with command doubles in a child PowerShell. No firewall or
# network profile is changed by the positive policy check.
$taskCode=@'
param([string]$Gateway,[string]$Helper,[string]$Proof)
$ErrorActionPreference='Stop'
function Get-NetIPAddress {param($AddressFamily,$IPAddress,$ErrorAction) [pscustomobject]@{InterfaceIndex=7;PrefixLength=24;InterfaceAlias='MTGONext-QA-Network'}}
function Get-NetConnectionProfile {param($InterfaceIndex,$ErrorAction) [pscustomobject]@{NetworkCategory='Private'}}
function Get-NetFirewallRule {param($Name,$ErrorAction) }
function Remove-NetFirewallRule {if(@($input).Count){throw 'No existing rule should be removed in this test'}}
function New-NetFirewallRule {param($Name,$DisplayName,$Direction,$Action,$Enabled,$Profile,$Program,$Protocol,$LocalAddress,$LocalPort,$RemoteAddress,$InterfaceAlias,$EdgeTraversalPolicy)
 if($Name -notmatch '^MTGONext-PrivateLAN-[A-F0-9]{16}$' -or $Direction -ne 'Inbound' -or $Action -ne 'Allow' -or $Enabled -ne 'True' -or $Profile -ne 'Private' -or $Program -ne [IO.Path]::GetFullPath($Gateway) -or $Protocol -ne 'TCP' -or $LocalAddress -ne '192.168.25.10' -or $LocalPort -ne 5443 -or $RemoteAddress -ne '192.168.25.0/24' -or $InterfaceAlias -ne 'MTGONext-QA-Network' -or $EdgeTraversalPolicy -ne 'Block'){throw 'Firewall scope mismatch'}
 [IO.File]::WriteAllText($Proof,($PSBoundParameters|ConvertTo-Json))
}
& $Helper -GatewayExecutable $Gateway -Address '192.168.25.10'
exit $LASTEXITCODE
'@
[IO.File]::WriteAllText($taskScript,$taskCode)
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $taskScript -Gateway $GatewayExecutable -Helper $taskHelper -Proof $taskProof
if($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath $taskProof)){throw 'Private firewall policy check failed'}
$taskActual=Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -eq '192.168.1.196' } | Select-Object -First 1
if($taskActual -and (Get-NetConnectionProfile -InterfaceIndex $taskActual.InterfaceIndex).NetworkCategory -eq 'Public'){
 $taskBefore=@(Get-NetFirewallRule -Name 'MTGONext-PrivateLAN-*' -ErrorAction SilentlyContinue).Count
 & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $taskHelper -GatewayExecutable $GatewayExecutable -Address $taskActual.IPAddress
 if($LASTEXITCODE -ne 1){throw 'Public network was not refused'}
 $taskAfter=@(Get-NetFirewallRule -Name 'MTGONext-PrivateLAN-*' -ErrorAction SilentlyContinue).Count
 if($taskAfter -ne $taskBefore){throw 'Unexpected firewall mutation'}
 Write-Output 'PASS actual Public network refused; owned firewall-rule count unchanged.'
}
Write-Output 'PASS real helper with command doubles: exact executable/interface/IP/subnet/TCP 5443/Private/edge-block scope. No positive firewall rule installed.'
