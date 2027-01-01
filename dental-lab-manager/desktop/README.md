# Dental Manager for Windows

A small Electron shell. It starts on `choose.html`, where the user picks dental clinic or
dental laboratory. Laboratory opens https://dental-lab-manager.netlify.app in the same
window; clinic shows "coming soon" until that area exists. The laboratory app itself stays on the web, so every web update reaches the desktop app
automatically; there is nothing to reinstall.

- External links open in the default browser; the window only shows the app's own site.
- Camera, microphone, location and notification requests are refused.
- Without internet, a local page offers a retry button.

## Build (from Linux or Windows)

    npm install
    npx electron-builder --win portable zip --x64

Installer (recommended): `npm run dist:setup` builds the app, then compiles
`installer/installer.nsi` with the native `makensis` (Linux: `apt-get install nsis`; no
Wine needed). Output: `dist/DentalManager-Setup-<version>.exe`. It installs per user in
`%LOCALAPPDATA%\Programs\Dental Manager` (no administrator rights), adds Desktop and
Start-menu shortcuts and an entry in Windows "Apps" for uninstalling.

Portable: `npx electron-builder --win portable --x64` gives a single exe that runs without
installation.

The executable is not code-signed, so Windows SmartScreen shows "Windows protected your
PC" on first launch (More info → Run anyway). Signing needs a code-signing certificate.
