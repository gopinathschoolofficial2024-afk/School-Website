# Phase 2 Frontend API Contract (`src/services/api/`)

This document specifies every function exposed by `src/services/api/` as the contract for the future REST backend (e.g., PHP API hosted on Hostinger).

## Environment Configuration

| Variable | Values | Default | Description |
| --- | --- | --- | --- |
| `VITE_API_MODE` | `mock` \| `rest` | `mock` | Controls whether `src/services/api` uses the client-side `MockAdapter` (memory + `localStorage`/`sessionStorage`) or throws `ApiNotConnectedError` until the REST adapter is wired. |
| `VITE_API_BASE_URL` | URL string | `""` | Base URL for the future Hostinger PHP API (e.g. `https://api.example.org/v1`). |

## Standard Error Classes (`src/services/api/client.ts`)

| Class | `code` | Typical HTTP Status | Meaning |
| --- | --- | --- | --- |
| `ApiNotConnectedError` | `API_NOT_CONNECTED` | `501` | Thrown when `VITE_API_MODE=rest` is enabled before the PHP backend adapter is implemented. |
| `ApiValidationError` | `VALIDATION_ERROR` | `400` / `422` | Invalid or missing form input. |
| `ApiAuthError` | `UNAUTHORIZED` | `401` | Invalid login credentials or expired/missing student session. |
| `ApiRateLimitError` | `RATE_LIMITED` | `429` | Too many lookup/login attempts within the rate-limit window. |

---

## 1. Admission API (`src/services/api/admissionApi.ts`)

| Function | Auth | Suggested REST Endpoint | Params | Return Type (`Promise<...>`) | Notes |
| --- | --- | --- | --- | --- | --- |
| `getAdmissionConfig()` | Public | `GET /api/admission/config` | None | `AdmissionConfig` | Returns school metadata, active session, admission status (`Open` \| `Closed`), closed messages, last date, instructions, required documents list, `districtSuggestions[]` (editable in staff settings), helpline, file size limits (`photoMaxBytes: 102400`, `imageMaxBytes: 307200`, `pdfMaxBytes: 512000`), and `classes[]` containing `{ id, name, nameEn, nameAs, stageEn, stageAs, open, seatsFull, status, requiresStream, streams?, minAgeYears?, maxAgeYears? }`. **In `rest` mode, the class list, exact class display names (`name`/`nameEn`), order, and class availability (`open`, `seatsFull`, `requiresStream`, `streams`) come directly from ERP Online Admission Settings (never hardcoded in UI).** Public pages never display seat counts. |
| `getAdmissionClassFee(classId)` | Public | `GET /api/public/admission/fee?classId={classId}` | `classId: string` | `AdmissionYearlyFeeResponse` (`{ feeSet, session, classId, className?, heads: [{ name, amount }], totalYearlyFee, payableAtAdmission, updatedAt }`) | Always queries the ERP endpoint using `VITE_API_BASE_URL` (no fallback/sample amounts). When `feeSet` is `false`, returns `{ feeSet: false, ... }` and the form allows continuing without payment. Final amounts are re-verified on the server at submit/payment time. |
| `checkDuplicate(input)` | Public (rate-limited: 10/hr) | `POST /api/admission/check-duplicate` | `DuplicateCheckInput` (`{ studentName, dob, fatherMobile, session?, source?, captchaToken? }`) | `DuplicateCheckResult` (`{ duplicate: boolean; match?: { applicationNo, studentName, className, session, submittedAt }; requiresCaptcha?: boolean }`) | Authoritative blocking check run on Step 3 (Parents Next) and Step 6 (Review). Matches only when normalized `studentName`, `dob`, `fatherMobile`, and `session` all match. Returns **only** `applicationNo`, `studentName`, `className`, `session`, and `submittedAt` (zero photo, address, documents, fee, or status). Requires CAPTCHA after 3 checks and logs duplicate attempts for staff review. |
| `submitApplication(input)` | Public | `POST /api/admission/applications` | `input: SubmitApplicationInput` (structured `current_address` & `permanent_address` `{ village, post_office, police_station, district, state, pin_code: string \| null }` + formatted address strings + `captchaToken`) | `SubmitApplicationResult` (`{ applicationNo, submittedAt, status, duplicateWarning, acknowledgement }`) | Validates open status, enforces structured address rules (optional 6-digit `pin_code`), **blocks duplicate applications (`409 Conflict`)** unless an unused staff-authorized twin exception exists, sanitizes all plain text, generates sequential application numbers, stores documents privately, and returns the acknowledgement payload. |
| `getSubmittedAcknowledgement(applicationNo)` | Public (scoped/signed token recommended in REST) | `GET /api/admission/applications/{applicationNo}/acknowledgement` | `applicationNo: string` | `SubmittedApplication \| null` | Loads acknowledgement for `/admission/success` A4 print view. In production REST mode, require a short-lived signed receipt token returned by `submitApplication`. |
| `trackApplication(input)` | Public (rate-limited) | `POST /api/admission/track` | `input: TrackApplicationInput` (`{ applicationNo: string; mobile: string }`) | `TrackApplicationResult` | **Privacy rule:** returns ONLY `studentName`, `appliedClass`, `stream`, `session`, `status`, `timeline`, and decision fields (`rejectReason`, `holdNote`, `approvedClass`, `approvedSection`, `approvedAdmissionNo`). Never exposes address, phone, DOB, parents, or documents. Wrong combination returns `{ found: false, message: "No application found" }`. |
| `getApplicationForPrint(input)` | Public (rate-limited; mobile-verified) | `POST /api/admission/applications/print` | `input: TrackApplicationInput` (`{ applicationNo: string; mobile: string }`) | `PrintApplicationResult` (`{ found: boolean; application?: SubmittedApplication; message?: string }`) | Returns full `SubmittedApplication` payload for printing the A4 Admission Application Form **only** when `applicationNo` and registered `mobile` match; otherwise returns `{ found: false, message: "No application found" }` with zero data leakage. |

