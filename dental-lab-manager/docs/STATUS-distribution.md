# Status: distribution of Dental Lab Manager 

Updated: 30 Dec 2026.

## Download page (live)
- https://dental-lab-manager.netlify.app/download (EN/FR/AR), Netlify deploy 6b34e6add20ad1de1844467b.
- Windows: `DentalLabManager-Setup-1.0.1.exe`; installed, started and uninstalled on Windows in CI.
- Android: `DentalLabManager-1.0.0.apk`, EAS build 4956616e (versionCode 4, Android 7+).
  Not yet tested on a phone.
- iPhone: Add to Home Screen.
- The two binaries are NOT in git. Every new Netlify deploy must include them in
  `download/`, or the download links stop working.

## Prepared, not live (1 Jan 2027)
- Desktop app renamed to Dental Manager (1.2.0): start screen with clinic ("coming soon") or laboratory.
- Web: side menu and multi-column pages on computers, stage order fixed in Arabic.
- /download points to `DentalManager-Setup-1.2.0.exe`. Every deploy must contain in `download/`:
  that file, `DentalLabManager-1.0.0.apk` and `DentalLabManager-Setup-1.0.1.exe` (used by the CI upgrade test).

## Google Play
- Rejected again on 12 Dec 2026 for "Inaccurate Health Apps Declaration". Google
  considers dental-lab case management to be "Healthcare Services and Management",
  even without patient names.
- Declaring that category requires an Organization developer account.
- Current Play state:
  - App category: Business; Health apps: "no health features" (rejected).
  - Build 4 (Phase 1) is uploaded but not published.
  - Nothing is pending. Do not resubmit without a decision.

## Phase 1 (live)
- Migration 20261114155851 is applied in production.
- The web app is live on Netlify with the Phase 1 privacy policy and /delete-account.

## Windows desktop app (done)
- Source: `desktop/` (Electron shell around the web app).
- Artifacts:
  - `DentalLabManager-Setup-1.0.1.exe`: NSIS installer, per-user, with shortcuts and uninstaller.
  - Do not use 1.0.0: its uninstaller could delete a folder chosen by the user.
- The installer is not code-signed (SmartScreen warning).

## Microsoft Store (read 27 Dec 2026, policies v7.20)
- There is no health-app rule like Google's. Policy 10.5.5 only restricts collecting health data.
- Policy 10.14: a Company account is required for "any person acting in relation to
  their trade or profession". A professional app will therefore likely need a company
  (D-U-N-S or business documents). The account itself is free.
- EXE submissions need a code-signing certificate. MSIX is signed by Microsoft for free.

## Options discussed for next time
1. Web link and PWA install button.
2. One download page on the site:
   - Windows Setup.exe;
   - Android APK, built with EAS as a direct download;
   - iPhone via "Add to Home Screen".

   Install warnings are explained in EN/FR/AR. **Recommended.**
3. Sending the files directly (WhatsApp, Google Drive).
4. Long term: auto-entrepreneur + D-U-N-S. This unlocks Google Play (Organization), the
   Microsoft Store (Company) and Implant Finder.
