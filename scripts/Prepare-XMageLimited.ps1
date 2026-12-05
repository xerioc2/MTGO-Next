param([Parameter(Mandatory=$true)][string]$Classes,[string]$SpikeRoot=(Join-Path ([IO.Path]::GetTempPath()) 'mtgonext-xmage-1.4.63v2'))
$ErrorActionPreference='Stop'
$workspace=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$relative='Mage.Server/src/main/java/mage/server/tournament/TournamentSession.java'
$revision='3094d3759325641498c084f912e33b2149e65143'
$expected='991c0fb98ac87ae70672738283bcd4fe48ed19e88e3f79c7a2d8a728b1250912'
$source=Join-Path $workspace ('.local/xmage-research/m30/'+$relative)
if(!(Test-Path -LiteralPath $source)){
 New-Item -ItemType Directory -Force (Split-Path -Parent $source)|Out-Null
 Invoke-WebRequest -UseBasicParsing -Uri ('https://raw.githubusercontent.com/magefree/mage/'+$revision+'/'+$relative) -OutFile $source
}
$text=[IO.File]::ReadAllText($source).Replace("`r`n","`n")
$utf8=New-Object Text.UTF8Encoding($false)
$sha=[Security.Cryptography.SHA256]::Create()
try{$hash=([BitConverter]::ToString($sha.ComputeHash($utf8.GetBytes($text)))).Replace('-','').ToLowerInvariant()}finally{$sha.Dispose()}
if($hash -ne $expected){throw 'Pinned tournament-session source changed; refusing to compile a runtime correction'}
$before='int remaining = (int) futureTimeout.getDelay(TimeUnit.SECONDS);'
$after='int remaining = futureTimeout == null ? 0 : (int) futureTimeout.getDelay(TimeUnit.SECONDS);'
if($text.Split([string[]]@($before),[StringSplitOptions]::None).Length -ne 2){throw 'Expected exactly one construction-time correction'}
$patched=Join-Path $workspace '.local/limited-native-source/mage/server/tournament/TournamentSession.java'
New-Item -ItemType Directory -Force (Split-Path -Parent $patched),$Classes|Out-Null
[IO.File]::WriteAllText($patched,$text.Replace($before,$after),$utf8)
& javac -encoding UTF-8 -classpath (Join-Path $SpikeRoot 'server/lib/*') -d $Classes $patched
if($LASTEXITCODE -ne 0){throw 'Native unlimited-construction correction failed to compile'}
$record=@{sourceRevision=$revision;sourcePath=$relative;sourceSha256=$expected;patchedSourceSha256=(Get-FileHash -LiteralPath $patched -Algorithm SHA256).Hash.ToLowerInvariant();before=$before;after=$after;purpose='Honor native zero construction-time option without null timeout access or automatic human deck construction';originalJarsModified=$false}
[IO.File]::WriteAllText((Join-Path $Classes 'limited-runtime-correction.json'),($record|ConvertTo-Json),$utf8)
