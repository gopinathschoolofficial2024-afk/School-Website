# Gopinath Bordoloi Senior Secondary School, Paglahat

Public institutional website, bilingual English / অসমীয়া interface, Student & Guardian Portal, and Role-Based Staff Website CMS for **Gopinath Bordoloi Senior Secondary School, Paglahat** (`Bahakati, Dhubri, Assam`, Session `2026-27`).

## Architecture Overview

### Frontend (`src/`)
- **Design System**: Deep Navy (`#0B1F4A`), Heritage Gold (`#C9A227`), Off-White Canvas (`#F4F7FB`), Playfair Display + Plus Jakarta Sans + Noto Sans Assamese + JetBrains Mono.
- **Public Website**: Institutional header with diamond crest logo (`/public/logo.png`), centered sticky navy navigation bar, 3-column Hero Slider + Quick Links Left & Right cards, Latest Updates Ticker, Glimpses, ERP-sourced Achievements, Notifications, Principal's Desk + News & Events, Video Gallery, Important Links, Custom CMS Pages (`/page/:slug`), About Us, Administration, Academics, Admissions, Notices, Gallery, Faculty, Contact, Privacy Statement, Terms of Service, and Refund Policy.
- **Student & Guardian Portal (`/portal`, `/portal/register`)**:
  - 4-step verified registration flow (Role → ERP Verification → Mobile OTP → Portal ID & Password Strength Meter).
  - Student/Guardian dashboard with Attendance Heatmap + Ring, Exam Marks Sheet + Print/PDF Report Card, Fee Ledger + Gateway Hook, Timetable, Homework/Circulars, TC/Bonafide Certificate Tracker, Guardian Multi-Child Switcher, and 15-minute Inactivity Auto-Logout.
- **Staff Portal & Website CMS (`/staff-login`, `/staff-portal`, `/admin-lite`)**:
  - Separate authentication system for school staff (`Super Admin`, `Content Editor`, `Notice Writer`) with strict server-side RBAC, `HttpOnly; Secure; SameSite=None; Partitioned` session cookies, CSRF origin/token checks, account lockouts after 5 failed attempts, optional 2FA OTP, 15-minute inactivity auto-logout, 30-day Trash restore, immutable Activity Log, and full CMS managers (Notices, Ticker, Quick Links, Hero Slider, News & Events, Gallery/Videos, ERP Achievements curation, Downloads PDFs, Important Links, Principal/About/Affiliation, Contact/Map, Rich-Text Custom Pages, Admission Enquiries Inbox, and Staff Users).

### Backend (`server.ts` & `server/`) — Production Deployment Requirements

| Backend Piece | Included in Development Server | External Integration / Setup Needed for Production |
| :--- | :--- | :--- |
| **Database Persistence** | File-backed JSON stores (`/data/siteContent.json`, `/data/staffStore.json`, `/data/portalStore.json`) | Replace JSON file persistence with **PostgreSQL (Cloud SQL)** or **Cloud Firestore** when scaling across multiple server instances or stateless containers. |
| **File & Media Storage** | Local `/data/uploads/` with magic-byte (`JPG/PNG/WebP/PDF`) & 5 MB validation, served at `/api/uploads/*` | Connect **AWS S3**, **Google Cloud Storage**, or **Cloudflare R2** so uploaded PDFs and compressed WebP photos persist across container restarts. |
| **Authentication & Secrets** | `scrypt` password hashing, HMAC-signed cookies/tokens, CSRF double-submit + `Origin` verification, IP/account lockouts | Set a strong random `SESSION_SECRET` (or `PORTAL_SIGNING_SECRET`) in production environment variables (never rely on runtime fallback secrets). |
| **Email & SMS OTP Gateways** | Cryptographic 6-digit OTP hashing, 5-min expiry, 3-attempt limit | Configure `EMAIL_OTP_GATEWAY_URL` + `EMAIL_OTP_GATEWAY_KEY` (for Staff 2FA / Forgot Password email OTP) and `SMS_GATEWAY_URL` + `SMS_GATEWAY_KEY` (DLT-approved Indian SMS gateway for Student/Guardian/Staff SMS OTP). |
| **School ERP Integration** | Typed server-side proxy (`/api/erp/*`) and CMS sync (`/api/cms/achievements`, `/api/cms/erp/publish-notice`) returning honest `"Not connected"` states when unconfigured | Configure `ERP_API_BASE_URL` and `ERP_API_KEY` in server environment variables implementing `/students/verify`, `/students/:admissionNo/{profile,attendance,results,fees,timetable,certificates}`, `/achievements`, `/notices`, and `/front-office/enquiries`. |
| **Online Fee Payment** | UI hook (`Pay Online`) inside the Student/Guardian portal | Connect Razorpay / BillDesk / SBI Collect order creation & server-side webhook verification. |

## Environment Variables

Configure these keys in `.env` (see `.env.example` for full list; leave blank when not yet connected):

| Variable | Scope | Description |
| :--- | :--- | :--- |
| `VITE_API_MODE` | Client | Frontend API adapter mode: `mock` (default, `localStorage`) or `rest` (future PHP API). |
| `VITE_API_BASE_URL` | Client | Base URL for the REST API when `VITE_API_MODE=rest`. |
| `VITE_ERP_LOGIN_URL` | Client | ERP login URL opened in the same tab (`rel="noopener"`) by **Teacher Login** and **Staff Login** buttons/links. Defaults to `#` and shows a `"Login URL not configured"` toast when unset. |
| `ERP_API_BASE_URL` / `ERP_API_KEY` | Server | Optional server-side ERP proxy credentials. |
| `SMS_GATEWAY_URL` / `SMS_GATEWAY_KEY` | Server | Optional SMS OTP gateway credentials. |
| `EMAIL_OTP_GATEWAY_URL` / `EMAIL_OTP_GATEWAY_KEY` | Server | Optional Email OTP gateway credentials. |

## Running Locally
1. Copy `.env.example` values into your environment secrets as available.
2. Run `npm run dev` (starts Express + Vite on port `3000`).
3. Build for production with `npm run build` and start with `npm start`.