---

## 2. Student Portal API (`src/services/api/studentApi.ts`)

All authenticated student endpoints require a valid session cookie (recommended `HttpOnly; Secure; SameSite=Lax`) or Bearer token, plus server-side idle timeout enforcement matching the client's 30-minute limit (`STUDENT_IDLE_TIMEOUT_MS = 1800000`).

| Function | Auth | Suggested REST Endpoint | Params | Return Type (`Promise<...>`) | Notes |
| --- | --- | --- | --- | --- | --- |
| `studentLogin(input)` | Public (rate-limited) | `POST /api/student/login` | `input: StudentLoginInput` (`{ admissionNo: string; password: string }`) | `StudentLoginResult` (`{ success: true; session: StudentSession }`) | Verifies credentials (hash via `password_verify()` in PHP). Mock mode accepts only the sample student in `mockConfig.ts`. |
| `studentLogout()` | Authenticated | `POST /api/student/logout` | None | `{ success: boolean }` | Invalidates server session/token and clears client memory/`sessionStorage`. |
| `getStudentProfile()` | Authenticated | `GET /api/student/profile` | None | `StudentProfileData` | Returns student particulars, class, section, roll, guardian contact, address, and photo URL. |
| `getStudentFees()` | Authenticated | `GET /api/student/fees` | None | `StudentFeesData` | Returns `published` flag, currency, totals, payment note, and `items: StudentFeeDueItem[]`. |
| `submitFeePaymentReference(input)` | Authenticated | `POST /api/student/fees/reference` | `input: SubmitFeeRefInput` (`{ feeItemId, mode, referenceNo, remarks? }`) | `StudentFeesData` | Records a UPI UTR or school-office payment reference as `Verification Pending` and returns refreshed fees data. |
| `getAdmitCard()` | Authenticated | `GET /api/student/admit-card` | None | `AdmitCardData` | Dashboard hides the Admit Card tile unless `published === true`. |
| `getResult()` | Authenticated | `GET /api/student/result` | None | `StudentResultData` | Dashboard hides the Result tile unless `published === true`. |
| `getMarksheet()` | Authenticated | `GET /api/student/marksheet` | None | `MarksheetData` | Dashboard hides the Marksheet tile unless `published === true`. Supports A4 portrait print view. |
| `getStudentNotices()` | Authenticated | `GET /api/student/notices` | None | `StudentNoticeItem[]` | Returns student-visible bilingual school notices. |
| `changePassword(input)` | Authenticated | `POST /api/student/change-password` | `input: ChangePasswordInput` (`{ currentPassword: string; newPassword: string }`) | `ChangePasswordResult` (`{ success: boolean; message: string }`) | Enforces minimum 8-character password and verifies `currentPassword`. |

