# Builds dist\Everpoint-windows\Everpoint.exe (self-contained with the .NET runtime and native audio libraries)
# and dist\Everpoint-windows.zip. Requires the .NET 10 SDK.
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Out = Join-Path $Root "dist\Everpoint-windows"
$Zip = Join-Path $Root "dist\Everpoint-windows.zip"

if (Test-Path $Out) { Remove-Item -Recurse -Force $Out }
if (Test-Path $Zip) { Remove-Item -Force $Zip }

dotnet publish (Join-Path $Root "src\Everpoint.Desktop\Everpoint.Desktop.csproj") `
    -c Release `
    -r win-x64 `
    --self-contained true `
    -o $Out

Get-ChildItem -Path $Out -Filter "*.pdb" | Remove-Item -Force
Compress-Archive -Path $Out -DestinationPath $Zip

Write-Host "Done: $Out\Everpoint.exe"
