# KRMU Smart College Problem Management System - Backend

## Setup

```bash
cd backend
pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser   # Create admin user (use email as username)
python manage.py runserver
```

API base: `http://localhost:8000/api/`
Admin: `http://localhost:8000/admin/`

## API Endpoints

- **Auth**: `POST /api/auth/login/`, `POST /api/auth/register/student/`, `GET /api/auth/me/`, `POST /api/auth/forgot-password/`, `POST /api/auth/reset-password/`
- **Departments**: `GET|POST /api/auth/departments/`, `GET|PUT|DELETE /api/auth/departments/<id>/`
- **Categories**: `GET|POST /api/categories/`, `GET|PUT|DELETE /api/categories/<id>/`
- **Complaints**: `GET /api/complaints/`, `POST /api/complaints/create/`, `GET /api/complaints/<id>/`, `PATCH /api/complaints/<id>/update/`, `POST /api/complaints/<id>/timeline/`, `POST /api/complaints/<id>/feedback/`
- **Dashboard**: `GET /api/dashboard/stats/`, `GET /api/analytics/` (admin)
