# KRMU Smart College Problem Management System (ML-Powered)

**Tagline:** Report. Track. Resolve. Making Campus Life Better.

Full-stack AI/ML-enabled campus grievance management platform built with **Django REST Framework**, **Scikit-Learn**, and **React (Vite + TypeScript + Tailwind CSS)**.

---

## Machine Learning Highlights (ML Capstone Ready)

1. **Automated Category & Department Routing (NLP Multi-Class Classification)** — Benchmarks `LinearSVC (Calibrated)`, `Logistic Regression`, `Complement Naive Bayes`, and `Random Forest` over TF-IDF (1,2)-grams across 24 campus categories & 9 departments.
2. **Priority / Urgency Predictor** — `FeatureUnion` combining TF-IDF n-grams with scaled domain urgency & sentiment signals (`UrgencySignalExtractor`).
3. **Resolution Time (SLA) Regression Model** — `ColumnTransformer` (TF-IDF + TruncatedSVD + Urgency Signals + Category/Dept/Priority OneHot) predicting resolution hours and SLA breach risk.
4. **Explainable AI (XAI) & Duplicate Detection** — Local TF-IDF coefficient feature attributions + cosine similarity retrieval for related complaints.
5. **Unsupervised Campus Hotspot Clustering** — `KMeans` clustering surfacing recurring problem themes in `/admin/ml-studio`.

---

## Quick Start (Local Development)

### 1. Backend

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

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

- App: `http://localhost:5173/`

---

## Security & Role-Based Access Control

- **JWT Authentication** with short-lived access tokens (`60m`), rotating refresh tokens (`7d`), and token blacklisting on logout (`POST /api/auth/logout/`).
- **Rate Limiting** via DRF scoped throttles on login, registration, password reset, and ML inference.
- **Strict Authorization**:
  - **Student**: Raise/view own complaints, attach validated files (`.jpg/.png/.webp/.pdf/.txt/.doc/.docx`, max 5MB), receive notifications, submit feedback.
  - **Department Admin**: View & manage complaints scoped strictly to their assigned department; access ML Studio insights.
  - **Super Admin**: Full system governance (departments, categories, user activation, admin creation, ML model retraining).
- **Hardened Profile & Password Reset**: Role/department fields cannot be escalated via `/api/auth/me/update/`, and password reset links are dispatched via email without leaking tokens in HTTP responses.
- **Google Gmail OAuth2 Sign-In**: Verifies Google Identity Services ID tokens cryptographically, stores `google_id`, `auth_provider`, `avatar_url`, and `is_email_verified` in the database, auto-creates student accounts, and restricts admin Google login strictly to pre-authorized staff accounts.

---

## Google Gmail Login Setup

1. In [Google Cloud Console](https://console.cloud.google.com/), create an **OAuth 2.0 Client ID (Web application)**.
2. Add your Authorized JavaScript origins:
   - Local: `http://localhost:5173`
   - Production: `https://your-app.vercel.app`
3. Set `GOOGLE_CLIENT_ID=<your-client-id>` in `backend/.env` (and Render/Railway environment variables), and optionally `VITE_GOOGLE_CLIENT_ID=<your-client-id>` in Vercel.
