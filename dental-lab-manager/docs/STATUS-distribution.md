# Status: distribution of Dental Lab Manager (paused, to continue)

Updated: 27 Dec 2026.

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
  - `DentalLabManager-Setup-1.0.0.exe`: NSIS installer, per-user, with shortcuts and uninstaller.
  - Portable exe.
- Neither file is code-signed (SmartScreen warning). The installer has not yet been
  tested on a real Windows PC.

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
