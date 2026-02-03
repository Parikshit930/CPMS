<<<<<<< HEAD
# KRMU Smart College Problem Management System

**Tagline:** Report. Track. Resolve. Making Campus Life Better.

Full-stack localhost application: Django REST backend + React (Vite) frontend.

---

## Quick start

### 1. Backend

```bash
cd backend
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py createsuperuser
python manage.py runserver
```

- API: http://localhost:8000/api/
- Admin: http://localhost:8000/admin/
- Create superuser with **email** as username (e.g. admin@krmu.edu).

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

- App: http://localhost:5173/

### 3. First use

1. Open http://localhost:5173/
2. **Sign up** as student (or create user in Django Admin).
3. **Login** as student → Raise complaint, view My Complaints, give feedback when resolved.
4. **Login** as superuser (same login page) → Admin dashboard, manage complaints, departments, categories, analytics.

---

## Folder structure

```
backend/                 # Django project
  config/               # settings, urls
  users/                # User, Department, auth API
  complaints/            # Category, Complaint, Timeline, Feedback API
  media/                 # Uploaded files (created at runtime)
  db.sqlite3             # SQLite DB (after migrate)

frontend/                # React (Vite + TypeScript)
  src/
    components/          # UI (Button, Card, Toast, Layout)
    contexts/             # AuthContext
    lib/                  # api client, utils
    pages/                # Landing, Auth, Student portal, Admin portal
```

---

## Tech stack

| Layer    | Stack |
|----------|--------|
| Backend  | Django 4.x, Django REST Framework, Simple JWT, SQLite, django-cors-headers, django-filter |
| Frontend | React 18, Vite, TypeScript, Tailwind CSS, Framer Motion, React Hook Form + Zod, Recharts, Lucide React |
| Auth     | JWT (access + refresh), role-based: Student, Dept Admin, Super Admin |

---

## Roles and permissions

- **Student:** Own complaints only; raise complaint, view timeline, submit feedback when resolved.
- **Department Admin:** Complaints of their department; update status, assign department/admin, add timeline.
- **Super Admin:** Full access; departments, categories, users, analytics, reports.

---

## API overview

- `POST /api/auth/login/` — Login (returns access, refresh, user, role).
- `POST /api/auth/register/student/` — Student signup.
- `GET /api/auth/me/`, `PUT /api/auth/me/update/` — Current user.
- `GET/POST /api/auth/departments/` — List/create departments (GET public for signup).
- `GET/POST /api/categories/` — List/create categories.
- `GET /api/complaints/`, `POST /api/complaints/create/` — List/create complaints.
- `GET /api/complaints/<id>/`, `PATCH /api/complaints/<id>/update/` — Detail and update (admin).
- `POST /api/complaints/<id>/timeline/`, `POST /api/complaints/<id>/feedback/` — Timeline note and feedback.
- `GET /api/dashboard/stats/`, `GET /api/analytics/` — Dashboard and analytics (admin).

All authenticated endpoints use header: `Authorization: Bearer <access_token>`.
=======
# Cursor-website
>>>>>>> 5b3d61d7ac3c5266b2e286cbc7cb8c5421fdfd2b
