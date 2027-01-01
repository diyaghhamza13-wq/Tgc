# Play Console — build 1.0.0 (4), Phase 1 (production-only cases)

Paste the block below into the **Claude in Chrome** side panel, with Play Console open on
**Dental Lab Manager**. Before that, download the build 4 `.aab` file to the computer
(link given in chat).

State on 10 Dec 2026:
- The Phase 1 database migration is applied in production.
- The web version is live, with the Phase 1 privacy policy at `/privacy`.
- Build 4 contains the Phase 1 code: no patient names, and uploads limited to 3D
  production files.

---

```
You are helping me update Google Play Console for Dental Lab Manager (app.dentallabmanager).
Context: Google rejected release 3 because a personal developer account cannot publish an app declared as "Healthcare Services and Management". I changed the app (build 4, version code 4): it no longer stores patient names or any patient information, and file uploads are limited to 3D production files (STL, PLY, OBJ, 3MF). It is a production tool for dental laboratories (manufacturing of crowns, bridges and implant parts).

RULES:
- Change only what is listed. Before any Save, Submit, Send for review or Roll out, stop, show me what you entered and wait for my "OK".
- Do not delete anything except where a step says so. Do not change prices, countries or other sections.
- If a screen differs from what is described, stop and tell me.

STEP 1 — Upload build 4 to production
Test and release → Production → Create new release (or Edit the existing release that contains version code 3).
- Remove version code 3 from the release if it is there, and upload the file I will choose (version code 4). When the file picker opens, tell me and wait: I will choose the .aab file myself.
- Release name: 4 (1.0.0)
- Release notes (en-US): Production-only work orders: cases no longer contain patient names; uploads limited to 3D production files.
- Stop before Save / Next / Roll out.

STEP 2 — Closed testing
Test and release → Testing → Closed testing → the existing track. Create a new release with the same version code 4 bundle (choose it from the library: "Add from library"), same release notes. Stop before Save.

STEP 3 — Health apps declaration
Policy and programs → App content → Health apps → Manage.
- Untick "Healthcare Services and Management" and every other health category.
- Tick only "My app doesn't provide any health features".
- Stop before Save.

STEP 4 — Data safety
Policy and programs → App content → Data safety → Manage. Change only:
- Health and fitness → Health info: UNTICK (not collected).
- Photos and videos → Videos: UNTICK (not collected).
Keep everything else exactly as it is now (Name, Email, User IDs, Address, Phone, Other info, Photos (optional, profile photo and lab logo), Files and docs (optional), App interactions, Other user-generated content; nothing shared; delete URL https://dental-lab-manager.netlify.app/delete-account).
Show me the Preview and stop before the final Save.

STEP 5 — Store listing screenshots (read only)
Grow users → Store presence → Main store listing → Phone screenshots. Describe each screenshot in one line (what screen it shows, and whether any patient name, photo of a person, X-ray or medical image is visible). Change nothing. Wait for me.

STEP 6 — Send for review
Publishing overview: show me the full list of changes. Send for review only after my "OK".

Start with Step 1.
```

---

## Appeal text (only if Google rejects again with "Inaccurate Health Apps Declaration")

> Dental Lab Manager is a production-management tool for dental laboratories (manufacturers of
> crowns, bridges and implant components). Since version code 4 the app does not collect or
> store any patient information: work orders are identified only by a case number and an
> optional clinic order reference, and uploads are limited to 3D production files. The app
> provides no diagnosis, treatment, clinical advice, patient monitoring or health records,
> and it is used only by laboratory staff. We therefore declared that the app does not
> provide health features. Privacy policy: https://dental-lab-manager.netlify.app/privacy
