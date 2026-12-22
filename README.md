# e-Tanim: Web Dashboard

> Web dashboard for **e-Tanim: AI-Assisted Integrated Crop Management System**, an
> irrigation, misting, fertilization and harvest-readiness monitor for tomato,
> eggplant and bell pepper.
> Francine Avielle E. Sayson · Rinan Geo M. Sundiang · Haygies Jessica G. Suñga

The dashboard is the remote interface of e-Tanim. It shows live readings and status
and sends manual override commands. **It does not decide when to irrigate, mist or
fertilize.** Those decisions run on the ESP32-WROOM-32D and work without internet.
Firebase only carries data, commands and log entries between the devices and this
dashboard.

Related repositories: `esp32_firmware` (ESP32 control logic) and `eTanim-inference`
(Mini PC harvest-maturity pipeline).

---

## Features

| Area | What the dashboard does |
|------|-------------------------|
| Accounts | Email and password sign-in. Registration needs the device code printed (as a QR code and as text) on the e-Tanim unit. Password reset by email |
| Environmental sensors | Average temperature, humidity and soil moisture; per-zone readings with VPD and the irrigation state each zone is in (stop, emergency, normal, idle) |
| Climate zones | **Lowland** = tomato (`lowland-t`) + eggplant (`lowland-e`), readings averaged. **Highland** = bell pepper (`highland`) |
| Manual override | Timed runs of 10 to 30 s for lowland irrigation, highland irrigation, fertilization and misting; the unit ends each run |
| Auto-mode settings | Per zone: `smNormal`, `smEmergency`, `smStop` (soil moisture, %) and `vpdGate` (kPa). Misting: temperature and humidity thresholds |
| Fertilization schedule | Days, start time and duration (10 to 30 s) for the single shared fertilization line |
| Reservoir levels | Water and fertilizer level bars, an editable alert level (5 to 95%, default 30%), stale-data detection |
| Misting status | Manual state, highland reading against thresholds, water-reservoir lockout |
| Harvest maturity | Per-fruit records with stage, confidence and sighting times, snapshots on request, mark as harvested with Undo |
| Notifications | Bell with unread badge for `reservoir_low`, `reservoir_sensor`, `harvest_ready` and `harvest_check` |
| Activity log | Shared, append-only feed of manual actions, timer shutoffs, threshold and schedule changes, tagged with who did them |
| Display | Dark mode, °C/°F toggle (all stored values stay in °C) |

Pages: **Dashboard**, **Crop Monitor**, **Irrigation, Fertilization & Misting**,
**Reservoir Levels**, **Reports** (sensor averages and detections, export to CSV, Excel or PDF),
**Activity Log** and **Settings**, plus the sign-in pages
(**Login**, **Register**, **Reset Password**). Every page except the sign-in pages
requires a signed-in account.

---

## Stack

| Layer | Technology |
|-------|------------|
| Framework | Vue 3 (Composition API), Vue Router 4 |
| Build tool | Vite 5 (single-file build via `vite-plugin-singlefile`) |
| Styling | Tailwind CSS 3 |
| Accounts | Firebase Authentication (email and password) |
| Live state | Firebase Realtime Database (JavaScript SDK v10) |
| Activity log | Cloud Firestore (JavaScript SDK v10) |
| QR scanning | `zxing-wasm`, reading the camera through `getUserMedia` |
| Snapshots | Cloud Storage for Firebase |
| Charts and exports | Chart.js, jsPDF |
| Hosting | Firebase Hosting (`dist/`, security headers in `firebase.json`) |

There is no custom backend: no Flask, Express, Cloud Functions, MQTT broker or GraphQL
server. An "endpoint" in e-Tanim is a path in the database.

---

## Quick start

### 1. Install

```bash
npm install
```

### 2. Configure Firebase

