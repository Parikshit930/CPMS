# Nexora Smart Campus OS & Problem Management System (CPMS)

**Tagline:** One Smart Campus App — Zero-Proxy Attendance, Live Rooms, Study Hub, Movement Pass & AI Grievance Triage.

Full-stack AI/ML-enabled **Smart Campus PWA & Mobile Platform** built with **Django REST Framework**, **Scikit-Learn**, **React 19 (Vite + TypeScript + Tailwind CSS + Framer Motion)**, and **Capacitor 8** (auto-updating PWA, Android APK & iOS).

---

## Key Features

- **Post-Login Glass UI Campus Hub**: 2-column mobile / 3-column desktop frosted Glass UI (`backdrop-blur-md`) launcher with `Attendance & QR`, `Empty Room Finder`, `PYQs & Flashcards`, `Doubts & Cabins`, `Lost & Found`, `To-Do & Streaks`, `Movement Pass`, and `Raise Complaint`, plus a unified **Settings & Campus Tools** hub (`/student/settings`, `/admin/settings`) with Lite Performance Mode.
- **4-Layer Zero-Proxy Smart Attendance & 75% Safe Margin Predictor** (`/student/attendance`, `/admin/attendance`):
  - **5-Second Rotating HMAC QR + Live Projector Symbol Challenge**: QR refreshes every 5s with a synchronized glowing symbol (`🦁`, `🚀`, `⚡`, `🔥`) to block WhatsApp screenshot forwarding.
  - **SonicLock Classroom Audio Beacon (Web Audio API)**: Faculty speaker emits an inaudible 18.5 / 19.2 kHz room tone verified via FFT on the student's phone mic.
  - **Biometric Pass + 1-Device Lock**: WebAuthn Fingerprint/FaceID + SHA-256 `device_hash` blocks bringing a second phone (`403 Proxy Blocked`).
  - **Live Photo Grid & Auto-Sync**: Faculty sees student profile pics live, can revoke in 1 tap, and closing a session automatically updates **75% Safe Margin** (`Safe: can miss X classes` vs `Attend next X classes`).
  - **Faculty-Only CSV Import**: Department/Faculty admins can bulk-import attendance and weekly student timetables (`sample_csvs/`) with 10-minute pre-lecture room alerts.
- **Live Empty Study Room & Open Lab Finder** (`/student/rooms`, `/admin/rooms`): Calculates live free vs occupied classrooms, computer/AI labs, seminar halls, and quiet study zones from the Faculty-uploaded university timetable CSV (`sample_csvs/university_rooms_timetable_sample.csv`).
- **Verified PYQ, Notes & 5-Min AI Flashcard Hub** (`/student/study-hub`): Share & verify PYQs, unit notes, and lab manuals; launch interactive 5-minute AI flashcards (`+25 Leaderboard XP` on completion).
- **Peer Doubt Board & Faculty Cabin Availability** (`/student/doubts`, `/admin/doubts`): Check live professor cabin status (`Available in Cabin`, `In Lecture`, `Busy`, `Away`) populated via Faculty CSV (`sample_csvs/faculty_cabins_sample.csv`), ask subject doubts, and earn `+15 XP` + **Doubt Solver** badge for helpful answers.
- **Smart Campus Lost & Found (Photo + Auto-Tag)** (`/student/lost-found`): Upload item photos; backend auto-tags item category (`ID Card`, `Earbuds / Audio`, `Notebook`, etc.) and campus block, and logs verified handovers.
- **Student To-Do, Daily Streaks, Badges & Leaderboard** (`/student/todos`): Daily streaks, campus badges (`3-Day Streak`, `7-Day Streak`, `Quiz Master`, `Doubt Solver`, `Top 3 Campus`), XP leaderboard, and Daily Gift Box motivational quotes.
- **Smart Student Movement Pass** (`/student/movement`, `/admin/movements`): Dual-approval class exit pass (requested faculty → current lecturer release), live camera arrival photo verification, and return-to-class confirmation.
- **Profile Picture Persistence & In-App Share App QR** (`/student/profile`, `/admin/profile`): Uploaded profile photos are resized and stored in the database (`avatar_data`) so they persist across Google logins and server restarts, paired with an in-app **Share App QR** card (PWA & APK).
- **PWA-First & Code-Split Performance**: Lazy-loaded React routes (`React.lazy` + Vite `manualChunks`), Service Worker caching (`sw.js`), Lite Performance Mode (`data-perf-tier="lite"`), and a PWA-backed Capacitor Android shell (`server.url`) that auto-updates on deploy.
- **India Time (IST) Digital Watch & Daily Thought**: Live `Asia/Kolkata` clock, time-based greetings, and 382 daily thoughts rotating at 12:00 AM IST on [Landing.tsx](frontend/src/pages/Landing.tsx).

---

## Screenshots

| Desktop Landing (IST Clock & Portals) | Mobile PWA View |
| --- | --- |
| ![Desktop Landing](docs/screenshots/01_landing_desktop.png) | ![Mobile Landing](docs/screenshots/02_landing_mobile.png) |

| Student Glass UI Portal | To-Do, Streaks & Leaderboard |
| --- | --- |
| ![Student Portal](docs/screenshots/03_student_portal.png) | ![To-Do & Streaks](docs/screenshots/04_student_todo_glass_ui.png) |

