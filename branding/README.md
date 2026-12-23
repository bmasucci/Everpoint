# Everpoint logo and icons

- `logo-source.png` — the original neon logo (winged plane, night navy background), 1254 × 1254.
- `icon-1024.png` — rounded square app icon with transparent margins.
- `everpoint.ico` — Windows .exe icon (used by `Everpoint.Desktop.csproj`).
- In the app (`src/Everpoint.App/Assets`): `everpoint.png` (window icon), `logo-mark.png` (the neon cut out of its
  background, header), and `tray.png` (coloured Windows tray icon).

Everything is generated from `logo-source.png`:

```bash
python3 tools/build_icons.py branding/logo-source.png /tmp/icons
```
