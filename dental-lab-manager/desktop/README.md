# Dental Lab Manager for Windows

A small Electron shell that opens https://dental-lab-manager.netlify.app in its own
window. The app itself stays on the web, so every web update reaches the desktop app
automatically; there is nothing to reinstall.

- External links open in the default browser; the window only shows the app's own site.
- Camera, microphone, location and notification requests are refused.
- Without internet, a local page offers a retry button.

## Build (from Linux or Windows)

    npm install
    npx electron-builder --win portable zip --x64

Output in `dist/`: `DentalLabManager-<version>-portable.exe` (one file, no installation)
and a zip of the unpacked app. The NSIS installer target (`npm run dist:win`) needs a
working Wine on Linux, or a Windows machine.

The executable is not code-signed, so Windows SmartScreen shows "Windows protected your
PC" on first launch (More info → Run anyway). Signing needs a code-signing certificate.
