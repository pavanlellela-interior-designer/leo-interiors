# LEO Interior Designer

A personal interior-design portfolio for Pavan Lellela, with a private admin dashboard and a FastAPI enquiry-management backend. The public website uses React, TypeScript, Vite, Tailwind CSS, Framer Motion, React Router, and Lucide React. The API uses FastAPI, SQLAlchemy, Pydantic, and supports SQLite for local development and PostgreSQL for production.

The public pages include Home, About Me, Services, Projects, project details, and Contact. Profile information, services, and portfolio projects are managed in the database. The About page keeps a replaceable portrait placeholder until Pavan's real photograph is uploaded.

## Requirements

- Node.js 22.12+ and npm
- Python 3.10+ and the Python launcher (`py`)

## Configure and run (Windows PowerShell)

From the project root, copy the example environment file and install backend dependencies:

```powershell
Copy-Item .env.example .env
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt
Copy-Item frontend\.env.development.example frontend\.env.development
```

In one PowerShell window, start the API:

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
```

In a second window, start the frontend:

```powershell
Set-Location frontend
npm.cmd ci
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

## Database migrations and backups

The first Alembic revision, `fe9e92e04d66`, defines the current schema. A new empty production database is initialized by:

```powershell
.\.venv\Scripts\python.exe -m alembic upgrade head
```

For future schema changes, generate and review a revision, back up the database, and then apply `alembic upgrade head` as a pre-deploy step. Do not use `create_all`, reset commands, or a downgrade to reconcile a production schema. The initial migration intentionally refuses to downgrade because doing so would delete data.

If you are connecting an already-populated database created by the previous `create_all` startup behavior, do not run the initial migration directly. Take and verify a backup, compare every table/index against the baseline, and only then stamp revision `fe9e92e04d66`; otherwise migrate the schema deliberately. Never stamp an unverified database.

`backend\backup_db.py` backs up SQLite only. For PostgreSQL, enable and monitor managed-provider backups and periodically verify a restore to a separate database. Back up uploaded files separately from the database; the database stores metadata, not the file contents.

## Render deployment

`render.yaml` defines a FastAPI web service, static frontend, PostgreSQL database, and persistent upload disk. It sets `autoDeployTrigger: off`, so connecting the Blueprint does not enable automatic deployments. Creating resources may incur hosting and database charges; review Render's current pricing before creating them.

1. Push this repository to GitHub and create a Render Blueprint from the repository. No service is created by local development or by this README.
2. Provide the Blueprint's `sync: false` values:
   - `FRONTEND_ORIGINS`: the exact frontend origin, without a trailing slash.
   - `PUBLIC_SITE_URL`: the public frontend URL.
   - `VITE_API_BASE_URL`: the backend origin, without `/api` or a trailing slash.
   - `VITE_PUBLIC_SITE_URL`: the public frontend URL; this is used to generate `robots.txt` and `sitemap.xml` at build time.
3. Deploy the backend and frontend manually from Render after reviewing the environment values. The backend runs Alembic before starting and reports database readiness at `/api/health`.
4. On the backend service, open a Shell and run `python -m backend.create_admin` to create the first administrator. Do not place the password in a command, source file, or Git.
5. If you want the clearly labeled fictional portfolio examples, run `python -m backend.seed_sample_content` from the backend service Shell. Otherwise add/import real portfolio projects through the admin. The ignored local SQLite database is not copied into the managed production database.
6. Configure SMTP credentials in the backend service to enable password reset and invitations. Without SMTP, those emails cannot be delivered.
7. Confirm the frontend URL is in `FRONTEND_ORIGINS`, confirm `COOKIE_SECURE=true`, and test login, password reset, contact enquiries, admin file access, and uploads before announcing the site.

The Blueprint uses separate frontend/API hostnames, secure cookies, a PostgreSQL database, a non-public upload directory, and a persistent Render disk. Its `SameSite=None` cookie setting is needed when those hostnames are cross-site; some browsers block third-party cookies regardless. For reliable admin sessions, configure frontend and API custom domains under the same registrable domain (for example `www.example.com` and `api.example.com`), set the corresponding exact origin values, and use `COOKIE_SAMESITE=lax`.

Alternatively, deploy `frontend/` as a Vercel static site and the API as a Render web service. In Vercel Project Settings, set `VITE_API_BASE_URL` to the actual HTTPS API origin (not `/api` and no trailing slash) and `VITE_PUBLIC_SITE_URL` to the public frontend URL. These Vite values are embedded at build time, so redeploy after changing them. Set `FRONTEND_ORIGINS` and `PUBLIC_SITE_URL` in the API environment. Verify `https://<api-origin>/api/health` and `https://<api-origin>/api/public/profile` return JSON before testing the site. Vercel's SPA fallback is for frontend routes only; API calls must use the backend origin. Use the same-site custom-domain guidance above for admin cookie sessions.

## Production environment variables

The root `.env.example` is for local development. `.env.production.example` documents backend production values; it contains placeholders, not credentials. The frontend examples in `frontend/` contain only public Vite settings. Configure real secrets in the hosting provider's secret environment settings, never in `VITE_*` variables or committed files.

Production requires `APP_ENV=production`, `AUTO_CREATE_SCHEMA=false`, `DATABASE_URL`, `COOKIE_SECURE=true`, exact `FRONTEND_ORIGINS`, `PUBLIC_SITE_URL`, and a durable `UPLOAD_DIRECTORY`. Add SMTP settings to enable email. `COOKIE_SAMESITE` is `none` in the cross-site Render Blueprint; use `lax` when frontend and API are on same-site custom domains.

## Monitoring and reliability

Use `/api/health` as the uptime and Render health-check URL; it returns a generic `503` if the database probe fails and does not include connection details. Review backend logs for request status/duration and unhandled errors, configure provider alerts for repeated 5xx responses and database capacity, and periodically test database and upload backups by restoring to a separate non-production environment. Do not include request bodies, passwords, reset tokens, or client details in external monitoring logs.

## Production readiness checklist

- [x] PostgreSQL driver, explicit Alembic migration workflow, and fail-closed production schema setup.
- [x] Configurable frontend-to-API URLs; local Vite proxy remains the development default.
- [x] Exact-origin validation, secure cookie options, cookie-mutation origin checks, security headers, and database-aware health check.
- [x] Render Blueprint for PostgreSQL, persistent uploads, explicit migration, manual deploys, and SPA routing.
- [x] Dynamic canonical/Open Graph URLs and build-time robots/sitemap generation for the static public routes.
- [ ] Configure and verify real production domains, SMTP credentials, database/data import, object-storage or disk retention, and provider backups.
- [ ] Run deployed browser end-to-end checks for cookie behavior, admin workflows, contact submission, and file uploads. No live service was deployed for this preparation.
- [ ] Configure uptime/database alert destinations and verify a restore from backups.
- [ ] Optimize/convert the complete source image library and run real-device Core Web Vitals measurements.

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
- `frontend/public/` — public images and static assets
- `backend/app/` — FastAPI application, SQLAlchemy models, validation, and auth
- `backend/tests/` — API and end-to-end workflow tests
- `backend/create_admin.py` — interactive first-admin bootstrap
- `backend/backup_db.py` — SQLite backup command
- `backend/migrations/` — versioned database schema migrations
- `render.yaml` — manual-deploy Render Blueprint
- `backend/seed_sample_content.py` — repeatable sample-project and service-image seeder
- `backend/sample_content.py` — editable fictional sample project data
- `frontend/public/images/sample-portfolio/` — locally stored sample interior photography
- `.env.example` — local environment template
- `PROGRESS.md` — implementation status and verification results
