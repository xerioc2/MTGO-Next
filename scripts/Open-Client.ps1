$ErrorActionPreference='Stop'
$workspace=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$credential=Get-Content -LiteralPath (Join-Path $workspace '.local/app-private/access.json') -Raw | ConvertFrom-Json
$grant=Invoke-RestMethod 'http://127.0.0.1:5274/api/auth/grant' -Method Post -ContentType 'application/json' -Headers @{Authorization=('Bearer '+$credential.automationToken)} -Body '{}'
# The single-use, 60-second browser grant is a fragment, never a server URL query or privileged bridge token.
Start-Process ('http://localhost:4200/#mtgo-pair='+[Uri]::EscapeDataString($grant.pairingCode))
