param([string]$SpikeRoot = (Join-Path ([IO.Path]::GetTempPath()) 'mtgonext-xmage-1.4.63v2'))
$ErrorActionPreference = 'Stop'
$archive = Join-Path $SpikeRoot 'xmage.zip'
$server = [IO.Path]::GetFullPath((Join-Path $SpikeRoot 'server'))
New-Item -ItemType Directory -Force $SpikeRoot | Out-Null
if (-not (Test-Path -LiteralPath $archive)) {
    Invoke-WebRequest -Uri 'https://xmage.today/files/mage-full_1.4.63-dev_2026-11-17_18-06.zip' -OutFile $archive -UseBasicParsing
}
$expected = 'B6F5D182AAFD40E531E05647A15245456FF9E7E3D5EF684CD946AF397150F191'
if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $expected) { throw 'Distribution hash mismatch; existing archive preserved for inspection.' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::OpenRead($archive)
try {
    foreach ($entry in $zip.Entries) {
        if (-not $entry.FullName.StartsWith('xmage/mage-server/') -or $entry.FullName.EndsWith('/')) { continue }
        $destination = [IO.Path]::GetFullPath((Join-Path $server $entry.FullName.Substring('xmage/mage-server/'.Length)))
        if (-not $destination.StartsWith($server + [IO.Path]::DirectorySeparatorChar)) { throw 'Archive path escapes isolated server directory.' }
        New-Item -ItemType Directory -Force (Split-Path $destination) | Out-Null
        if (-not (Test-Path -LiteralPath $destination)) { [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $destination) }
    }
} finally { $zip.Dispose() }
$config = Join-Path $server 'config/config.xml'
[xml]$xml = Get-Content -LiteralPath $config
$xml.config.server.serverAddress = '127.0.0.1'
$xml.config.server.port = '17181'
$xml.config.server.secondaryBindPort = '17182'
$xml.config.server.maxGameThreads = '4'
$xml.config.server.maxSecondsIdle = '3600'
$xml.Save($config)
Write-Output "Prepared isolated server: $server"
