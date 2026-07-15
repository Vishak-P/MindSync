# Standalone Java JDK 17 setup script for Android compilations

$javaDestDir = "C:\Android\jdk-17"
if (Test-Path $javaDestDir) {
    Remove-Item -Path $javaDestDir -Recurse -Force -ErrorAction SilentlyContinue
}
New-Item -ItemType Directory -Force -Path $javaDestDir | Out-Null
Write-Host "Created JDK directory at $javaDestDir"

# Download Amazon Corretto 17 JDK ZIP
$javaUrl = "https://corretto.aws/downloads/latest/amazon-corretto-17-x64-windows-jdk.zip"
$javaZip = "$javaDestDir\jdk-17.zip"

Write-Host "Downloading Amazon Corretto JDK 17 (recommended for React Native)..."
curl.exe -L -o $javaZip $javaUrl

Write-Host "Extracting JDK 17..."
$tempExtract = "$javaDestDir\temp_extract"
Expand-Archive -Path $javaZip -DestinationPath $tempExtract -Force

# Locate the extracted jdk folder
$extractedFolder = Get-ChildItem -Path $tempExtract | Where-Object { $_.PSIsContainer } | Select-Object -First 1

# Move contents to C:\Android\jdk-17
Copy-Item -Path "$($extractedFolder.FullName)\*" -Destination $javaDestDir -Recurse -Force
Remove-Item -Path $tempExtract -Recurse -Force
Remove-Item $javaZip

# Set user environment variable JAVA_HOME
Write-Host "Setting JAVA_HOME to $javaDestDir..."
[Environment]::SetEnvironmentVariable("JAVA_HOME", $javaDestDir, "User")

Write-Host "========================================="
Write-Host "Java JDK 17 setup complete!"
Write-Host "JAVA_HOME set to $javaDestDir"
Write-Host "Restart your terminal/IDE to load the new settings, and try compiling again."
Write-Host "========================================="
