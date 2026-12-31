# LEO Interior Designer

A personal interior-design portfolio for Pavan Lellela, with a private admin dashboard and a FastAPI enquiry-management backend. The public website uses React, TypeScript, Vite, Tailwind CSS, Framer Motion, React Router, and Lucide React. The API uses FastAPI, SQLAlchemy, Pydantic, and SQLite.

The public pages include Home, About Me, Services, Projects, project details, and Contact. Profile information, services, and portfolio projects are managed in the database. The About page keeps a replaceable portrait placeholder until Pavan's real photograph is uploaded.

## Requirements

- Node.js 20.19+ (or 22.12+) and npm
- Python 3.10+ and the Python launcher (`py`)

## Configure and run (Windows PowerShell)

From the project root, copy the example environment file and install backend dependencies:

```powershell
Copy-Item .env.example .env
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

In one PowerShell window, start the API:

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
```

In a second window, start the frontend:

```powershell
Set-Location frontend
npm.cmd install
npm.cmd run dev
```

Open the Vite URL (normally `http://localhost:5173`). Keep the API process running while using the site; Vite proxies `/api` requests to `http://127.0.0.1:8000`. Check API availability with:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/health
```

If API requests show HTTP 500 while this health check cannot connect, restart the API from the project root using the command above. In this case the response comes from Vite's unavailable proxy target, not from a failing FastAPI route.

## Create the first administrator

From the project root, run the bootstrap command and enter the administrator email and a 12+ character password when prompted:

```powershell
.\.venv\Scripts\python.exe -m backend.create_admin
```

Then open `http://localhost:5173/admin`. There is no public registration flow. The bootstrap script refuses to create another first administrator if an admin account already exists.

## Add illustrative sample portfolio content

The repository includes 15 fictional sample concepts and locally stored interior photographs selected from Unsplash and Pexels. They are clearly marked as illustrative samples and are not represented as completed client projects. The sample entries use the supplied living-room and bedroom images for “Courtyard apartment” and “Quiet bedroom”; “Ceiling design” uses the supplied ceiling image and intentionally has no invented project details. Seed them into the configured database and private upload directory from the project root:

```powershell
.\.venv\Scripts\python.exe -m backend.seed_sample_content
```

The seeder is safe to rerun: it adds missing sample records/images and fills only blank service image fields. It does not replace existing portfolio content or customized service images. The homepage/About preview use interior photography, never a stranger's portrait; the About page continues to show the replaceable Pavan portrait placeholder until a real photo is uploaded.

For password recovery, configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, and `SMTP_FROM_EMAIL` in `.env`. Reset requests intentionally return the same response whether or not an account exists. Set `COOKIE_SECURE=true` and use HTTPS outside local development; set `FRONTEND_ORIGINS` to the exact deployed frontend origins.

## Tests and production build

From the project root:

```powershell
.\.venv\Scripts\python.exe -m pytest -q backend\tests
Set-Location frontend
npm.cmd test
npm.cmd run build
```

## Database backups

The SQLite database defaults to `backend\aangan.db`, matching `DATABASE_URL` in `.env.example`. Create a consistent SQLite backup with:

```powershell
.\.venv\Scripts\python.exe -m backend.backup_db
```

Backups are written to `backend\backups\` by default. Keep `.env`, the database, private uploads, and backups out of source control and include them in your secured backup process.

## Admin capabilities

- Argon2id password hashing, expiring HttpOnly SameSite cookies, server-side role/permission checks, logout/revocation, SMTP-backed password reset, and database-backed rate limits.
- Personal owner profile editing, profile-photo upload, biography, experience, skills, philosophy, contact details, and social links.
- Editable services with public visibility controls.
- Portfolio project CRUD, multiple validated image uploads, draft/published state, homepage featuring, project details, and “Designed by Pavan Lellela” attribution for actual portfolio projects. Fictional concepts are visibly labeled and omit that attribution.
- Dashboard stats, recent enquiries/projects, follow-up reminders, and enquiry notifications.
- Client and enquiry search/status filters, client pagination, private notes, status updates, conversion, and formula-safe CSV exports.
- Client-linked project management, progress tracking, secure private image uploads, follow-up management, reports, and audit history export.
- Uploaded client files are limited to JPEG, PNG, WebP, or PDF and 10 MB; portfolio and client-project images are limited to JPEG, PNG, or WebP.
- Portfolio project images open in an accessible image viewer with previous/next controls; fictional sample concepts are labeled and do not claim Pavan as their designer.

## Project layout

- `frontend/src/` — public pages, personal admin workspace, shared UI, and Vitest tests
- `frontend/public/` — public assets and SPA redirects
- `backend/app/` — FastAPI application, SQLAlchemy models, validation, and auth
- `backend/tests/` — API and end-to-end workflow tests
- `backend/create_admin.py` — interactive first-admin bootstrap
- `backend/backup_db.py` — SQLite backup command
- `backend/seed_sample_content.py` — repeatable sample-project and service-image seeder
- `backend/sample_content.py` — editable fictional sample project data
- `frontend/public/images/sample-portfolio/` — locally stored sample interior photography
- `.env.example` — local environment template
- `PROGRESS.md` — implementation status and verification results