### 2.1 Student Certificates API (`src/services/api/certificateApi.ts`)

Sample pre-seeded requests live in `src/services/api/mockConfig.ts` (`SAMPLE_CERTIFICATE_REQUESTS`, `VITE_API_MODE=mock`). When `VITE_API_MODE=rest`, all functions throw `ApiNotConnectedError`.

| Function | Auth | Suggested REST Endpoint | Params | Return Type (`Promise<...>`) | Notes |
| --- | --- | --- | --- | --- | --- |
| `requestCertificate(payload)` | Authenticated | `POST /api/student/certificates/requests` | `RequestCertificatePayload` (`{ type, purpose, copies, confirmed }`) | `CertificateRequestRecord` | Allowed types: `'Transfer Certificate'`, `'Bonafide'`, `'Character'`, `'ID Card duplicate'`. Sanitizes `purpose` (3–300 chars), validates `copies` (1–5) & `confirmed === true`. **Blocks duplicate `Pending` requests of the same type** for the logged-in student (`400`/`409`). Creates request with `status: 'Pending'`, `downloadAllowed: false`. |
| `listMyCertificateRequests()` | Authenticated | `GET /api/student/certificates/requests` | None | `CertificateRequestRecord[]` | Lists the authenticated student's certificate requests sorted newest first, including `status` (`Pending` \| `Approved` \| `Rejected` \| `Issued`), `rejectReason`, `certificateNo`, `officeMessage`, and `downloadAllowed` (forced `false` for TC & ID Card duplicate or non-Issued requests). |
| `getCertificateDownload(requestId)` | Authenticated | `GET /api/student/certificates/requests/{requestId}/download` | `requestId: string` | `CertificateDownloadResult` (`{ requestId, requestNo, certificateNo, type, fileName, mimeType, dataUrl }`) | Allowed **ONLY** when `downloadAllowed === true`, `status === 'Issued'`, and `type` is `'Bonafide'` or `'Character'`. Rejects TC and ID Card duplicate (must be collected at school office). |

---

## 3. Public Content API (`src/services/api/contentApi.ts`)

All mock sample records for these endpoints live in one clearly marked file: `src/services/api/mockContentSample.ts` (seeded into `localStorage` under `VITE_API_MODE=mock`). When `VITE_API_MODE=rest`, each function throws `ApiNotConnectedError` until the PHP REST adapter is connected.