Create a `.env` file in the project root. `.env` and `.env.*` are git-ignored, so
copy the template below. Values come from the
[Firebase Console](https://console.firebase.google.com/) → Project settings → Your apps.

```
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_DATABASE_URL=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

`API_KEY`, `DATABASE_URL` and `PROJECT_ID` are required. If they are missing, the app
shows a "Firebase Not Configured" screen. **There is no demo mode** in the current build.

In the Firebase Console, turn on **Authentication → Email/Password**. Other providers
(including Google) should stay off, because the device code is what gates registration.

### 3. Run and build

```bash
npm run dev       # development server
npm run build     # production build to dist/
npm run preview   # serve the production build locally
```

### 4. Deploy

```bash
firebase deploy --only hosting,database
```

`firebase.json` currently configures hosting and Realtime Database rules only.
`firestore.rules` must be published from the Firebase Console (or add a `firestore`
entry to `firebase.json`).

---

## Accounts and device codes

Every physical unit carries a **device code** (for example `ET-7F3K2Q`) printed as a QR
code and as plain text. To register, a person scans the QR code (or types the code),
then creates an account with an email and password.

- Codes are **reusable**. Several accounts (for example a household) can join one unit
  with the same code. Each account that joins is added under
  `deviceAccessCodes/{code}/members/{uid}`.
- After sign-up, the dashboard saves `systemId` and the normalized `code` under
  `users/{uid}`. The database rules use the code to check membership.
- A code is stripped to capitals and digits (A–Z, 0–9) and must be 6 to 12 characters.
  The hyphen in a printed label is not part of the database key: `ET-7F3K2Q` is stored
  as `ET7F3K2Q`.
- The QR may contain the bare code or a URL with a `code` query parameter. Both are
  read the same way. The app never opens the URL.
- Codes are created by hand in the Firebase Console. A code record has `systemId`
  (string, up to 32 characters) and `active: true`. Set `active` to `false` to turn a
  code off. Do not create `members`; the app adds it.

The code check happens before sign-in, so `deviceAccessCodes/{code}` is publicly
readable. This keeps casual sign-ups out. It is not a hard security boundary.

---

## Data model

Everything a unit owns is under `systems/{systemId}/`. `deviceAccessCodes` and `users` are at the root.

### Realtime Database

| Path | Contents | Writer |
|------|----------|--------|
| `sensors/{lowland-t\|lowland-e\|highland}` | `moisture`, `temperature`, `humidity`, `updatedAt`, optional `plant` | ESP32 |
| `averages/{temperature\|humidity\|moisture\|vpd}` | Number | ESP32 |
| `reservoirs/{water\|fertilizer}` | `level`, `low`, `sensorOk`, `updatedAt` | ESP32 |
| `control/relay_{lowland\|highland\|fert\|mist}` | `true` to start a run, with `_seconds` (10 to 30) and `_at` (server time) | Dashboard; the ESP32 writes `false` when it ends |
| `control/clear_fault_{lowland\|highland\|mist}` | Boolean | Dashboard |
| `status/faults/{lowland\|highland\|misting}` | `locked`, `failures`, `since` | ESP32 |
| `status/miniPc/lastCycleAt` | Heartbeat | Mini PC |
| `config/thresholds`, `config/thresholds_highland` | `smNormal`, `smEmergency`, `smStop`, `vpdGate` | Dashboard |
| `config/misting` | `tempOn`, `humidityOn` | Dashboard |
| `config/fert_schedule` | `startHour`, `startMinute`, `durationSec`, `days` | Dashboard |
| `config/reservoir_low/{water\|fertilizer}` | Whole number, 5 to 95 | Dashboard |
| `detections/{crop}/{fruitId}` | `stage`, `confidence`, `firstSeen`, `updatedAt`, `harvested`, `harvestedAt`, `entries` | Mini PC; members write `harvested`, `harvestedAt` |
| `frame_requests/{id}` | `crop`, `fruitId`, `entryId`, `framePath`, `requestedAt` | Dashboard; the Mini PC deletes it |
| `notifications/{id}` | `type`, `message`, `createdAt` and type-specific fields | ESP32 or Mini PC; members resolve `harvest_check` |
| `deviceAccessCodes/{code}` | `systemId`, `active`, `members/{uid}` | By hand; each account adds itself |
| `users/{uid}` | `systemId`, `code` | The account itself, readable only by it |

Each `config` node has an `_updated` marker so the ESP32 downloads it only when it changes.
Payloads are validated before display (`src/security/validator.js`).

### Cloud Firestore and Storage

- `systems/{systemId}/activity_log/{id}`: `message`, `color`, `type`, `timestamp`, `createdAt`, `by`, `category`, `manual`. Signed-in read and create only.
- `systems/{systemId}/zone_period_averages/{date_zone_period}`: read by Reports. Client writes are denied.
- `systems/{systemId}/frames/{crop}/{file}` (Storage): cropped fruit images written by the Mini PC.

### Sample sensor payload

```json
{
  "sensors": {
    "lowland-t": { "plant": "tomato",      "moisture": 62, "temperature": 31.0, "humidity": 68, "updatedAt": 1790000000000 },
    "lowland-e": { "plant": "eggplant",    "moisture": 58, "temperature": 31.5, "humidity": 66, "updatedAt": 1790000000000 },
    "highland": { "plant": "bell_pepper", "moisture": 66, "temperature": 26.0, "humidity": 78, "updatedAt": 1790000000000 }
  }
}
```

The dashboard accepts only these plants: `tomato`, `eggplant`, `bell_pepper`.

---

## Constants that must match the firmware

These values are **provisional** and live in the dashboard. The ESP32 firmware makes
the actual decisions, so keep both sides identical.

| Constant | Lowland | Highland | Location |
|----------|---------|----------|----------|
| `smNormal` (soil moisture at or below this starts a Normal run) | 70 % | 75 % | `LOWLAND_IRRIGATION_DEFAULTS` / `HIGHLAND_IRRIGATION_DEFAULTS` in `src/components/RelayControl.vue`, and `src/composables/useSensorData.js` |
| `smEmergency` (waters regardless of VPD) | 60 % | 70 % | same |
| `smStop` (a running session ends) | 80 % | 80 % | same |
| `vpdGate` (a Normal start also needs VPD at or above this) | 0.6 kPa | 0.6 kPa | same |
| Misting defaults | 32 °C, 70 % | | `THRESHOLD_CONFIG` in `RelayControl.vue` and `MISTING_DEFAULTS` in `src/composables/useMisting.js` |
| Reservoir low level (default) | 30 % | | `RESERVOIR_LOW_PCT` in `src/security/validator.js` |

The irrigation state shown on the dashboard is for display. It is not the command
that opens a valve.

Misting starts when highland temperature is at or above its threshold **or**
humidity is at or below its threshold (DOC-CAP 2.3).

### Freshness rules

| Data | Marked stale after | Why |
|------|--------------------|-----|
| Reservoir reading | 3 min | ESP32 heartbeat is 60 s |
| Mini PC heartbeat | 1 h | 10-minute detection cycle |
| Highland reading (misting panel) | 60 s | ESP32 uploads every 10 s |

---

## Security and access

Reading and controlling the system are separated:

- **Reading a unit's data needs membership** of an active code for that unit. Firestore and Storage need only sign-in.
- **Only signed-in members of a unit can write** `control` and `config` paths. The rules check the code's `members` list, not just `users/{uid}/systemId`, because any signed-in user can write their own `users/{uid}` record. A code with `active: false` loses write access.
- Browsers cannot write `sensors`, `averages` or `reservoirs`, and write only the fields listed above in `detections` and `notifications`. The ESP32 (database secret) and the Mini PC (`firebase-admin`) bypass rules.
- Each account reads and writes only its own `users` record.
- Unregistered accounts cannot control the system.
- Activity log: signed-in users only. The client limits itself to 20 writes per minute, and Firestore rejects entries whose timestamp is more than 5 minutes off.
- Firebase errors are never shown raw, to avoid exposing project details.
- Hosting sends HSTS, `X-Frame-Options: DENY`, `nosniff`, a strict referrer policy and a restrictive permissions policy.

---

## Project structure

```
src/
├── main.js, App.vue, style.css, firebase.js
├── router/index.js                    # public auth routes + protected app routes
│
├── auth/
│   ├── useAuth.js                     # sign-in, sign-out, reset, change email/password
│   └── useDeviceAccessCode.js         # check a device code, join a unit
│
├── views/
│   ├── LoginView.vue, RegisterView.vue, ResetPasswordView.vue
│   ├── Dashboard.vue                  # sensors, reservoirs, misting, harvest, activity log
│   ├── CropMonitorView.vue            # harvest maturity per crop
│   ├── IrrigationView.vue             # override controls, fertilizer schedule, zone readings
│   ├── ReservoirView.vue              # water and fertilizer levels, alert level
│   ├── ActivityLogView.vue            # full activity feed
│   ├── ReportsView.vue                # sensor averages, detections, export
│   └── SettingsView.vue               # dark mode, temperature unit, account
│
├── components/
│   ├── AppNavBar.vue, SidebarNav.vue
│   ├── DeviceAccessGate.vue           # QR scan or manual code entry
│   ├── NotificationBell.vue           # unread badge + dropdown
│   ├── RelayControl.vue               # manual override + threshold settings (4 circuits)
│   ├── FertScheduleCard.vue           # fertilizer schedule editor
│   ├── ZoneCard.vue, SensorStat.vue
│   ├── ReservoirCard.vue              # level bar + alert level
│   ├── MistingStatusCard.vue, ControlStatusCard.vue
│   └── DetectionCard.vue              # harvest maturity per crop
│
├── composables/
│   ├── useSensorData.js               # zones, VPD, irrigation state
│   ├── useReservoirs.js               # reservoirs/* and config/reservoir_low
│   ├── useDetections.js               # detections/*
│   ├── useMisting.js                  # misting state, thresholds, highland reading
│   ├── useNotifications.js            # notifications/* (latest 20, per-browser read state)
│   ├── useActivityLog.js              # Firestore log writer + live feed
│   ├── useRelayAutoOff.js             # enforces *_off_at deadlines, logs shutoffs once
│   ├── useQrScanner.js                # camera + zxing-wasm decoding
│   └── useTempUnit.js, useDarkMode.js
│
├── utils/                             # report export, ranges, formatting
│
└── security/
    ├── validator.js                   # payload validation for every node read
    └── rateLimiter.js                 # client-side rate limiting
```

`database.rules.json` and `firestore.rules` are in the project root.

---

## Standards alignment

The dashboard is the software-quality subject of ISO/IEC 25010:2023 in the paper
(Table 3): functional suitability (monitoring, manual override, notifications),
performance efficiency (prompt response to user input) and a simple user interface.

---

## Current status and known limitations

- The dashboard expects the updated ESP32 firmware. Do not use it with the old firmware: a manual run there has no time limit.
- The updated firmware and the database rules have not been verified against the live project.
- The Mini PC pipeline is not yet updated to the layout above.
- Nothing writes `zone_period_averages` yet, so Sensor Averages has no live data.
- Device codes are a registration gate, not a hard boundary. The code lookup is a public read.