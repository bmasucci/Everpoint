# Builds a Release Android APK into dist\Everpoint-android\
# Requires the .NET 10 SDK with the android workload:
#   dotnet workload install android
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Out = Join-Path $Root "dist\Everpoint-android"

if (Test-Path $Out) { Remove-Item -Recurse -Force $Out }

dotnet publish (Join-Path $Root "src\Everpoint.Android\Everpoint.Android.csproj") `
    -f net10.0-android `
    -c Release `
    -o $Out

Write-Host "Done: check $Out for the generated .apk package."
