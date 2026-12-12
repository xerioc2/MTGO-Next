param(
 [Parameter(Mandatory=$true)][ValidateSet('Fast','Integration','Desktop','RealEngine','FullEvent','Release')][string]$Group,
 [string]$Case='', [string]$PackageFile='.local/tapping-package.json'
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
  BroadcastUI=@{tool='npm.cmd';cwd='src/frontend';args=@('test','--','--include','app/broadcast-screen.spec.ts','--include','app/broadcast-route.spec.ts','--include','app/competitions.spec.ts')}
  CardTapping=@{tool='npm.cmd';cwd='src/frontend';args=@('test','--','--include','app/card-tapping.spec.ts','--include','app/card-interactions.spec.ts','--include','app/battlefield-presentation.spec.ts')}
  PhysicalZones=@{tool='npm.cmd';cwd='src/frontend';args=@('test','--','--include','app/physical-zones.spec.ts','--include','app/gameplay-effects.spec.ts')}
  NaturalTabletop=@{tool='npm.cmd';cwd='src/frontend';args=@('test','--','--include','app/battlefield-layout.spec.ts','--include','app/card-interactions.spec.ts','--include','app/visual-media.spec.ts','--include','app/gameplay-effects.spec.ts')}
  CacheNotice=@{tool='node';args=@('scripts/Test-CacheNotice.cjs')}
  NativeCacheMigration=@{tool='dotnet';args=@('test','--no-restore','--filter','FullyQualifiedName~NativeCacheMigrationTests','--verbosity','quiet')}
 }
 Integration=@{
  DeckPreflight=@{script='scripts/Test-XMageBridge.ps1';checks=@('DeckPreflightChecks','ProtocolChecks','GeneralChoiceChecks')}
  Adapter=@{tool='dotnet';args=@('test','--no-restore','--filter','FullyQualifiedName~XMageTransportTests','--verbosity','quiet')}
  NativeStack=@{script='scripts/Test-XMageBridge.ps1';checks=@('StackInteractionChecks','ProjectionChecks','ProtocolChecks','PriorityPreferenceChecks','ObserverChecks')}
  Broadcast=@{tool='dotnet';args=@('test','--no-restore','--filter','FullyQualifiedName~BroadcastTests|FullyQualifiedName~CompetitionTests','--verbosity','quiet')}
  NativeBroadcast=@{script='scripts/Test-XMageBridge.ps1';checks=@('BroadcastChecks','ObserverChecks','GeneralChoiceChecks')}
  TournamentFormats=@{script='scripts/Test-XMageBridge.ps1';checks=@('CompetitionValidationChecks','SwissPairingChecks')}
 }
 Desktop=@{
  DeckReviewM51=@{tool='node';args=@('spikes/xmage/m51-player.mjs','--validation-only',$packageFlag)}
  StackVisual=@{tool='node';args=@('spikes/xmage/m411-visual-qa.mjs','--phase=after',$packageFlag)}
  BroadcastVisual=@{tool='node';args=@('spikes/xmage/m42-broadcast-visual-qa.mjs',$packageFlag)}
  TournamentOrganizer=@{tool='node';args=@('spikes/xmage/m43-tournaments-qa.mjs','--organizer-probe',$packageFlag)}
  CardTapping=@{tool='node';args=@('spikes/xmage/card-tapping-visual.mjs',$packageFlag)}
  NormalLaunch=@{tool='node';args=@('spikes/xmage/desktop-normal-launch.mjs',$packageFlag)}
  BattlefieldM48=@{tool='node';args=@('spikes/xmage/m48-visual.mjs',$packageFlag)}
  BattlefieldM49=@{tool='node';args=@('spikes/xmage/m49-visual.mjs',$packageFlag)}
  LayoutStabilityM49=@{tool='node';args=@('spikes/xmage/m49-visual.mjs','--stability-only','--native-layout-file=spikes/xmage/visual-fixtures/m49-layout-stability.json',$packageFlag)}
  MediaM49=@{tool='node';args=@('spikes/xmage/m49-media.mjs',$packageFlag)}
  CacheMigrationM49=@{tool='node';args=@('spikes/xmage/m49-cache.mjs',$packageFlag)}
 }
 RealEngine=@{
  SupportedDecksM51=@{tool='node';args=@('spikes/xmage/m51-player.mjs',$packageFlag)}
  TargetedTriggers=@{tool='node';args=@('spikes/xmage/m411-native-qa.mjs','--targets-only',$packageFlag)}
  SavedTriggerLast=@{tool='node';args=@('spikes/xmage/m411-native-qa.mjs','--targets-only','--saved-last',$packageFlag)}
  LargeStack=@{tool='node';args=@('spikes/xmage/m411-native-qa.mjs',$packageFlag)}
  BroadcastConsent=@{tool='node';args=@('spikes/xmage/m42-tournaments-qa.mjs','--broadcast-probe',$packageFlag)}
  BroadcastSwitch=@{tool='node';args=@('spikes/xmage/m42-tournaments-qa.mjs','--broadcast-four-probe',$packageFlag)}
  BroadcastRoleRotation=@{tool='node';args=@('spikes/xmage/m42-tournaments-qa.mjs','--role-rotation-probe',$packageFlag)}
  SideboardTransition=@{tool='node';args=@('spikes/xmage/m42-tournaments-qa.mjs','--transition-probe',$packageFlag)}
  ModernOpening=@{tool='node';args=@('spikes/xmage/m362-player.mjs','--ux-opening',$packageFlag)}
  CardTapping=@{tool='node';args=@('spikes/xmage/card-tapping-native.mjs',$packageFlag)}
  TournamentEightOpening=@{tool='node';args=@('spikes/xmage/m43-tournaments-qa.mjs','--eight-probe',$packageFlag)}
  BattlefieldM48=@{tool='node';args=@('spikes/xmage/m48-player.mjs',$packageFlag)}
  CommanderTwoM48=@{tool='node';args=@('spikes/xmage/m48-player.mjs','--commander-two',$packageFlag)}
  CommanderFourM48=@{tool='node';args=@('spikes/xmage/m48-player.mjs','--commander',$packageFlag)}
  PhysicalZonesM48=@{tool='node';args=@('spikes/xmage/card-tapping-native.mjs','--review-zones',$packageFlag)}
  AttachmentsM48=@{tool='node';args=@('spikes/xmage/card-tapping-native.mjs','--review-attachments',$packageFlag)}
  MixedTableM49=@{tool='node';args=@('spikes/xmage/card-tapping-native.mjs','--review-mixed',$packageFlag)}
  SideboardM49=@{tool='node';args=@('spikes/xmage/m49-player.mjs','--sideboard-only',$packageFlag)}
  CommanderTwoM49=@{tool='node';args=@('spikes/xmage/m49-player.mjs','--commander-two',$packageFlag)}
  CommanderFourM49=@{tool='node';args=@('spikes/xmage/m49-player.mjs','--commander',$packageFlag)}
  TournamentBroadcast=@{tool='node';args=@('spikes/xmage/m43-tournaments-qa.mjs','--broadcast-four-probe',$packageFlag)}
 }
 FullEvent=@{
  ModernMatch=@{tool='node';args=@('spikes/xmage/m33-player.mjs','Aggro',$packageFlag)}
  Tournaments=@{tool='node';args=@('spikes/xmage/m39-tournaments-qa.mjs','--four',$packageFlag)}
  CompetitiveTournament=@{tool='node';args=@('spikes/xmage/m42-tournaments-qa.mjs','--tournament-only',$packageFlag)}
  TournamentPauperMatch=@{tool='node';args=@('spikes/xmage/m43-tournaments-qa.mjs','--format-match',$packageFlag)}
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
