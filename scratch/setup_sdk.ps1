# Standalone Android SDK Setup Script for Windows (No Android Studio required)

$sdkPath = "C:\Android\Sdk"
if (Test-Path $sdkPath) {
    Remove-Item -Path $sdkPath -Recurse -Force -ErrorAction SilentlyContinue
}
New-Item -ItemType Directory -Force -Path $sdkPath | Out-Null
Write-Host "Created fresh Android SDK directory at $sdkPath"

$webClient = New-Object System.Net.WebClient

# 1. Download and Extract Android Platform-Tools (contains adb)
$platformToolsUrl = "https://dl.google.com/android/repository/platform-tools-latest-windows.zip"
$platformToolsZip = "$sdkPath\platform-tools.zip"

Write-Host "Downloading Android Platform-Tools (contains adb)..."
$webClient.DownloadFile($platformToolsUrl, $platformToolsZip)

Write-Host "Extracting Platform-Tools..."
Expand-Archive -Path $platformToolsZip -DestinationPath $sdkPath -Force
Remove-Item $platformToolsZip

# 2. Download and Extract Command Line Tools (contains sdkmanager to download compiler dependencies)
$cmdlineToolsUrl = "https://dl.google.com/android/repository/commandlinetools-win-11076708_latest.zip"
$cmdlineToolsZip = "$sdkPath\cmdline-tools.zip"

Write-Host "Downloading Android Command Line Tools..."
$webClient.DownloadFile($cmdlineToolsUrl, $cmdlineToolsZip)

Write-Host "Extracting Command Line Tools..."
$tempExtractPath = "$sdkPath\temp_cmdline"
Expand-Archive -Path $cmdlineToolsZip -DestinationPath $tempExtractPath -Force

# Re-structure for sdkmanager requirement (cmdline-tools/latest/bin)
$latestPath = "$sdkPath\cmdline-tools\latest"
if (!(Test-Path $latestPath)) {
    New-Item -ItemType Directory -Force -Path $latestPath | Out-Null
}
Copy-Item -Path "$tempExtractPath\cmdline-tools\*" -Destination $latestPath -Recurse -Force
Remove-Item -Path $tempExtractPath -Recurse -Force
Remove-Item $cmdlineToolsZip

# 3. Configure User Environment Variables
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
    Write-Host "Added SDK tools to system Path."
}

# Apply environment variable changes to current session
$env:ANDROID_HOME = $sdkPath
$env:Path = $env:Path + ";" + $platformToolsDir + ";" + $cmdlineToolsDir

# 4. Accept Android Licenses and Install Platforms (API 34) and Build Tools (34.0.0)
Write-Host "Accepting licenses and downloading packages (platforms;android-34 and build-tools;34.0.0)..."
$licensesDir = "$sdkPath\licenses"
if (!(Test-Path $licensesDir)) {
    New-Item -ItemType Directory -Force -Path $licensesDir | Out-Null
}
Set-Content -Path "$licensesDir\android-sdk-license" -Value "24333f8a63b6825ec9c557d0567d05e76860e696`n84831b9409646a91c09757f8120a21d6687e14a6`n6c134030dca6585cd4c9750264f656e69124d5c1" -NoNewline
Set-Content -Path "$licensesDir\android-sdk-preview-license" -Value "84831b9409646a91c09757f8120a21d6687e14a6" -NoNewline

# Install required build tools via sdkmanager
& "$sdkPath\cmdline-tools\latest\bin\sdkmanager.bat" --install "platforms;android-34" "build-tools;34.0.0" "platform-tools"

Write-Host "========================================="
Write-Host "Android SDK Setup Complete!"
Write-Host "ANDROID_HOME is configured to $sdkPath"
Write-Host "You can now run 'adb devices' or build with 'npx expo run:android'."
Write-Host "========================================="
