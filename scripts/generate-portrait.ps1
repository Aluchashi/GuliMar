$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path $PSScriptRoot -Parent
$source = [System.Drawing.Bitmap]::new((Join-Path $root 'art/characters/reference/1.দুর্জয়.png'))
$crop = [System.Drawing.Bitmap]::new(456, 485, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($crop)
$g.DrawImage($source, [System.Drawing.Rectangle]::new(0,0,456,485), [System.Drawing.Rectangle]::new(1080,45,456,485), [System.Drawing.GraphicsUnit]::Pixel)
$g.Dispose(); $source.Dispose()

# Remove the neutral sheet background connected to the crop edges.
$seen = [bool[]]::new(456 * 485)
$queue = [Collections.Generic.Queue[int]]::new()
function Visit-PortraitPixel([int]$x, [int]$y) {
  if ($x -lt 0 -or $x -ge 456 -or $y -lt 0 -or $y -ge 485) { return }
  $i = $y * 456 + $x
  if ($seen[$i]) { return }
  $seen[$i] = $true
  $c = $crop.GetPixel($x,$y)
  $hi = [Math]::Max($c.R,[Math]::Max($c.G,$c.B))
  $lo = [Math]::Min($c.R,[Math]::Min($c.G,$c.B))
  if ($lo -gt 110 -and ($hi - $lo) -lt 32) { $queue.Enqueue($i) }
}
for ($x=0; $x -lt 456; $x++) { Visit-PortraitPixel $x 0; Visit-PortraitPixel $x 484 }
for ($y=0; $y -lt 485; $y++) { Visit-PortraitPixel 0 $y; Visit-PortraitPixel 455 $y }
while ($queue.Count -gt 0) {
  $i = $queue.Dequeue(); $x = $i % 456; $y = [int][Math]::Floor($i / 456)
  $crop.SetPixel($x,$y,[System.Drawing.Color]::Transparent)
  Visit-PortraitPixel ($x-1) $y; Visit-PortraitPixel ($x+1) $y
  Visit-PortraitPixel $x ($y-1); Visit-PortraitPixel $x ($y+1)
}
$out = [System.Drawing.Bitmap]::new(300,320,[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($out)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.DrawImage($crop, 0,0,300,320)
$g.Dispose(); $crop.Dispose()
$dir = Join-Path $root 'assets'
New-Item -ItemType Directory -Path $dir -Force | Out-Null
$out.Save((Join-Path $dir 'durjoy-portrait.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$out.Dispose()