| Admin Analytics & ML Studio | Movement Pass Verification |
| --- | --- |
| ![Admin Analytics](docs/screenshots/05_admin_analytics_ml.png) | ![Movement Verification](docs/screenshots/06_movement_verification.png) |

---

## Machine Learning Highlights

1. **Automated Category & Department Routing (NLP Multi-Class Classification)** — Benchmarks `LinearSVC (Calibrated)`, `Logistic Regression`, `Complement Naive Bayes`, and `Random Forest` over TF-IDF `(1,2)`-grams across campus categories & departments.
2. **Priority / Urgency Predictor** — `FeatureUnion` combining TF-IDF n-grams with scaled domain urgency & sentiment signals (`UrgencySignalExtractor`).
3. **Resolution Time (SLA) Regression Model** — `ColumnTransformer` (TF-IDF + TruncatedSVD + Urgency Signals + Category/Dept/Priority OneHot) predicting resolution hours and SLA breach risk.
4. **Explainable AI (XAI) & Duplicate Detection** — Local TF-IDF coefficient feature attributions + cosine similarity retrieval for related complaints.
5. **Unsupervised Campus Hotspot Clustering** — `KMeans` clustering surfacing recurring problem themes in `/admin/ml-studio`.

---

## Quick Start (Local Development)

### 1. Backend (Django + DRF)

```bash
cd backend
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py train_ml
python manage.py createsuperuser
python manage.py runserver
```

- API: `http://localhost:8000/api/`
- Health Check: `http://localhost:8000/api/health/`
- Django Admin: `http://localhost:8000/admin/`

### 2. Frontend (React + Vite + Capacitor)

```bash
cd frontend
npm install
npm run dev
```

- App: `http://localhost:5173/`

### 3. Mobile Build & Sync (Android / iOS)

Requires **Node.js >= 22.0.0** for Capacitor 8 CLI:

```bash
cd frontend
npm run build
npx cap sync
```

---

## Verification & Testing

```bash
# Backend checks & unit tests
cd backend
python manage.py check
python manage.py test

# Frontend lint, typecheck, build & Capacitor sync
cd frontend
npm run lint
npm run build
npx cap sync
```

---

## Security & Role-Based Access Control

- **JWT Authentication** with short-lived access tokens (`60m`), rotating refresh tokens (`7d`), and token blacklisting on logout (`POST /api/auth/logout/`).
- **Rate Limiting** via DRF scoped throttles on login, registration, password reset, and ML inference.
- **Strict Authorization**:
  - **Student**: Raise/view own complaints, attach validated files (`.jpg/.png/.webp/.pdf/.txt/.doc/.docx`, max 5MB), receive live notifications, submit feedback.
  - **Department Admin**: View & manage complaints scoped strictly to their assigned department; access ML Studio insights.
  - **Super Admin**: Full system governance (departments, categories, user activation, admin creation, ML model retraining).
- **Email OTP Verification & Optional 2FA**: New email registrations require a 6-digit email OTP verification code before signing in; users can also enable Two-Factor Email OTP (`two_factor_enabled`) from their profile and reset forgotten passwords via 6-digit OTP.
- **Hardened Profile & Password Reset**: Role/department fields cannot be escalated via `/api/auth/me/update/`, and password reset OTPs/links are dispatched via email without leaking tokens in HTTP responses.
- **Google Gmail OAuth2 Sign-In & Student Auto-Sign-Up**: Verifies Google Identity Services tokens cryptographically, auto-provisions new Student accounts on `portal="student"`, enforces pre-approved staff accounts on `portal="admin"`, and requires password verification before linking Google Sign-In to an existing password-protected account.

---

## Free Email OTP Delivery Setup (Render / Production)

Render free web services may restrict outbound SMTP ports (`587`/`465`). CPMS supports free HTTPS email APIs out of the box:

1. **Brevo Free Tier (Recommended — 300 emails/day over HTTPS)**:
   - Create a free account at [Brevo](https://www.brevo.com/) and verify your Gmail sender address under **Senders & Domains**.
   - Create an API key under **SMTP & API -> API Keys**.
   - Add two environment variables in Render:
     - `BREVO_API_KEY=<your-brevo-api-key>`
     - `DEFAULT_FROM_EMAIL=<your-verified-gmail>`
2. **Or Google Apps Script Free Gmail Webhook**:
   - Deploy a Google Apps Script web app bound to your Gmail account (`GmailApp.sendEmail`) and set `GMAIL_WEBHOOK_URL` (and optional `GMAIL_WEBHOOK_SECRET`).
3. **Or Gmail SMTP (Local / Unblocked Hosts)**:
   - Set `EMAIL_HOST_USER=<your-gmail>`, `EMAIL_HOST_PASSWORD=<16-char-app-password>`, and `DEFAULT_FROM_EMAIL=<your-gmail>`.

---

## Google Gmail Login Setup

1. In [Google Cloud Console](https://console.cloud.google.com/), create an **OAuth 2.0 Client ID (Web application)**.
2. Add your Authorized JavaScript origins:
   - Local: `http://localhost:5173`
   - Production: `https://your-app.vercel.app`
3. Set `GOOGLE_CLIENT_ID=<your-client-id>` in `backend/.env` (and Render/Railway environment variables), and optionally `VITE_GOOGLE_CLIENT_ID=<your-client-id>` in Vercel.
