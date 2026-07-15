# Post-download extraction and package installation script
$sdkPath = "C:\Android\Sdk"
$cmdlineToolsZip = "$sdkPath\cmdline-tools.zip"

if (!(Test-Path $cmdlineToolsZip)) {
    Write-Error "Could not find downloaded zip at $cmdlineToolsZip"
    exit 1
}

Write-Host "Extracting Command Line Tools..."
$tempExtractPath = "$sdkPath\temp_cmdline"
Expand-Archive -Path $cmdlineToolsZip -DestinationPath $tempExtractPath -Force

Write-Host "Restructuring Command Line Tools..."
$latestPath = "$sdkPath\cmdline-tools\latest"
if (!(Test-Path $latestPath)) {
    New-Item -ItemType Directory -Force -Path $latestPath | Out-Null
}
Copy-Item -Path "$tempExtractPath\cmdline-tools\*" -Destination $latestPath -Recurse -Force
Remove-Item -Path $tempExtractPath -Recurse -Force
Remove-Item $cmdlineToolsZip

Write-Host "Setting Environment Variables..."
[Environment]::SetEnvironmentVariable("ANDROID_HOME", $sdkPath, "User")
$currentPath = [Environment]::GetEnvironmentVariable("Path", "User")
$platformToolsDir = "$sdkPath\platform-tools"
$cmdlineToolsDir = "$sdkPath\cmdline-tools\latest\bin"

$pathUpdated = $false
$pathEntries = $currentPath -split ";"

if ($pathEntries -notcontains $platformToolsDir) {
    $currentPath = $currentPath + ";" + $platformToolsDir
    $pathUpdated = $true
}
if ($pathEntries -notcontains $cmdlineToolsDir) {
    $currentPath = $currentPath + ";" + $cmdlineToolsDir
    $pathUpdated = $true
}

if ($pathUpdated) {
    [Environment]::SetEnvironmentVariable("Path", $currentPath, "User")
    Write-Host "System Path updated."
}

Write-Host "Accepting Android SDK licenses..."
$licensesDir = "$sdkPath\licenses"
if (!(Test-Path $licensesDir)) {
    New-Item -ItemType Directory -Force -Path $licensesDir | Out-Null
}
Set-Content -Path "$licensesDir\android-sdk-license" -Value "24333f8a63b6825ec9c557d0567d05e76860e696`n84831b9409646a91c09757f8120a21d6687e14a6`n6c134030dca6585cd4c9750264f656e69124d5c1" -NoNewline
Set-Content -Path "$licensesDir\android-sdk-preview-license" -Value "84831b9409646a91c09757f8120a21d6687e14a6" -NoNewline

Write-Host "Downloading compile packages (platforms;android-34 and build-tools;34.0.0)..."
& "$sdkPath\cmdline-tools\latest\bin\sdkmanager.bat" --install "platforms;android-34" "build-tools;34.0.0" "platform-tools"

Write-Host "SDK Installation and configuration complete!"
