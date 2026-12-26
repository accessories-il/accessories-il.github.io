# Downloads the official Dell pictures listed in dell-images.txt into site/monitors/images/dell.
# Existing files are skipped, so running it again only fills in what is missing.
param([string]$List = "$PSScriptRoot/dell-images.txt", [string]$Out = "$PSScriptRoot/../site/monitors/images/dell")
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Net.Http
Add-Type -AssemblyName System.Drawing
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
[Net.ServicePointManager]::DefaultConnectionLimit = 8
New-Item -ItemType Directory -Force -Path $Out | Out-Null
$Out = (Resolve-Path $Out).Path

function Save-Jpeg([byte[]]$Bytes, [string]$Path) {
  $ms = New-Object IO.MemoryStream(, $Bytes)
  $src = [Drawing.Image]::FromStream($ms)
  try {
    $k = [Math]::Min([double]1, [double](900 / $src.Width))
    $w = [int][Math]::Max(1, [Math]::Round($src.Width * $k)); $h = [int][Math]::Max(1, [Math]::Round($src.Height * $k))
    if ($w -lt 50 -or $h -lt 50) { throw "bad size ${w}x${h}" }
    $bmp = New-Object Drawing.Bitmap($w, $h, [Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $g = [Drawing.Graphics]::FromImage($bmp)
    try {
      $g.Clear([Drawing.Color]::White)
      $g.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      $g.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::HighQuality
      $g.DrawImage($src, 0, 0, $w, $h)
      $codec = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' } | Select-Object -First 1
      $prm = New-Object Drawing.Imaging.EncoderParameters(1)
      $prm.Param[0] = New-Object Drawing.Imaging.EncoderParameter([Drawing.Imaging.Encoder]::Quality, [long]86)
      $bmp.Save("$Path.tmp", $codec, $prm)
    } finally { $g.Dispose(); $bmp.Dispose() }
  } finally { $src.Dispose(); $ms.Dispose() }
  Move-Item -Force -LiteralPath "$Path.tmp" -Destination $Path
}

# a file under 1.5 KB is an empty picture, download it again
function Test-Good([string]$Path) { (Test-Path -LiteralPath $Path) -and ((Get-Item -LiteralPath $Path).Length -gt 1500) }

$client = New-Object Net.Http.HttpClient
$client.Timeout = [TimeSpan]::FromSeconds(20)
$client.DefaultRequestHeaders.Add('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0 Safari/537.36')
$client.DefaultRequestHeaders.Add('Accept', 'image/png,image/*;q=0.8')
$all = @(Get-Content -LiteralPath $List | Where-Object { $_.Trim() } | ForEach-Object { $p = $_.Trim() -split ' ', 2; [pscustomobject]@{ Path = (Join-Path $Out $p[0]); Name = $p[0]; Url = $p[1] } })
$lastError = ''
# never hold the update for more than 3 minutes; what is missing is downloaded next time
$clock = [Diagnostics.Stopwatch]::StartNew()
$limit = 180
foreach ($round in 1..5) {
  $todo = @($all | Where-Object { -not (Test-Good $_.Path) })
  if (-not $todo.Count -or $clock.Elapsed.TotalSeconds -gt $limit) { break }
  if ($round -gt 1) { Start-Sleep -Seconds 3 }
  for ($i = 0; $i -lt $todo.Count; $i += 6) {
    if ($clock.Elapsed.TotalSeconds -gt $limit) { break }
    $part = @($todo[$i..([Math]::Min($i + 5, $todo.Count - 1))])
    $jobs = @($part | ForEach-Object { [pscustomobject]@{ Item = $_; Task = $client.GetByteArrayAsync($_.Url) } })
    foreach ($j in $jobs) {
      try { Save-Jpeg $j.Task.GetAwaiter().GetResult() $j.Item.Path } catch { $lastError = "$($j.Item.Name): $($_.Exception.Message)" }
    }
  }
}
$missing = @($all | Where-Object { -not (Test-Good $_.Path) })
Write-Output "DELL IMAGES: $($all.Count - $missing.Count) of $($all.Count)"
if ($missing.Count) { Write-Output "Missing: $(($missing | ForEach-Object { $_.Name }) -join ', ')"; Write-Output "Last error: $lastError" }
exit 0
