$ErrorActionPreference = 'Stop'
$checks = @('http://127.0.0.1:8001/api/health', 'http://127.0.0.1:8013/api/health')
$found = $false
foreach ($url in $checks) {
    Write-Host "`n$url"
    try {
        $reply = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 8
        $text = $reply.Content
    } catch {
        $res = $_.Exception.Response
        if (-not $res) { Write-Host 'APP_NOT_REACHABLE'; continue }
        $text = $_.ErrorDetails.Message
        if (-not $text) {
            try {
                $stream = $res.GetResponseStream()
                $reader = New-Object IO.StreamReader($stream,[Text.Encoding]::UTF8)
                try { $text = $reader.ReadToEnd() } finally { $reader.Dispose() }
            } catch { $text = $null }
        }
    }
    try { $data = $text | ConvertFrom-Json } catch { Write-Host 'NOT_A_KC_STORE_HEALTH_RESPONSE'; continue }
    if ($data.engine -ne 'MySQL') { Write-Host 'NOT_A_KC_STORE_HEALTH_RESPONSE'; continue }
    $found = $true
    if ($data.status -eq 'online') { Write-Host 'MYSQL_OK'; continue }
    $reason = $data.reason
    if (-not $reason) { $reason = 'OLD_BUILD_NO_REASON' }
    Write-Host $reason
}
if (-not $found) {
    Write-Host "`nNo K & C Store server responded. Start the project and check its Terminal."
}
Write-Host "`nSend only the code above, not passwords or your .env file."
