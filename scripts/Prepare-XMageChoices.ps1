param([Parameter(Mandatory=$true)][string]$Classes,[string]$SpikeRoot=(Join-Path ([IO.Path]::GetTempPath()) 'mtgonext-xmage-1.4.63v2'))
$ErrorActionPreference='Stop'
$workspace=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$relative='Mage.Server/src/main/java/mage/server/game/GameSessionPlayer.java'
$revision='3094d3759325641498c084f912e33b2149e65143'
$source=Join-Path $workspace '.local/m33/research/GameSessionPlayer.java'
if(!(Test-Path -LiteralPath $source)){New-Item -ItemType Directory -Force (Split-Path -Parent $source)|Out-Null;Invoke-WebRequest -UseBasicParsing -Uri ('https://raw.githubusercontent.com/magefree/mage/'+$revision+'/'+$relative) -OutFile $source}
$text=[IO.File]::ReadAllText($source).Replace("`r`n","`n")
$utf8=New-Object Text.UTF8Encoding($false)
$sha=[Security.Cryptography.SHA256]::Create()
try{$hash=([BitConverter]::ToString($sha.ComputeHash($utf8.GetBytes($text)))).Replace('-','').ToLowerInvariant()}finally{$sha.Dispose()}
$expected='44e4152411b8a3a029b8a669edefeca394beec163e569a8ff4584c836815a986'
if($hash -ne $expected){throw 'Pinned native choice source changed; refusing runtime correction'}
$before='new GameClientMessage(getGameView(), null, choice))));'
$after='new GameClientMessage(getGameView(), null, choice), false)));'
if($text.Split([string[]]@($before),[StringSplitOptions]::None).Length -ne 2){throw 'Expected exactly one native choice delivery constructor'}
$patched=Join-Path $workspace '.local/choice-native-source/mage/server/game/GameSessionPlayer.java'
New-Item -ItemType Directory -Force (Split-Path -Parent $patched),$Classes|Out-Null
[IO.File]::WriteAllText($patched,$text.Replace($before,$after),$utf8)
& javac -encoding UTF-8 -classpath (Join-Path $SpikeRoot 'server/lib/*') -d $Classes $patched
if($LASTEXITCODE -ne 0){throw 'Native choice delivery correction failed to compile'}
$record=@{sourceRevision=$revision;sourcePath=$relative;sourceSha256=$expected;patchedSourceSha256=(Get-FileHash -LiteralPath $patched -Algorithm SHA256).Hash.ToLowerInvariant();before=$before;after=$after;purpose='Use the supported uncompressed native choice callback; retain depth/reference/array/byte guards and exact engine offers';originalJarsModified=$false}
[IO.File]::WriteAllText((Join-Path $Classes 'choice-runtime-correction.json'),($record|ConvertTo-Json),$utf8)
