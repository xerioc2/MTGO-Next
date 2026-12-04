$ErrorActionPreference = 'Stop'
# Uses the bridge's fixed loopback development endpoint; never enumerates or kills Java processes.
$workspace = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$credential = Get-Content -LiteralPath (Join-Path $workspace '.local/xmage-private/credentials.json') -Raw | ConvertFrom-Json
Invoke-RestMethod -Uri 'http://127.0.0.1:5280/shutdown' -Method Post -ContentType 'application/json' -Headers @{ Authorization=('Bearer ' + $credential.token) } -Body '{}' -TimeoutSec 10
