param(
 [Parameter(Mandatory=$true)][ValidateSet('Fast','Integration','Desktop','RealEngine','FullEvent','Release')][string]$Group,
 [string]$Case='', [string]$PackageFile='.local/m411-package.json'
)
$ErrorActionPreference='Stop';$ProgressPreference='SilentlyContinue'
$workspace=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$packageFlag='--package-file='+$PackageFile
# No case is implied, particularly for full events or release validation. List first, choose explicitly.
$catalog=@{
 Fast=@{
  Dotnet=@{tool='dotnet';args=@('test','--no-restore','--verbosity','quiet')}
  Frontend=@{tool='npm.cmd';cwd='src/frontend';args=@('test')}
  StackUI=@{tool='npm.cmd';cwd='src/frontend';args=@('test','--','--include','app/stack-history.spec.ts','--include','app/priority-controls.spec.ts')}
 }
 Integration=@{
  Adapter=@{tool='dotnet';args=@('test','--no-restore','--filter','FullyQualifiedName~XMageTransportTests','--verbosity','quiet')}
  NativeStack=@{script='scripts/Test-XMageBridge.ps1';checks=@('StackInteractionChecks','ProjectionChecks','ProtocolChecks','PriorityPreferenceChecks','ObserverChecks')}
 }
 Desktop=@{
  StackVisual=@{tool='node';args=@('spikes/xmage/m411-visual-qa.mjs','--phase=after',$packageFlag)}
  NormalLaunch=@{tool='node';args=@('spikes/xmage/desktop-normal-launch.mjs',$packageFlag)}
 }
 RealEngine=@{
  TargetedTriggers=@{tool='node';args=@('spikes/xmage/m411-native-qa.mjs','--targets-only',$packageFlag)}
  SavedTriggerLast=@{tool='node';args=@('spikes/xmage/m411-native-qa.mjs','--targets-only','--saved-last',$packageFlag)}
  LargeStack=@{tool='node';args=@('spikes/xmage/m411-native-qa.mjs',$packageFlag)}
  ModernOpening=@{tool='node';args=@('spikes/xmage/m362-player.mjs','--ux-opening',$packageFlag)}
 }
 FullEvent=@{
  ModernMatch=@{tool='node';args=@('spikes/xmage/m33-player.mjs','Aggro',$packageFlag)}
  Tournaments=@{tool='node';args=@('spikes/xmage/m39-tournaments-qa.mjs','--four',$packageFlag)}
  LeagueCourses=@{tool='node';args=@('spikes/xmage/m41-leagues-qa.mjs',$packageFlag)}
 }
 Release=@{
  AllNativeContracts=@{script='scripts/Test-XMageBridge.ps1';checks=@()}
  SavedDataUpgrade=@{tool='node';args=@('spikes/xmage/desktop-upgrade.mjs',$packageFlag)}
 }
}
$choices=$catalog[$Group]
if(!$Case){Write-Output ($Group+' cases (nothing executed): '+(($choices.Keys|Sort-Object)-join ', '));return}
if(!$choices.ContainsKey($Case)){throw ('Unknown '+$Group+' case: '+$Case)}
$entry=$choices[$Case]
Push-Location $workspace
try{
 if($entry.script){& (Join-Path $workspace $entry.script) -Checks $entry.checks}
 else{if($entry.cwd){Set-Location -LiteralPath (Join-Path $workspace $entry.cwd)};$arguments=$entry.args;& $entry.tool @arguments;if($LASTEXITCODE -ne 0){throw ($Group+'/'+$Case+' failed with exit '+$LASTEXITCODE)}}
}finally{Pop-Location}
