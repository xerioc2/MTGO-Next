param([string]$SpikeRoot=(Join-Path ([IO.Path]::GetTempPath()) 'mtgonext-xmage-1.4.63v2'))
$ErrorActionPreference='Stop'
$workspace=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$root=Join-Path $workspace '.local/xmage-catalog'
New-Item -ItemType Directory -Path $root -Force|Out-Null
$source=Join-Path $workspace 'spikes/xmage/bridge/ExportCardCatalog.java'
$pin=Get-Content -LiteralPath (Join-Path $workspace 'spikes/xmage/native/pin.json') -Raw|ConvertFrom-Json
$server=Join-Path $SpikeRoot 'server'
foreach($entry in $pin.jars.PSObject.Properties){if((Get-FileHash -LiteralPath (Join-Path $server $entry.Name) -Algorithm SHA256).Hash.ToLowerInvariant() -ne $entry.Value){throw 'Pinned native runtime changed'}}
$fingerprint=(Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash.ToLowerInvariant()+'-'+$pin.archiveSha256
$output=Join-Path $root 'xmage.ndjson'
$stamp=Join-Path $root 'pin.txt'
if((Test-Path -LiteralPath $output) -and (Test-Path -LiteralPath $stamp) -and (Get-Content -LiteralPath $stamp -Raw).Trim() -eq $fingerprint){Write-Output 'Pinned public XMage catalog is cached.';return}
$classes=Join-Path $root 'classes';New-Item -ItemType Directory -Path $classes -Force|Out-Null
& javac -encoding UTF-8 -classpath (Join-Path $server 'lib/*') -d $classes $source
if($LASTEXITCODE -ne 0){throw 'Native catalog exporter compilation failed'}
Push-Location $root
try{& java '-Xmx1800m' '-Djava.awt.headless=true' -cp ($classes+';'+(Join-Path $server 'lib/*')) ExportCardCatalog $output $fingerprint;if($LASTEXITCODE -ne 0){throw 'Native catalog export failed'}}finally{Pop-Location}
[IO.File]::WriteAllText($stamp,$fingerprint)
