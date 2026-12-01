# Crimson Dusk — غسق قرمزي

An original 2D pixel-art sword action game for Android (and any browser).

![screenshot](screenshot.png)

## Play
- **Android:** download `CrimsonDusk.apk` from the latest *Crimson Dusk* release (built automatically by GitHub Actions) and install it.
- **Browser:** open `www/index.html`.

## Controls
| Touch | Keyboard | Action |
|---|---|---|
| ◀ ▶ | ← → / A D | Move |
| ⚔ ضرب | Z / J | Attack (tap repeatedly for a 4-hit combo; in the air: 2-hit air combo) |
| ▲ قفز | X / K / Space | Jump (double jump in the air) |
| » اندفاع | C / L / Shift | Dash (invincible; attack during dash = piercing thrust) |
| ✦ خارقة | V / U | Ultimate, when the purple bar is full |

Waves get harder; every 5th wave is a boss (the Crimson Warden).

## Structure
- `www/` – the game (HTML5 canvas, no dependencies). All art is drawn procedurally in code; all sounds are synthesized.
- `android/` – a small native Android wrapper (WebView, fullscreen, landscape) that packages `www/` as app assets.
- `.github/workflows/crimson-dusk-android.yml` – builds the APK on every push.

Build locally (needs the Android SDK): `cd android && gradle assembleDebug`.
