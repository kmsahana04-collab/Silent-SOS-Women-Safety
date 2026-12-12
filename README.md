# Silent SOS — Women Safety

> **"Can't Shout? Just Tap."**

A full-stack, mobile-first women safety prototype built with **React + Vite**, **Django + Django REST Framework + SQLite**, **Leaflet.js**, **OSRM / Photon / Nominatim**, and **Google Gemini API** for discreet emergency signaling, safe road routing, smart journey check-ins, fake-call escape, and paired guardian monitoring.

---

## Core Features

1. **Silent SOS + Instant Calculator Disguise**
   - **Zero-login User Mode** automatically provisions a device token (`/api/auth/device/`).
   - Single tap on the central **SILENT SOS** button triggers **zero sound and zero vibration**, switches immediately into a fully functional **Calculator** (`112=` unlocks back to Silent SOS), captures live GPS (or Bengaluru preset fallback), starts a 2-minute silent audio evidence buffer (`MediaRecorder` with timer fallback), and logs the alert to `/api/sos/`.

2. **Guardian Account, Pairing & Live Monitor**
   - Users tap **Connect Guardian** in the header to generate a 15-minute pairing code (`/api/guardian/invite/`).
   - Guardians register or log in (`/api/auth/register/`, `/api/auth/login/`), enter the pairing code (`/api/guardian/join/`), and monitor linked alerts + journey help requests in real time via 2-second polling (`/api/guardian/dashboard/`).
   - Supports **User View (Sahana)**, **Guardian Monitor**, and **Split-Screen Demo Mode** in the same browser using separate role tokens.
   - Includes live Leaflet pin + 1 km safety mesh, emergency sound alarm, audio evidence player, and demo status panels for Police Control Room (112), trusted contacts, and nearby volunteers.

3. **Safe Route Map & Smart Journey Check-In**
   - Live India location autocomplete (Photon) and multi-route road calculation (OSRM).
   - Scores each road route against nearby SQLite incident reports (within 500 m), highlighting the safest route in **Emerald Green** and higher-risk corridors in **Crimson Red**.
   - **Smart Journey Check-In** (`/api/journeys/`): set an expected arrival time with live countdown and **Reached Safely**, **Need Help**, or **Cancel** actions.
   - **Gemini AI Risk Summary** (`/api/ai-insights/`): uses `GEMINI_API_KEY` via `google-genai` when set, with a dynamic SQLite-backed fallback analyzer when offline or unconfigured.

4. **Fake Call Escape**
   - One-tap immediate ring or 5-second delayed incoming call from **Amma ❤️** (or Appa / Hostel friend) with Web Audio ringtone chime, live call timer, and spoken voice prompt (*"Hello Sahana, I am waiting outside the gate, come fast"*).

5. **Zero-Friction Anonymous Reporting**
   - No-login form with India search, GPS reverse-geocoding, and interactive **Pick on Map** pin selector to log incidents to SQLite via `/api/reports/`.

---

## Quick Local Setup (< 2 Minutes)

### 1. Start the Django Backend

```bash
cd backend
python -m venv venv

# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# macOS / Linux:
# source venv/bin/activate

pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

Optional: Enable live Google Gemini AI insights by creating `backend/.env`:
```env
GEMINI_API_KEY=your_google_gemini_api_key
```
*(If omitted, `/api/ai-insights/` automatically falls back to the built-in local risk pattern analyzer.)*

The Django API runs at `http://127.0.0.1:8000`.

### 2. Start the React Frontend (Web)

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser. Vite automatically proxies `/api/*` requests to `http://127.0.0.1:8000`.

### 3. Build / Run as Native Android App (Capacitor)

An installable debug APK is generated at `frontend/android/app/build/outputs/apk/debug/app-debug.apk`.

1. Start Django listening on all interfaces so your emulator or Android phone can reach it:
   ```bash
   cd backend
   python manage.py runserver 0.0.0.0:8000
   ```
2. Rebuild & sync web changes into Android anytime:
   ```bash
   cd frontend
   npm run android:sync
   ```
3. Build the APK from terminal (or open `frontend/android` in Android Studio):
   ```bash
   cd frontend/android
   .\gradlew.bat assembleDebug
   ```
   - **Android Emulator:** Connects automatically to `http://10.0.2.2:8000/api`.
   - **Physical Android Phone:** Install `app-debug.apk`, and on the welcome screen set the **Django Backend API URL** to `http://<YOUR_PC_LAN_IP>:8000/api` (or run `adb reverse tcp:8000 tcp:8000` over USB and set `http://127.0.0.1:8000/api`).

---

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health/` | Backend health check |
| `POST` | `/api/auth/device/` | Create anonymous User device account & token |
| `POST` | `/api/auth/register/`, `/api/auth/login/` | Guardian account registration & login |
| `POST` | `/api/guardian/invite/`, `/api/guardian/join/` | 15-minute Guardian pairing flow |
| `GET` | `/api/guardian/dashboard/` | Paired Guardian live alerts & help journeys |
| `POST` | `/api/guardian/alerts/<id>/resolve/` | Guardian resolves a linked SOS alert |
| `GET`, `POST` | `/api/sos/` | List or create Silent SOS alerts (token auth) |
| `PATCH`, `DELETE` | `/api/sos/<id>/` | Update audio status or resolve an SOS alert |
| `GET`, `POST` | `/api/journeys/` | List or start Smart Journey Check-ins |
| `PATCH` | `/api/journeys/<id>/action/` | Confirm `safe`, `help`, or `cancel` |
| `GET`, `POST` | `/api/reports/` | List or submit anonymous incident reports |
| `GET`, `POST` | `/api/ai-insights/` | Gemini AI / fallback risk pattern summary |

## Verification Tests

```bash
cd backend
python manage.py test sos_api
```
