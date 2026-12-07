# QA-only dependencies for the installed musl Linux guest; never packaged or installed system-wide.
$ErrorActionPreference='Stop'
$taskWorkspace=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$taskRoot=Join-Path $taskWorkspace '.local/m35/guest-deps';$taskLibs=Join-Path $taskRoot 'libs'
New-Item -ItemType Directory -Force $taskRoot,$taskLibs | Out-Null
$taskPackages=@(
 @{File='libgcc.apk';Package='libgcc-14.2.0-r6.apk';Sha256='04f3467bc967e705221a843fe4d3de5850db826e571686e0c0ed453d38cb5c59';Member='usr/lib/libgcc_s.so.1'},
 @{File='libstdc++.apk';Package='libstdc++-14.2.0-r6.apk';Sha256='939f7c99898f3e8154207a17f4acbe8bc40437e1bb1b43f5525620ca9e452a2e';Member='usr/lib/libstdc++.so.6.0.33'}
)
foreach($taskPackage in $taskPackages){
 $taskArchive=Join-Path $taskRoot $taskPackage.File
 $taskPackage.Url='https://dl-cdn.alpinelinux.org/alpine/v3.22/main/x86_64/'+$taskPackage.Package
 if(!(Test-Path -LiteralPath $taskArchive)){Invoke-WebRequest -UseBasicParsing -Uri $taskPackage.Url -OutFile $taskArchive}
 if((Get-FileHash -LiteralPath $taskArchive -Algorithm SHA256).Hash.ToLowerInvariant() -ne $taskPackage.Sha256){throw 'QA dependency checksum mismatch'}
 & tar -xf $taskArchive -C $taskLibs $taskPackage.Member
 if($LASTEXITCODE -ne 0){throw 'QA dependency extraction failed'}
}
Copy-Item -LiteralPath (Join-Path $taskLibs 'usr/lib/libstdc++.so.6.0.33') -Destination (Join-Path $taskLibs 'usr/lib/libstdc++.so.6')
[IO.File]::WriteAllText((Join-Path $taskRoot 'manifest.json'),(@{checkedAt=[DateTime]::UtcNow.ToString('O');scope='Isolated QA library copies only; no system install or portable redistribution';packages=$taskPackages;upstreamLicenses='GPL-2.0-or-later AND LGPL-2.1-or-later, as recorded by Alpine gcc package metadata'}|ConvertTo-Json -Depth 5))
Write-Output 'Verified two pinned official Alpine libraries in the private QA workspace; guest/system configuration unchanged.'
