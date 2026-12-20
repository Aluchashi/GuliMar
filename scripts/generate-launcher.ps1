$ErrorActionPreference = 'Stop'
# Resize the rendered icon masters (scripts/make-icon.js) into Android launcher mipmaps.
Add-Type -AssemblyName System.Drawing
$root = Split-Path $PSScriptRoot -Parent
$res = Join-Path $root 'android/app/src/main/res'
$masters = @{
  'ic_launcher.png' = (Join-Path $root 'assets/icon-full.png')
  'ic_launcher_round.png' = (Join-Path $root 'assets/icon-round.png')
  'ic_launcher_foreground.png' = (Join-Path $root 'assets/icon-foreground.png')
}
function Save-Icon([string]$source, [string]$target, [int]$size) {
  $src = [System.Drawing.Image]::FromFile($source)
  $bmp = [System.Drawing.Bitmap]::new($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.Clear([System.Drawing.Color]::Transparent)
  $g.DrawImage($src, 0, 0, $size, $size)
  $g.Dispose(); $src.Dispose()
  $bmp.Save($target, [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
}
foreach ($entry in @{mdpi=48; hdpi=72; xhdpi=96; xxhdpi=144; xxxhdpi=192}.GetEnumerator()) {
  $dir = Join-Path $res ('mipmap-' + $entry.Key)
  foreach ($name in $masters.Keys) {
    $px = if ($name -eq 'ic_launcher_foreground.png') { [int]($entry.Value * 2.25) } else { $entry.Value }
    Save-Icon $masters[$name] (Join-Path $dir $name) $px
  }
}
Write-Output 'Launcher icons written.'
