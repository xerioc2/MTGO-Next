param([string]$SpikeRoot=(Join-Path ([IO.Path]::GetTempPath()) 'mtgonext-xmage-1.4.63v2'))
$ErrorActionPreference='Stop'
$workspace=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$stage=Join-Path $workspace ('.local/portable/'+[DateTime]::UtcNow.ToString('yyyyMMddTHHmmssZ')+'-'+[Guid]::NewGuid().ToString('N').Substring(0,6))
$allowed=[IO.Path]::GetFullPath((Join-Path $workspace '.local'))+[IO.Path]::DirectorySeparatorChar
if(!$stage.StartsWith($allowed,[StringComparison]::OrdinalIgnoreCase)){throw 'Portable output escaped the workspace .local directory'}
$runtime=Join-Path $stage 'runtime';$app=Join-Path $stage 'app'
New-Item -ItemType Directory -Force $runtime,$app|Out-Null
Push-Location $workspace
try{
 & (Join-Path $PSScriptRoot 'Build-XMageCatalog.ps1') -SpikeRoot $SpikeRoot
 $nativePin=Get-Content -LiteralPath 'spikes/xmage/native/pin.json' -Raw|ConvertFrom-Json
 $server=Join-Path $SpikeRoot 'server'
 foreach($entry in $nativePin.jars.PSObject.Properties){$file=Join-Path $server $entry.Name;if((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant() -ne $entry.Value){throw ('Pinned native jar changed: '+$entry.Name)}}
 & dotnet publish src/MtgoNext.Host/MtgoNext.Host.csproj -c Release -r win-x64 --self-contained true -o (Join-Path $runtime 'backend') --verbosity minimal
 if($LASTEXITCODE -ne 0){throw 'Self-contained backend build failed'}
 & dotnet publish src/MtgoNext.Desktop.Runtime/MtgoNext.Desktop.Runtime.csproj -c Release -r win-x64 --self-contained true -o (Join-Path $runtime 'supervisor') --verbosity minimal
 if($LASTEXITCODE -ne 0){throw 'Self-contained desktop runtime build failed'}
 & dotnet publish src/MtgoNext.Multiplayer.Server/MtgoNext.Multiplayer.Server.csproj -c Release -r win-x64 --self-contained true -o (Join-Path $runtime 'gateway') --verbosity minimal
 if($LASTEXITCODE -ne 0){throw 'Self-contained private gateway build failed'}
 Push-Location src/frontend
 try{& npm.cmd run build;if($LASTEXITCODE -ne 0){throw 'Frontend production build failed'}}finally{Pop-Location}
 Copy-Item -LiteralPath 'src/frontend/dist/client/browser' -Destination (Join-Path $runtime 'frontend') -Recurse
 $javaPin=Get-Content -LiteralPath 'src/desktop/runtime-pin.json' -Raw|ConvertFrom-Json
 $cache=Join-Path $workspace '.local/desktop-research';New-Item -ItemType Directory -Force $cache|Out-Null
 $archive=Join-Path $cache $javaPin.javaArchive
 if(!(Test-Path -LiteralPath $archive)){Invoke-WebRequest -UseBasicParsing -Uri $javaPin.javaUrl -OutFile $archive}
 if((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant() -ne $javaPin.javaSha256){throw 'Java runtime checksum mismatch'}
 $unpack=Join-Path $stage 'java-extract';Expand-Archive -LiteralPath $archive -DestinationPath $unpack
 $javaDir=@(Get-ChildItem -LiteralPath $unpack -Directory);if($javaDir.Count -ne 1){throw 'Unexpected Java archive layout'}
 Copy-Item -LiteralPath $javaDir[0].FullName -Destination (Join-Path $runtime 'java') -Recurse
 $engine=Join-Path $runtime 'engine/server';New-Item -ItemType Directory -Force $engine|Out-Null
 foreach($dir in @('lib','plugins','config')){Copy-Item -LiteralPath (Join-Path $server $dir) -Destination (Join-Path $engine $dir) -Recurse}
 foreach($file in @('LICENSE.txt','log4j.properties')){if(Test-Path -LiteralPath (Join-Path $server $file)){Copy-Item -LiteralPath (Join-Path $server $file) -Destination (Join-Path $engine $file)}}
 $classes=Join-Path $stage 'bridge-classes';New-Item -ItemType Directory -Force $classes|Out-Null
 $sources=@('ManualPreferences','PriorityPreferences','TriggerOrdering','StackProjection','NativeHistory','ChoiceWindow','UserRequests','DecisionTrace','TraceSnapshot','NativeRuntimeTrace','DecisionSelections','RecoveryVault','ConstructedFormats','MatchLane','LimitedLane','DraftLane','RulesFixtures','AmountAnswer','SerializationProbe','BoundedJavaSerializationManager','NativeDecisionRegistry','NativeCapabilities','DeckPreflight','HeadlessBridge','VisibleCardProjection','CompetitionTool','ObserverProjection','BroadcastProjection','ObserverBridge','DecisionProtocol','BridgeAccess','CallbackOrder','RemotingPolicy','LocalServer')|ForEach-Object {Join-Path $workspace ('spikes/xmage/bridge/'+$_+'.java')}
 $sources+=Join-Path $workspace 'spikes/xmage/native/NativeCallbackTrace.java'
 & javac -encoding UTF-8 -classpath (Join-Path $server 'lib/*') -d $classes $sources
 if($LASTEXITCODE -ne 0){throw 'Production Java bridge compilation failed'}
 & (Join-Path $PSScriptRoot 'Prepare-XMageLimited.ps1') -Classes $classes -SpikeRoot $SpikeRoot
 & (Join-Path $PSScriptRoot 'Prepare-XMageChoices.ps1') -Classes $classes -SpikeRoot $SpikeRoot
 & (Join-Path $PSScriptRoot 'Prepare-XMageStack.ps1') -Classes $classes -SpikeRoot $SpikeRoot
 New-Item -ItemType Directory -Force (Join-Path $runtime 'bridge')|Out-Null
 & jar --create --file (Join-Path $runtime 'bridge/mtgonext-bridge.jar') -C $classes .
 if($LASTEXITCODE -ne 0){throw 'Production Java bridge jar failed'}
 foreach($file in @('main.cjs','preload.cjs','cache-notice.cjs','startup.html','server-main.cjs','server-preload.cjs','server.html','server-renderer.js','lan-host.cjs','Configure-LanFirewall.ps1')){Copy-Item -LiteralPath ('src/desktop/'+$file) -Destination (Join-Path $app $file)}
 $desktopVersion=(Get-Content -LiteralPath 'src/desktop/package.json' -Raw|ConvertFrom-Json).version
 [IO.File]::WriteAllText((Join-Path $app 'package.json'),(@{name='mtgo-next';productName='MTGO Next';version=$desktopVersion;main='main.cjs';private=$true}|ConvertTo-Json),(New-Object Text.UTF8Encoding($false)))
 New-Item -ItemType Directory -Force (Join-Path $runtime 'notices')|Out-Null
 Copy-Item -LiteralPath 'LICENSE' -Destination (Join-Path $runtime 'notices/MTGO-Next-LICENSE.txt')
 Copy-Item -LiteralPath 'spikes/xmage/THIRD-PARTY-NOTICES.md' -Destination (Join-Path $runtime 'notices/XMage-NOTICES.md')
 Copy-Item -LiteralPath 'spikes/xmage/native/UPSTREAM-LICENSE.txt' -Destination (Join-Path $runtime 'notices/XMage-LICENSE.txt')
 Copy-Item -LiteralPath 'src/desktop/runtime-pin.json' -Destination (Join-Path $runtime 'notices/runtime-pin.json')
 Copy-Item -LiteralPath 'spikes/xmage/native/pin.json' -Destination (Join-Path $runtime 'notices/xmage-pin.json')
 & node scripts/Package-Desktop.mjs $stage
 if($LASTEXITCODE -ne 0){throw 'Desktop packaging failed'}
 $package=Get-Content -LiteralPath (Join-Path $stage 'package-result.json') -Raw|ConvertFrom-Json
 $zip=Join-Path $stage ('MTGO-Next-'+$desktopVersion+'-win-x64-portable.zip')
 Compress-Archive -LiteralPath $package.directory -DestinationPath $zip -CompressionLevel Optimal
 $result=@{at=[DateTime]::UtcNow.ToString('O');stage=$stage;directory=$package.directory;archive=$zip;sha256=(Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant();bytes=(Get-Item -LiteralPath $zip).Length;playerMode=$true;runtimeFiles=$package.runtimeFiles;publicRedistributionReview='Pending; local alpha build only; no upload or publication authorized'}
 [IO.File]::WriteAllText((Join-Path $workspace '.local/portable-current.json'),($result|ConvertTo-Json -Depth 3),(New-Object Text.UTF8Encoding($false)))
 $result|ConvertTo-Json -Depth 3
}finally{Pop-Location}
