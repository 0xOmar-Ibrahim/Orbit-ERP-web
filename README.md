# 🪐 Orbit ERP — Web

**An ERP system** — a graduation project with a Django REST API, a React
admin panel, and a Flutter mobile client that shares the same API.

![Django](https://img.shields.io/badge/Django-092E20?logo=django&logoColor=white)
![DRF](https://img.shields.io/badge/Django_REST_Framework-A30000?logo=django&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![JWT](https://img.shields.io/badge/Auth-JWT_%2B_Google_SSO-orange)

## Modules

| Module | Status | What it covers |
|---|---|---|
| **Accounts & Auth** | ✅ | Login by work email, sign-up through admin-approved registration requests, Google SSO (OIDC), JWT sessions |
| **Access control** | ✅ | Role-based permissions: `Role → RolePermission(module, permission)`, namespaced as `module.action` (e.g. `crm.edit_customer`) |
| **Admin control** | ✅ | Admin login, employee management, registration approval |
| **CRM** | ✅ | Lead sources, customers, contacts, opportunities, interactions and customer notes, with pagination |
| **HR** | ✅ | Departments, job positions, work schedules, attendance, contracts, employee documents and history, skills, appraisals, recruitment, payroll |
| **Projects, Accounting, Reporting** | 🚧 | Planned |

## Architecture

```
 React admin panel ──┐
                     ├──► Django REST API ──► PostgreSQL
 Flutter mobile app ─┘     (JWT · RBAC · CORS)
```

### Authentication design

- **Web clients** receive the refresh token in an **httpOnly cookie**, so page scripts cannot read it.
  Mobile clients (`X-Client-Type: Flutter`) receive both tokens in the response body.
- Access tokens last 24 hours, refresh tokens 7 days; **logout blacklists** the refresh token
  (`djangorestframework-simplejwt` token blacklist).
- Request authentication order: cookie JWT → `Authorization` header JWT → session.
  Every endpoint requires authentication by default.
- The user's permission list is embedded in the login payload, so each client shows only the screens that
  user can use. Admin endpoints are restricted to administrators.

## API overview

| Prefix | Area |
|---|---|
| `/api/auth/` | login, signup, logout, me, refresh, SSO (web and mobile) |
| `/api/admin/` | admin login/logout, employees, registration requests |
| `/api/crm/` | customers, contacts, interactions, lead sources, opportunities, notes |
| `/api/hr/` | departments, attendance, contracts, documents, skills, appraisals, payrolls, applicants |

A ready-to-use Postman collection is included: [`Orbit.postman_collection.json`](Orbit.postman_collection.json).

## Tech stack

| Layer | Technologies |
|---|---|
| Backend | Python, Django 6, Django REST Framework, SimpleJWT, Authlib (OIDC), django-cors-headers |
| Database | PostgreSQL (hosted) |
| Frontend | React 19, React Router 7, Create React App |
| Mobile | Flutter (separate client, same API) |

## Running locally

### Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate            # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python manage.py runserver        # http://127.0.0.1:8000
```

The project is configured for the team's hosted PostgreSQL database. To run your own instance, point
`DATABASES` in `backend/backend/settings.py` at your own PostgreSQL server, then run
`python manage.py migrate`. Google SSO reads `SSO_CLIENT_ID`, `SSO_CLIENT_SECRET` and `SSO_ISSUER` from
`backend/.env`.

### Admin panel

```bash
cd Frontend/my_first_app
npm install
npm start                         # http://localhost:3000
```

## Repository layout

```
backend/
├── backend/          Django settings and URL routing
└── apps/
    ├── accounts/     custom Employee user, roles, permissions, branches, auth and SSO
    ├── admin_control/
    ├── crm/
    ├── hr/
    └── helpers.py    shared utilities (JWT payload, permissions, ID codes)
Frontend/my_first_app/   React admin panel (CRM, HR, employees, notifications, tasks, settings)
Orbit.postman_collection.json
```

## Team Members

| Name | Role | GitHub |
|---|---|---|
| Omar Ibrahim | Team Leader · Backend Developer | [@0xOmar-Ibrahim](https://github.com/0xOmar-Ibrahim) |
| Abdelrahman Mostafa Samy | Backend Developer | [@AbdelrahmanMostafaSamy](https://github.com/AbdelrahmanMostafaSamy) |
| Adham Mohamed | Frontend Developer | [@AdhamMoahamed90](https://github.com/AdhamMoahamed90) |
| Esraa Hamed | Frontend Developer | [@esrahamed77](https://github.com/esrahamed77) |
| Ali Saad | Frontend & Database Developer | [@alisaad006](https://github.com/alisaad006) |
| Marwan Gharib | Mobile Developer | [@marwan-gharib](https://github.com/marwan-gharib) |
| Arwa Osama | UI/UX Designer | — |
