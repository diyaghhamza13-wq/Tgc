# Play Console corrections — Dental Lab Manager, build 1.0.0 (2)

Paste everything below the line into the **Claude in Chrome** side panel while
**Play Console → Dental Lab Manager** is open.

These answers describe **build 1.0.0 (2)**, the build in review. Do not use the Phase 1
drafts (`google-play-data-safety-DRAFT.md`) for this build.

**Evidence:** `support.google.com/googleplay/android-developer/answer/…`
- 14738291: Health apps declaration
- 10787469: Data Safety
- 13327111: account deletion

---

You are helping me correct my Google Play Console for the app **Dental Lab Manager**
(`app.dentallabmanager`), after a rejection for "Inaccurate Health Apps Declaration".

**Rules:**
- Change ONLY what is listed below.
- Before clicking any **Save**, **Submit** or **Send for review** button, stop, show me
  what you entered, and wait for my "OK".
- Do not delete anything.
- Do not change other sections, tracks, prices or countries.
- If a screen differs from what is described, stop and tell me.

## Step 1 — Health apps declaration
Go to **Policy and programs → App content → Health apps → Manage**.
- Select **only** **Healthcare Services and Management**. In the list it sits under
  "Medical".
- Untick **"My app doesn't provide any health features"** and every other category.
- If a second page asks for details, use: "Production and workflow management for dental
  laboratories. Dental technicians manage work orders received from dentists (crowns,
  bridges, implant parts), production stages, responsibilities and quality control. The
  app stores dental work-order data that can relate to a patient. It does not provide
  diagnosis, treatment, clinical advice or patient monitoring, and it is not a medical
  device. Users are dental laboratory professionals."
- Stop before **Save**.

## Step 2 — Data safety
Go to **Policy and programs → App content → Data safety → Manage**.

**Data collection and security:**
- Does your app collect or share any of the required user data types? **Yes**
- Is all of the user data collected by your app encrypted in transit? **Yes**
- Account creation method: **Username and password**. Employees sign in with a
  laboratory code, an employee code and a PIN.
- **Delete account URL:** `https://dental-lab-manager.netlify.app/delete-account`.
  Use it only once I confirm that page is live. Otherwise stop and ask me.
- Can users request deletion of some or all of their data without deleting their
  account? **Yes** (same URL).

**Data types.** For every type marked collected:
- Collected: **Yes**
- Shared: **No**
- Processed ephemerally: **No**

| Data type | Collected | Required / optional | Purposes |
|---|---|---|---|
| Personal info → Name | Yes | Required | App functionality; Account management |
| Personal info → Email address | Yes | Optional | App functionality; Account management |
| Personal info → User IDs | Yes | Required | App functionality; Account management; Fraud prevention, security and compliance |
| Personal info → Address | Yes | Optional | App functionality |
| Personal info → Phone number | Yes | Optional | App functionality |
| Personal info → Other info | Yes | Required | App functionality |
| Health and fitness → Health info | Yes | Required | App functionality |
| Photos and videos → Photos | Yes | Optional | App functionality |
| Photos and videos → Videos | Yes | Optional | App functionality |
| Files and docs | Yes | Optional | App functionality |
| App activity → App interactions | Yes | Required | App functionality; Fraud prevention, security and compliance |
| App activity → Other user-generated content | Yes | Optional | App functionality |

**Not collected** (leave unticked):
- Location;
- Financial info;
- Fitness info;
- Messages;
- Audio;
- Calendar;
- Contacts;
- Web browsing;
- In-app search history;
- Installed apps;
- Other actions;
- App info and performance;
- Device or other IDs;
- Race/ethnicity, political or religious beliefs, sexual orientation.

Stop before **Save**.

## Step 3 — Main store listing
Go to **Grow users → Store presence → Main store listing**. In each language that exists
(English, French, Arabic), in the **Full description**, replace only these texts:

| Language | Find | Replace with |
|---|---|---|
| English | `digital prescription` | `digital work order` |
| English | `DIGITAL PRESCRIPTION` | `DIGITAL WORK ORDER` |
| English | the line about attached files | `• Attach case files: 3D scans (STL, PLY, OBJ), DICOM, PDF and images` |
| French | `prescription numérique` | `fiche de travail numérique` |
| French | `PRESCRIPTION NUMÉRIQUE` | `FICHE DE TRAVAIL NUMÉRIQUE` |
| French | the line about attached files | `• Fichiers du cas : scans 3D (STL, PLY, OBJ), DICOM, PDF et images` |
| Arabic | `بوصفة رقمية كاملة` | `بأمر عمل رقمي كامل` |
| Arabic | `الوصفة الرقمية` | `أمر العمل الرقمي` |
| Arabic | the line about attached files | `• إرفاق ملفات الطلب: مسوحات ثلاثية الأبعاد (STL وPLY وOBJ) وDICOM وPDF وصور` |

If a description says "No patient names, photos or medical images", remove that sentence.
Build 1.0.0 (2) does not meet it. Keep everything else unchanged.

Stop before **Save**.

## Step 4 — Send for review
Go to **Publishing overview**. Show me the list of changes. Click **Send changes for
review** only after my "OK".
