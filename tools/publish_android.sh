#!/bin/bash
# Builds a Release Android APK into dist/Everpoint-android/
# Requires the .NET 10 SDK with the android workload:
#   dotnet workload install android
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/dist/Everpoint-android"
rm -rf "$OUT"
dotnet publish "$ROOT/src/Everpoint.Android/Everpoint.Android.csproj" -f net10.0-android -c Release -o "$OUT"
echo "Done: check $OUT for the generated .apk package."