| Function | Auth | Suggested REST Endpoint | Params | Return Type (`Promise<...>`) | Notes |
| --- | --- | --- | --- | --- | --- |
| `getSliderImages()` | Public | `GET /api/public/slider` | None | `SliderImageRecord[]` | Ordered hero slider banners (`id`, `imageUrl`, `title`, `caption`, `alt`, `order`). |
| `getNotices(params?)` | Public | `GET /api/public/notices?type=&q=&page=&pageSize=` | `{ type?: PublicNoticeType \| 'All'; q?: string; page?: number; pageSize?: number }` | `GetNoticesResult` (`{ items, total, page, pageSize, totalPages }`) | Filters by type (`Notice`, `Update`, `Event`, `Result`, `Admission`, `Holiday`) and plain-text search `q`; sorts **pinned first**, then newest `date`; defaults to `pageSize = 10`. |
| `getNotice(id)` | Public | `GET /api/public/notices/{id}` | `id: string` | `PublicNoticeRecord \| null` | Full notice detail including sanitized plain-text `body`, optional `attachmentLabel`/`attachmentUrl`, and optional `imageUrl`. |
| `getAlbums()` | Public | `GET /api/public/gallery/albums` | None | `GalleryAlbumSummary[]` | Photo gallery album summaries sorted newest first (`id`, `title`, `date`, `description`, `coverUrl`, `photoCount`). |
| `getAlbum(id)` | Public | `GET /api/public/gallery/albums/{id}` | `id: string` | `GalleryAlbumDetail \| null` | Album detail with `photos: GalleryPhotoRecord[]` (`id`, `url`, `caption`) for lightbox viewing. |
| `getFacultyList()` | Public | `GET /api/public/faculty` | None | `FacultyCardRecord[]` | **Strict privacy rule:** returns ONLY `id`, `photoUrl`, `name`, `designation`, and `qualification`. Strips phone, email, address, and any personal data. |
| `getDownloads()` | Public | `GET /api/public/downloads` | None | `DownloadFileRecord[]` | Prospectus, Syllabus, and Forms (`id`, `title`, `category`, `sizeLabel`, `updatedAt`, `downloadUrl`, `description?`). |
| `getCalendarEvents(session?)` | Public | `GET /api/public/academic-calendar?session={session}` | `session?: string` (e.g. `'2026-27'`) | `CalendarEventRecord[]` | Chronological academic calendar events (`id`, `session`, `date`, `endDate?`, `daysCount`, `title`, `type`: `'Holiday' \| 'Vacation' \| 'Exam' \| 'Event' \| 'PTM' \| 'Special Working Day'`, `description?`, `showOnWebsite`). Website displays ONLY items where `showOnWebsite === true`. |
| `getWeeklyOffSettings()` | Public | `GET /api/public/calendar/weekly-off` | None | `WeeklyOffSettings` | Returns `weeklyOffDays: number[]` (`0` = Sun .. `6` = Sat), optional `offSaturdays?: number[]` (e.g. `[2, 4]`), and bilingual notes (`noteEn`, `noteAs`). |
| `getHolidays()` | Public | `GET /api/public/holidays` | None | `HolidayRecord[]` | Chronological legacy holiday list (`id`, `date`, `day`, `occasion`, `type`). |
| `getPublishedExamRoutine(className)` | Public | `GET /api/public/exam-routine?class={className}` | `className: string` | `ExamRoutineRecord \| null` | Returns published class-wise exam routine (`{ className, examTitle, published, rows }`), or `null` if unpublished/not found. |
| `getSchoolInfo()` | Public | `GET /api/public/school-info` | None | `SchoolInfoRecord` | Single source of truth for school identity, About page, header, footer, and admission metadata. **In `rest` mode:** identity fields (`schoolNameEn`, `schoolNameAs`, `udiseCode`, `boardAffiliation`, `board`, `addressEn`, `addressAs`, `session`, `establishedYear`, `studentCount`, `teacherCount`, `classRange`, `classRangeAs`, `streams`, `streamsAs`, `recognition`, `recognitionAs`, `admissionsOpen`, `phones`, `email`, `officeHoursEn`, `officeHoursAs`) come from **ERP School Settings**; institutional profile fields (`overview`, `overviewAs`, `overviewPhotoUrl`, `vision`, `visionAs`, `mission`, `missionAs`, `history[]`: `{ year, title, titleAs?, text, textAs? }`, `facilities[]`: `{ icon, title, titleAs?, text, textAs? }`, `principal`: `{ name, designation, designationAs?, qualification, message, messageAs?, photo, photoUrl }`, `committee[]`: `{ id, role: { en, as }, title, name, photo }`, `managingCommittee[]`, `rules[]`, `transport`, `activities[]`, `importantLinks[]`) come from **ERP Website Settings / CMS** (never hardcoded in UI — in `rest` mode the Principal's and Managing Committee photos, names, roles, and titles come directly from ERP Website Settings; empty messages hide placeholder text). Empty/missing fields cause corresponding About cards or sections to hide cleanly. Legacy `about` aliases (`about.overview`, `about.vision`, `about.mission`, `about.history`) remain populated for backward compatibility. |
| `getCommitteeMembers()` | Public | `GET /api/public/committee` | None | `CommitteeMemberRecord[]` | Returns ordered Managing Committee members (`{ id, role: { en, as }, title, name, photo }`, with President first) synchronized with `getSchoolInfo().committee`. **In `rest` mode, committee members and portrait photo URLs come from ERP Website Settings.** |
| `getAboutContent()` | Public | `GET /api/public/about-content` | None | `AboutContentConfig` | Returns bilingual `{ en, as }` About page structure sourced in mock mode from `src/config/aboutContent.ts` synchronized with `getSchoolInfo()` (`stats`: `{ establishedYear, studentCount, teacherCount, classRange, streams, labels }`, `overview`: `{ eyebrow, heading, text, photoUrl, photoPlaceholderCaption }`, `visionMission`: `{ eyebrow, heading, vision, mission }`, `history`: `{ eyebrow, heading, items[] }`, `principalSection`: `{ eyebrow, readMore, showLess }`, `facilitiesSection`: `{ eyebrow, heading, items[] }` filtered to `enabled: true`, `affiliationSection`: `{ eyebrow, heading, udiseLabel, boardLabel, recognitionLabel, recognitionValue }`, `cta`, `meta`). **In `rest` mode, these bilingual About blocks come from ERP Website Settings** while school identity (`schoolName`, `udiseCode`, `boardAffiliation`, `address`, `session`, `principal`) continues to come solely from `getSchoolInfo()`. |
| `getSchoolMottos()` | Public | `GET /api/public/mottos` | None | `SchoolMottoRecord[]` | Returns bilingual rotating school mottos (`[{ as, en }]`) for the Home welcome banner right zone. **In `rest` mode, these values come from ERP Website Settings (never hardcoded in UI).** Empty/missing mottos hide the motto line gracefully. |
| `getWelcomeMessage()` | Public | `GET /api/public/welcome-message` | None | `WelcomeMessageRecord` | Returns bilingual Home welcome banner content (`{ headingAs, headingEn, messageAs, messageEn, showButtons }`). **In `rest` mode, these values come from ERP Website Content > Website Settings (never hardcoded in UI).** If both `messageAs` and `messageEn` are empty, the banner is hidden. |
| `submitEnquiry(input)` | Public (rate-limited) | `POST /api/public/enquiries` | `ContactEnquiryInput` (`{ name, mobile, email?, subject, message, captchaToken }`) | `ContactEnquiryResult` (`{ success, referenceId, submittedAt, message }`) | Validates required fields, sanitizes plain text, verifies `captchaToken` (Cloudflare Turnstile on PHP backend), generates `ENQ-YYYY-XXXX`. |

### 3.1 Library API (`src/services/api/libraryApi.ts`)

Public catalog sample data lives in `src/services/api/mockContentSample.ts` (`SAMPLE_LIBRARY_INFO`, `SAMPLE_LIBRARY_BOOKS`); student sample loans/fines live in `src/services/api/mockConfig.ts` (`SAMPLE_STUDENT_ISSUED_BOOKS`, `SAMPLE_STUDENT_LIBRARY_FINES`). When `VITE_API_MODE=rest`, all functions throw `ApiNotConnectedError`.

| Function | Auth | Suggested REST Endpoint | Params | Return Type (`Promise<...>`) | Notes |
| --- | --- | --- | --- | --- | --- |
| `getLibraryInfo()` | Public | `GET /api/public/library/info` | None | `LibraryInfoRecord` | Returns bilingual library intro, timings, location, borrowing limits (`maxBooksPerStudent`, `loanPeriodDays`), and reading-room rules. |
| `searchBooks(params)` | Public (rate-limited + CAPTCHA) | `GET /api/public/library/books?q=&category=&page=&pageSize=` | `{ q?: string; category?: BookCategory \| 'All'; page?: number; pageSize?: number; captchaToken?: string \| null }` | `SearchBooksResult` (`{ items, total, page, pageSize, totalPages, query, category }`) | Requires `captchaToken` (`CaptchaBox` / Cloudflare Turnstile) and either 3+ char `q` or a specific `category`. Rate-limited (20/min in mock). Defaults to `pageSize = 10`. **Strict privacy rule:** returns ONLY `id`, `title`, `author`, `category`, `language`, `shelfLocation`, `availability` (`'Available' \| 'All copies issued'`) — zero member or student data. |
| `getMyIssuedBooks()` | Authenticated | `GET /api/student/library/issued` | None | `IssuedBookRecord[]` | Lists the logged-in student's issued books (`id`, `admissionNo`, `bookTitle`, `author`, `accessionNo`, `issueDate`, `dueDate`) sorted by earliest due date. |
| `getMyLibraryFines()` | Authenticated | `GET /api/student/library/fines` | None | `StudentLibraryFinesData` | Returns `currency`, computed `pendingAmount`, bilingual `"Pay at school office"` note, and itemized `items: LibraryFineItem[]`. |

### 3.2 Transport API (`src/services/api/transportApi.ts`)

Public route & rule sample data lives in `src/services/api/mockContentSample.ts` (`SAMPLE_TRANSPORT_ROUTES`, `SAMPLE_TRANSPORT_RULES`); student sample assignment lives in `src/services/api/mockConfig.ts` (`SAMPLE_STUDENT_TRANSPORT`). Stored in `localStorage` under `gbss_transport_mock_*` keys in mock mode. When `VITE_API_MODE=rest`, all functions throw `ApiNotConnectedError`.

| Function | Auth | Suggested REST Endpoint | Params | Return Type (`Promise<...>`) | Notes |
| --- | --- | --- | --- | --- | --- |
| `getTransportRoutes()` | Public | `GET /api/public/transport/routes` | None | `PublicTransportRouteRecord[]` | Returns published bus routes (`id`, `routeNo`, `routeName`, `vehicleNumber`, `startTime`, `endTime`, `stops: [{ id, name, pickupTime, dropTime }]`). **Strict privacy rule:** strips and never exposes driver names, attendant names, or personal phone numbers. |
| `getTransportRules()` | Public | `GET /api/public/transport/rules` | None | `TransportRuleItem[]` | Returns bilingual school transport rules and safety instructions (`id`, `textEn`, `textAs`). |
| `getMyTransport()` | Authenticated | `GET /api/student/transport/me` | None | `StudentTransportRecord \| null` | Returns the logged-in student's assigned route (`admissionNo`, `routeNo`, `routeName`, `stopName`, `pickupTime`, `dropTime`, `vehicleNumber`, `status`: `'Active' \| 'Pending' \| 'Suspended'`, `feeDueAmount`, `feeCurrency`, `feeNoteEn`, `feeNoteAs`), or `null` when transport is not assigned. Throws `ApiAuthError` if unauthenticated. |

### 3.3 Hostel API (`src/services/api/hostelApi.ts`)

Public hostel info & weekly mess menu sample data live in `src/services/api/mockContentSample.ts` (`SAMPLE_HOSTEL_INFO`, `SAMPLE_MESS_MENU`); student sample allotment lives in `src/services/api/mockConfig.ts` (`SAMPLE_STUDENT_HOSTEL`). Stored in `localStorage` under `gbss_hostel_mock_*` keys in mock mode. When `VITE_API_MODE=rest`, all functions throw `ApiNotConnectedError`.

| Function | Auth | Suggested REST Endpoint | Params | Return Type (`Promise<...>`) | Notes |
| --- | --- | --- | --- | --- | --- |
| `getHostelInfo()` | Public | `GET /api/public/hostel/info` | None | `HostelInfoRecord` | Returns bilingual hostel intro, separate Boys & Girls facility wings (`facilities`), visiting hours & note, fee information note, and hostel rules. **Strict privacy rule:** never exposes student names, warden names, or personal phone numbers. |
| `getMessMenu()` | Public | `GET /api/public/hostel/mess-menu` | None | `MessMenuRecord` | Returns weekly 7-day mess menu (`effectiveNoteEn/As`, `timingsEn/As`, `days: [{ id, dayEn, dayAs, breakfast, lunch, snacks, dinner }]`). |
| `getMyHostel()` | Authenticated | `GET /api/student/hostel/me` | None | `StudentHostelRecord \| null` | Returns the logged-in student's hostel allotment (`admissionNo`, `building`, `roomNo`, `bedNo`, `fromDate`, `status`: `'Active' \| 'Pending' \| 'Vacated' \| 'Suspended'`, `feeDueAmount`, `feeCurrency`, `feeNoteEn`, `feeNoteAs`, `leaves: HostelLeaveRecord[]`), or `null` when hostel is not assigned. Throws `ApiAuthError` if unauthenticated. |

---

## 4. Client Session & Utility Helpers (`src/services/api/`)

| Function | File | Auth | Purpose |
| --- | --- | --- | --- |
| `getApiMode()` | `client.ts` | N/A | Returns `'mock'` (default) or `'rest'` from `VITE_API_MODE`. |
| `getRestBaseUrl()` | `client.ts` | N/A | Returns trimmed `VITE_API_BASE_URL`. |
| `sanitizeText(value, maxLength)` | `client.ts` | N/A | Strips HTML tags, angle brackets, and control characters from plain text. |
| `sanitizeMobile(value)` | `client.ts` | N/A | Normalizes to 10 digits. |
| `sanitizePin(value)` | `client.ts` | N/A | Normalizes to 6 digits. |
| `isNoticeRecent(dateStr, days?)` | `contentApi.ts` | N/A | Returns `true` if `dateStr` is within the last `days` (default `7`) for showing the `NEW` badge. |
| `isSafeHref(url)` | `contentApi.ts` | N/A | Allows only relative paths (`/`), `http:`, `https:`, `mailto:`, `tel:`, and safe `data:image/` URLs. |
| `isDateWeeklyOff(date, settings)` | `contentApi.ts` | N/A | Evaluates whether a given `Date` is a configured weekly off or nth-Saturday off. |
| `buildCalendarIcsContent(events, schoolName, session)` | `contentApi.ts` | N/A | Builds an RFC 5545 compliant `.ics` calendar file client-side for all-day and multi-day events. |
| `getCurrentStudentSession()` | `studentApi.ts` | Local | Returns active `StudentSession` or `null` if absent or idle > 30 min. |
| `touchStudentSession()` | `studentApi.ts` | Local | Updates `lastActivityAt` timestamp in memory and `sessionStorage`. |
| `isStudentSessionIdleExpired(session)` | `studentApi.ts` | Local | Checks whether `Date.now() - session.lastActivityAt > 30 min`. |
| `getMockDemoLoginHint()` | `studentApi.ts` | Local | Returns sample `admissionNo` only in `mock` mode (`null` in `rest` mode). |

---

## 5. Security & Privacy Notes for Future PHP Backend

1. Verify `captchaToken` against Cloudflare Turnstile server-side before creating an application record or enquiry.
2. Enforce file MIME magic-byte checks and size limits server-side (`photo <= 100 KB`, `image <= 300 KB`, `pdf <= 500 KB`) and store uploads outside `public_html`.
3. Rate-limit `POST /api/admission/track`, `POST /api/admission/applications`, `POST /api/student/login`, and `POST /api/public/enquiries` by IP and identifier.
4. Use parameterized PDO queries everywhere; store student passwords with `password_hash(..., PASSWORD_DEFAULT)`.
5. Escape/sanitize all fields and return JSON with `X-Content-Type-Options: nosniff`.
6. Public faculty endpoint `GET /api/public/faculty` must **never** select or return phone numbers, emails, addresses, or salary/personal columns.

