# MediSlot — Testing & Verification Report

**Subject:** ITUE301 – Advanced Web Development Frameworks  
**Roll Number:** 24CE093  
**Project:** MediSlot – Clinic Appointment Booking System  

---

## 1. Environment Under Test

- **Frontend:** React 19 + Vite 6 (`http://localhost:5173`)
- **Backend:** Node.js + Express 4 (`http://localhost:5000`)
- **Database:** MongoDB Community Server 8.2 (`127.0.0.1:27017/medislot`)
- **Browser Automation:** Chrome (Headless via Playwright 1.58.0)

---

## 2. Browser End-to-End Test Cases (Playwright + Live Backend & MongoDB)

| # | Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| 1 | Login page & clinic hero image | Split-screen renders and `/assets/clinic-hero.jpg` loads (`naturalWidth > 0`) | `Loaded=True`, 0 page errors | PASS |
| 2 | Password visibility toggle | Eye button switches password field between `password` and `text` | `ToggledType=text` | PASS |
| 3 | Patient login & redirect | `patient@medislot.com` redirects to `/my-appointments` and loads appointments | `URL=http://localhost:5173/my-appointments` | PASS |
| 4 | Non-doctor restriction on `/doctor` | Patient navigating to `/doctor` redirects to `/my-appointments` | `URL=http://localhost:5173/my-appointments` | PASS |
| 5 | Doctor listing on `/book` | Fetches live doctors from `GET /api/v1/doctors` | `DoctorCount=4` (3 Available, 1 Unavailable) | PASS |
| 6 | Live video fee calculation | Selecting Dr. Rohan Mehta (`₹500`) + `video` displays `Payable fee: ₹400` | `Payable fee: ₹400` rendered live | PASS |
| 7 | Appointment booking submission | `POST /api/v1/appointments` returns `201` with server `appointmentNo` | `MS-20261222-4D94`, `Server Fee: ₹400` | PASS |
| 8 | Patient cancel appointment | Clicking `Cancel` calls `PATCH .../cancel` and updates card to `cancelled` | Status updated in-place to `cancelled` | PASS |
| 9 | Logout clears session | Clicking `Logout` clears `localStorage` and redirects to `/` | `URL=http://localhost:5173/` | PASS |
| 10 | Admin My Appointments loading | `admin@medislot.com` loads all real clinic appointments without error or Cancel buttons | `Cards=6, CancelBtns=0, Errors=0` | PASS |
| 11 | Admin combined filters | Setting Status=`cancelled` and Visit Type=`video` filters cards client-side | `FilteredCards=3` (`Showing 3 of 6`) | PASS |
| 12 | Admin Refresh button | Clicking `Refresh` re-fetches appointments from backend | `CardsAfterRefresh=6` | PASS |
| 13 | Doctor login & lazy `DoctorPanel` | `doctor@medislot.com` redirects to `/doctor` and loads `DoctorPanel` on demand | `DoctorPanelRequests=1` (`0` on patient routes) | PASS |
| 14 | Mobile responsive layout (`390x844`) | Horizontal overflow is false; mobile dropdown opens below navbar | `HorizontalOverflow=False` | PASS |

**Browser Console Note:** `pageErrors: []` (0 JS runtime errors). Two `404 (Not Found)` console logs were recorded for `/favicon.ico` (no custom favicon file configured).

---

## 3. Backend REST API Test Results (20 Assertions)

| Endpoint / Check | Expected HTTP / Behavior | Observed Result | Status |
|---|---|---|---|
| `POST /api/v1/auth/register` | `201`, password hashed, `role: "patient"` enforced | `201`, ignored client `role: "doctor"` | PASS |
| Duplicate registration | `409 Conflict` | `409` | PASS |
| `POST /api/v1/auth/login` (valid / invalid) | `200` + 1h JWT / `401` | `200` / `401` | PASS |
| `GET /api/v1/doctors` (`node-cache`) | 1st `X-Cache: MISS`, 2nd `X-Cache: HIT` | Avg `4.75 ms` (MISS) vs `0.96 ms` (HIT) | PASS |
| `PATCH /api/v1/doctors/:id` | Doctor toggles `isAvailable`, invalidates `doctors:all` | `200`, next GET returned `MISS` | PASS |
| `POST /api/v1/appointments` (available / clash / unavailable) | `201` / `409` / `400` | `201` / `409` / `400` | PASS |
| `GET /api/v1/appointments/my` | `200` (patient own, admin all), `403` (doctor), `401` (no/bad JWT) | `200` / `403` / `401` | PASS |
| `PATCH /api/v1/appointments/:id/cancel` | `200` (owner booked), `403` (other user), `400` (completed) | `200` / `403` / `400` | PASS |
| `PATCH /api/v1/appointments/:id/status` | `200` step-by-step, `400` skipped/backward, `403` non-doctor | `200` / `400` / `403` | PASS |
| Unknown route | `404` structured JSON | `404 { success: false, message }` | PASS |
| `EventEmitter` async reminder | `POST 201` logged before `[REMINDER] done` (2s delay) | `POST 201` at `13.12 ms`, `[REMINDER] done` 2s later | PASS |

---

## 4. Production Build & Code-Splitting Measurements

| Build Mode | Main JS Bundle (`index-*.js`) | Separate `DoctorPanel` Chunk |
|---|---|---|
| Before `React.lazy` (static import) | `315.80 kB` (`gzip: 95.83 kB`) | None |
| After `React.lazy` (dynamic import) | `310.62 kB` (`gzip: 95.17 kB`) | `DoctorPanel-Bi-w1QQ2.js` (`6.55 kB`, `gzip: 2.25 kB`) |
