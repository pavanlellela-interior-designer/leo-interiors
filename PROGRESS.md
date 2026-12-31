# Progress

## Completed

- [x] Kept the React/Vite frontend and FastAPI backend in separate `frontend/` and `backend/` folders.
- [x] Rebranded the public site and admin workspace as the personal portfolio of Pavan Lellela under LEO Interior Designer.
- [x] Replaced the public agency/team presentation with one editable owner profile and a portrait placeholder.
- [x] Added persistent owner-profile editing and secure profile-photo upload.
- [x] Added database-backed editable services, initialized only with the nine service names supplied by the owner.
- [x] Added separate public portfolio project CRUD, multi-image upload, draft/published controls, homepage featuring, filtering, details, and owner attribution.
- [x] Applied reusable rounded-corner tokens to portfolio imagery, service and profile images, cards, buttons, forms, and navigation controls.
- [x] Added 15 clearly labeled fictional sample concepts with 29 distinct local project images, including the supplied living-room and bedroom photos.
- [x] Added the supplied ceiling photo as a “Ceiling design” sample with no invented project details.
- [x] Populated the homepage, About preview, and services with local interior imagery while keeping the real profile portrait placeholder separate.
- [x] Added an accessible project-image lightbox with keyboard and previous/next navigation, plus lazy loading and image fallbacks.
- [x] Added an idempotent sample-content seeder and Windows run instructions.
- [x] Preserved the existing enquiry, client-management, operational-project, authentication, and follow-up workflows.
- [x] Added tests for profile updates, service visibility, portfolio image access, publish/draft behavior, form validation, submission results, portfolio filters, estimator behavior, and protected routes.
- [x] Updated Windows setup instructions and admin documentation.

## Verification

- Backend API/workflow tests: 11 passed.
- Frontend tests: 26 passed.
- Production TypeScript/Vite build passed.
- Backend coverage includes owner profile defaults and updates, public service data, protected profile and portfolio management, image uploads, and publication visibility.
- The frontend public pages load profile, services, and portfolio data from the API. Sample entries are fictional, identified as illustrative, and do not claim client commissions or designer attribution.
- Browser smoke checks confirmed the public home, about, services, projects, and contact routes render at 1440px, 768px, and 375px without horizontal overflow. Public API requests succeeded, and `/admin` shows sign-in when logged out.
- Updated static HTML metadata to LEO branding; the homepage title no longer repeats the brand name.
- Frontend tests: 26 passed; production build passed after image and lightbox integration.
- Browser checks at 1440px, 768px, and 375px confirmed rounded project/service/profile image styles, 8px form controls and buttons, 20px form panels, and no horizontal overflow.
- Live API checks confirmed 15 projects, 29 distinct working project-image URLs, and 9 service images. The project detail and lightbox rendered and navigated successfully.
- Diagnosed the reported site-wide 500s: the FastAPI process was stopped, so Vite's `/api` proxy had no upstream. Restarted FastAPI against the existing database; direct and proxied health, profile, services, portfolio, and designer requests return 200.
- Aligned `.env.example` and database documentation with the existing `backend/aangan.db` so copying the example does not silently select a different database. Added a health-check and proxy troubleshooting note.
- Re-ran backend API/workflow tests: 11 passed. Uvicorn startup and access logs showed successful startup and 200 responses; no backend route exception caused the reported 500s.

## Setup notes

- Configure `.env` from `.env.example`, then run FastAPI on port 8000 and Vite on port 5173.
- Create the initial admin with `py -m backend.create_admin`; no credentials are checked into the app.
- Configure SMTP in `.env` to deliver password-reset emails.
- Enable `COOKIE_SECURE=true` and HTTPS in deployment.
- The SQLite database and private uploads are ignored by Git; schedule secure backups using the SQLite backup command.
