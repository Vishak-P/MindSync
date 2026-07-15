# Standalone NDK Setup Script for Windows (No Android Studio required)

$sdkPath = "C:\Android\Sdk"
$ndkVersion = "27.1.12297006"
$ndkDestDir = "$sdkPath\ndk\$ndkVersion"

if (Test-Path $ndkDestDir) {
    Remove-Item -Path $ndkDestDir -Recurse -Force -ErrorAction SilentlyContinue
}
New-Item -ItemType Directory -Force -Path $ndkDestDir | Out-Null
Write-Host "Created NDK target directory at $ndkDestDir"

# Download Android NDK r27b from Google repository
$ndkUrl = "https://dl.google.com/android/repository/android-ndk-r27b-windows.zip"
$ndkZip = "$sdkPath\ndk.zip"

Write-Host "Downloading Android NDK r27b (approx. 600MB)..."
curl.exe -L -o $ndkZip $ndkUrl

Write-Host "Extracting NDK..."
$tempExtract = "$sdkPath\ndk\temp_extract"
if (Test-Path $tempExtract) {
    Remove-Item -Path $tempExtract -Recurse -Force -ErrorAction SilentlyContinue
}
New-Item -ItemType Directory -Force -Path $tempExtract | Out-Null

Expand-Archive -Path $ndkZip -DestinationPath $tempExtract -Force

# Locate the extracted ndk folder (usually named android-ndk-r27b)
$extractedFolder = Get-ChildItem -Path $tempExtract | Where-Object { $_.PSIsContainer } | Select-Object -First 1

Write-Host "Moving NDK files to $ndkDestDir..."
Copy-Item -Path "$($extractedFolder.FullName)\*" -Destination $ndkDestDir -Recurse -Force

# Clean up
Write-Host "Cleaning up temp files..."
Remove-Item -Path $tempExtract -Recurse -Force
Remove-Item $ndkZip

Write-Host "========================================="
Write-Host "Android NDK Setup Complete!"
Write-Host "NDK is installed at $ndkDestDir"
Write-Host "========================================="
