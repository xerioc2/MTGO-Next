param([Parameter(Mandatory=$true)][string]$Classes,[string]$SpikeRoot=(Join-Path ([IO.Path]::GetTempPath()) 'mtgonext-xmage-1.4.63v2'))
$ErrorActionPreference='Stop'
$workspace=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$relative='Mage.Common/src/main/java/mage/view/GameView.java'
$revision='3094d3759325641498c084f912e33b2149e65143'
$source=Join-Path $workspace ('.local/xmage-research/source/'+$relative)
if(!(Test-Path -LiteralPath $source)){New-Item -ItemType Directory -Force (Split-Path -Parent $source)|Out-Null;Invoke-WebRequest -UseBasicParsing -Uri ('https://raw.githubusercontent.com/magefree/mage/'+$revision+'/'+$relative) -OutFile $source}
$text=[IO.File]::ReadAllText($source).Replace("`r`n","`n")
$utf8=New-Object Text.UTF8Encoding($false)
$sha=[Security.Cryptography.SHA256]::Create()
try{$hash=([BitConverter]::ToString($sha.ComputeHash($utf8.GetBytes($text)))).Replace('-','').ToLowerInvariant()}finally{$sha.Dispose()}
$expected='c9c2768c16d3084a2a499cdf9e0db310b27c712e2ea97b83fc88ac851349680f'
if($hash -ne $expected){throw 'Pinned native stack source changed'}
$field='private final CardsView stack = new CardsView();'
$loop='for (StackObject stackObject : state.getStack()) {'
foreach($needle in @($field,$loop)){if($text.Split([string[]]@($needle),[StringSplitOptions]::None).Length -ne 2){throw 'Expected exactly one native stack projection anchor'}}
# Add public stack controller metadata only; no rules, legal decisions or hidden collections change.
# Both bundled server and bridge load this class. Keep the pinned explicit serialVersionUID=1L.
$text=$text.Replace($field,$field+"`n    private final Map<UUID, UUID> stackControllers = new LinkedHashMap<>();`n    public Map<UUID, UUID> getStackControllers() { return stackControllers; }")
$text=$text.Replace($loop,$loop+"`n            stackControllers.put(stackObject.getId(), stackObject.getControllerId());")
$patched=Join-Path $workspace '.local/stack-native-source/mage/view/GameView.java'
New-Item -ItemType Directory -Force (Split-Path -Parent $patched),$Classes|Out-Null
[IO.File]::WriteAllText($patched,$text,$utf8)
& javac -encoding UTF-8 -classpath (Join-Path $SpikeRoot 'server/lib/*') -d $Classes $patched
if($LASTEXITCODE -ne 0){throw 'Native stack view extension failed to compile'}
$record=@{sourceRevision=$revision;sourcePath=$relative;sourceSha256=$expected;patchedSourceSha256=(Get-FileHash -LiteralPath $patched -Algorithm SHA256).Hash.ToLowerInvariant();purpose='Project native public stack controller IDs; unchanged rules and serialized UID';originalJarsModified=$false}
[IO.File]::WriteAllText((Join-Path $Classes 'stack-view-extension.json'),($record|ConvertTo-Json),$utf8)
