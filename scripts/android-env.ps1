$ErrorActionPreference = 'Stop'
$toolsRoot = 'D:\Software\android-tools'
$jdk = Get-ChildItem -LiteralPath "$toolsRoot\jdk" -Directory |
    Where-Object { Test-Path (Join-Path $_.FullName 'bin\javac.exe') } |
    Select-Object -First 1
if (!$jdk) { throw 'Portable JDK not found under D:\Software\android-tools\jdk' }
$env:JAVA_HOME = $jdk.FullName
$env:ANDROID_HOME = "$toolsRoot\sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:ANDROID_HOME\cmdline-tools\latest\bin;$env:Path"
$localProperties = Join-Path (Split-Path $PSScriptRoot -Parent) 'android\local.properties'
if (!(Test-Path -LiteralPath $localProperties)) {
    $escapedSdk = $env:ANDROID_HOME.Replace('\', '\\').Replace(':', '\:')
    Set-Content -LiteralPath $localProperties -Value "sdk.dir=$escapedSdk" -Encoding ascii
}
