# IndriyaX — Complete Frontend UI Context Specification

> **Purpose:** Full UI/architecture context for AI/dev tooling. Describes every page, component, state, design token, route, and data contract in the IndriyaX frontend. Treat all tokens, routes, props, and field names as literal/exact.

---

## 1. Product Overview

**IndriyaX** is a premium medical/optometry content + events platform for optometrists, students, and eye-care researchers in India. Members read blog posts (some premium/gated), browse and enrol in events (free or paid via **manual UPI payment + admin verification**), and comment on posts. Admins and Authors manage content; Admins run a dashboard with analytics and payment verification.

**Domain identity:** the UI's entire visual language is built from the *instruments of optometry* — corneal topography (keratometry rings), retinal vasculature, OCT cross-sections, the ophthalmoscope aperture. This is the signature that differentiates it from generic SaaS/med templates.

---

## 2. Tech Stack

| Layer | Choice | Version |
|-------|--------|---------|
| Framework | React | ^19.2 |
| Build | Vite | ^8 |
| Styling | Tailwind CSS | ^3.4.19 (v3 — PostCSS plugin pattern) |
| Animation | framer-motion | ^12.40 |
| Icons | lucide-react | ^1.18 (**v1 — NO brand icons**) |
| Routing | react-router-dom | ^7.17 |
| HTTP | axios | ^1.18 (central `apiClient`) |
| Auth | @supabase/supabase-js | ^2.108 |
| Charts | recharts | ^3.8 |
| Toasts | react-hot-toast | ^2.6 |
| Smooth scroll | lenis | ^1.3 |
| Deploy | Vercel (SPA rewrite) | — |

**Env vars (Vite, must be `VITE_` prefixed):** `VITE_API_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.

---

## 3. Design System

### 3.1 Color Tokens

**Primary accent (brand):** Deep teal `#0C6E72` (used 88×). Light variant `#3fb3b8` (`ACCENT_LIGHT`, gradient ends, dark-mode hovers).

**Semantic:**
| Meaning | Hex |
|---------|-----|
| Accent / brand | `#0C6E72` |
| Accent light | `#3fb3b8` |
| Edit / admin-edit pages | Amber `#d97706` |
| Money / success | Emerald `#059669` / `#10b981` / `#047857` |
| Pending | Amber `#d97706` |
| Rejected / danger | Red `#ef4444` / `#dc2626` |
| Approved | `#059669` |
| Deep CTA background | Near-black `#050D0E`, `#04181a` |

**Keratometry diagnostic spectrum** (cool→warm, used in topography/OCT visuals & `SpectrumRule` dividers):
`#1b3a8f → #1e5fbf → #2a8fd4 → #2ec6c2 → #34c759 → #9ad32f → #f1c40f → #f39c12 → #e67e22 → #e74c3c → #c0392b`

### 3.2 Tailwind Custom Tokens (theme-aware, light/dark pairs)

| Token | Role | Dark counterpart |
|-------|------|------------------|
| `indriya-bg` | page background | `indriya-darkBg` |
| `indriya-card` | card surface | `indriya-darkCard` |
| `indriya-secondary` | input/secondary surface | `indriya-darkSecondary` |
| `indriya-border` | borders/hairlines | `indriya-darkBorder` |
| `indriya-text` | primary text | `indriya-darkText` |
| `indriya-muted` | secondary text | `indriya-darkMuted` |
| `indriya-danger` | danger | — |

Usage pattern is always paired: `bg-indriya-card dark:bg-indriya-darkCard`, `text-indriya-text dark:text-indriya-darkText`, etc.

### 3.3 Typography

- **Display/headlines/big numbers:** `'DM Serif Display'` (serif), always `fontWeight: 400`, tight tracking (`-0.03em` to `-0.04em`).
- **Body/UI:** `'DM Sans'` (with `'Inter'` fallback). Root wrapper: `style={{ fontFamily: "'DM Sans', 'Inter', sans-serif" }}`.
- **Eyebrows/labels:** uppercase, `text-[10px]–[11px]`, `font-black`, `tracking-[0.16em]–[0.18em]`.
- Headline sizing uses `clamp()` for fluid scale, e.g. `clamp(52px, 7.5vw, 110px)`.
- index.html must load both Google Fonts (DM Serif Display + DM Sans).

### 3.4 Shape & Spacing

- Border radius: cards `rounded-[20px]–[24px]`, inputs/pills `rounded-[12px]–[14px]`, buttons full `rounded-full`.
- Max content width: `max-w-[1440px] mx-auto`, padding `px-5 sm:px-6 lg:px-16`.
- Section rhythm: `py-16 lg:py-20/24`, bordered with `border-b border-indriya-border dark:border-indriya-darkBorder`.

### 3.5 Signature Visual Motifs

- **Corneal topography rings** — concentric keratometry-colored ellipses; ambient spin; on Home a live `<canvas>` version deforms toward the cursor.
- **Retinal vessel branches** — abstract SVG vasculature, low opacity decoration.
- **OCT cross-section** — 7 retinal layers (ILM/GCL/IPL/INL/OPL/ONL/RPE) drawing on scroll, scroll-tied sweep line.
- **OCT sweep line** — thin gradient line sweeping over images on hover (`.oct-sweep` keyframe).
- **SpectrumRule** — thin keratometry color band replacing generic divider hairlines.
- **Ophthalmoscope aperture** — inline SVG (Contact page).

### 3.6 Motion Principles

- Easing: `[0.16, 1, 0.3, 1]` (custom ease-out) everywhere.
- Scroll reveals: `initial → whileInView`, `viewport={{ once: true }}`, staggered `delay: i * 0.06–0.12`.
- Headlines mask up word-by-word (`overflow-hidden` + `y:'110%'→0`).
- Count-up numbers on scroll-in.
- Magnetic buttons, 3D tilt cards, marquees.
- **`prefers-reduced-motion` fully respected** — `useReducedMotion()` guards + CSS fallback block.

---

## 4. Standard Response Envelope (data contract)

**Success:** `{ success: true, message?: string, data: <payload> }`
**Error:** `{ success: false, status: 'fail', message: string, errors?: [{ field, message }] }`

- Error codes in use: `400, 401, 403, 404, 409, 429, 500`.
- `errors[]` used mainly for validation failures.
- **Unknown fields in any request body → 400** (backend rejects, never silently drops).

### 4.1 apiClient (`src/api/client.js`)

- `baseURL = import.meta.env.VITE_API_URL || 'http://localhost:5000'`.
- Request interceptor injects `Authorization: Bearer <localStorage 'accessToken'>`.
- Response interceptor: on success returns `response.data` (the envelope) when `response.data.success` truthy; on error **rejects a normalized flat object** `{ message, errors, status }` where `status` is a top-level number (NOT `err.response.status`).

### 4.2 apiMessage helpers (`src/utils/apiMessage.js`)

- `getErrorMessage(err, fallback)` — priority: `errors[0].message → message → fallback`.
- `getFieldErrors(err)` — returns `errors[]`.
- `getSuccessMessage(res, fallback)`.
- `getErrorStatus(err)` — reads the flat top-level `status`.
- All services use an `unwrap()` helper tolerant of flat/axios/envelope/string shapes.

---

## 5. Routing Map

| Path | Page Component | Access |
|------|----------------|--------|
| `/` | Home | Public |
| `/about` | About | Public |
| `/contact` | Contact | Public |
| `/login` | Login | Public (redirects to `from`) |
| `/register` | Register | Public |
| `/posts` | PostList | Public (drafts filtered for non-priv) |
| `/posts/:slug` | PostDetail | Public (premium gated) |
| `/posts/create` *(or similar)* | CreatePost | AUTHOR, ADMIN |
| `/posts/:slug/edit` | EditPost | AUTHOR(own), ADMIN |
| `/events` | EventList | Public |
| `/events/:slug` | EventDetail | Public (enrol gated by auth) |
| `/events/:slug/edit` | EditEvent | ADMIN |
| `/events/create` *(or similar)* | CreateEvent | ADMIN |
| `/profile` | Profile | Private |
| `/dashboard` | Dashboard | ADMIN (Author sees subset) |
| `/dashboard/events/:eventId` | AdminEventDetail | ADMIN |

> Note: event Edit route is keyed by **slug** (`/events/:slug/edit`), but "Manage" / admin event detail is keyed by **id** (`/dashboard/events/:eventId`). Post edit keyed by **slug**.

**Vercel SPA:** `vercel.json` rewrites `/(.*) → /index.html` so deep links/refreshes don't 404.

---

## 6. Roles & Access

Roles: `USER` (a.k.a. MEMBER), `AUTHOR`, `ADMIN`.
- Posts: create = AUTHOR/ADMIN; update/delete = owner-author or ADMIN (cross-author edit → 403).
- Events: all CRUD = ADMIN only.
- Comments: create = any logged-in; update = owner only; delete = owner OR ADMIN.
- Dashboard: ADMIN only. Navbar shows Dashboard link for ADMIN/AUTHOR only.
- Uploads: any logged-in user.

---

## 7. API Services (src/features/*/...Service.js)

All return unwrapped `data`. Routes:

**authService:** `getCurrentProfile()` GET `/auth/me` · `updateProfile(payload)` PATCH `/auth/me` · `getMyEnrollments()` GET `/auth/my-enrollments`.

**eventsService:** `getAllEvents()` · `getEventBySlug(slug)` · `createEvent(data)` POST · `updateEvent(id, data)` PATCH `/events/:id` · `deleteEvent(id)` DELETE.

**postsService:** `getAllPosts()` · `getPostBySlug(slug)` · `createPost(data)` · `updatePost(id, data)` PATCH `/posts/:id` · `deletePost(id)`.

**commentsService:** `getCommentsForPost(postId)` GET `/comments/post/:postId` · `createComment({postId, content})` · `updateComment(id, {content})` · `deleteComment(id)`.

**paymentsService:** `submitPayment(payload)` POST `/payments` · `reviewPayment(paymentId, {status, rejectionReason})` PATCH `/payments/:id/review`.

**dashboardService:** `getOverallStats()` GET `/dashboard/overall` · `getEventAdminDetails(eventId)` GET `/dashboard/events/:eventId`.

**uploadService:** `uploadImage(file, folder)` POST `/uploads/image` (multipart). Returns the URL **string** directly. **Must set `Content-Type: undefined`** to preserve multipart boundary.

---

## 8. Shared Components & Utilities

### BrandLoader (`src/utils/BrandLoader.jsx`)
Full-screen branded loader. Logo + "INDRIYA"+gradient "X" wordmark pulsing through blur (blur(3px)/opacity 0.35 → sharp/1, 1.5s loop). Always screen-centered: `fixed inset-0 z-[200] flex items-center justify-center` on a blurred backdrop. Respects `prefers-reduced-motion`. **Props:** `label?`, `className?`. **Usage:** `if (isLoading) return <BrandLoader label="Loading…" />;`

### ImageUploader (`src/features/uploads/ImageUploader.jsx`)
Teal upload widget. **Props:** `folder` (`'events'|'posts'|'avatars'|'misc'`), `label`, `onUploadSuccess(url)` (called with URL, or `''` on remove), and initial image via any of `currentImageUrl` / `existingImage` / `currentImage` (all three accepted for cross-page compat). Client guards: 5MB max, types JPG/PNG/WEBP/GIF (no SVG). States: empty (dashed prompt) / uploading (spinner) / preview (with hover Replace + Remove). Syncs preview when async parent image arrives via `useEffect`. Precise toasts via `getErrorMessage`.

### MainLayout (`src/features/.../MainLayout.jsx`)
App shell. **Dynamic-island navbar** (pill, blur, scroll-reactive). Avatar dropdown when logged in (Profile / Dashboard[ADMIN,AUTHOR only] / Logout). Logo: `/INDRIYAX_LOGO_EYE.jpeg` + "INDRIYA"(teal) + "X"(gradient `from-[#3fb3b8] to-[#0C6E72]`). Lenis smooth scroll. Footer. Dark-mode toggle.

### AuthContext (`src/features/auth/AuthContext.jsx`)
Exposes `user`, `isInitializing` (a.k.a. session-loading), `logout()`. Shows `BrandLoader` during init. Supabase session → token in `localStorage.accessToken`. Consumers gate fetches on `isInitializing` to avoid false premium/404 gates.

### CommentsSection (`src/features/comments/CommentsSection.jsx`)
**Props:** `postId` (pass `post.id`). Flat list, newest first. Composer + inline edit + optimistic delete with rollback. Ownership check = `fullName` match OR admin (read payload has `user.fullName`+`imageUrl` but NO `user.id`). 404 → renders null. Uses `getErrorStatus`. content 1–1000 chars.

---

## 9. Page-by-Page Specification

### 9.1 Home (`Home.jsx`, ~1025 lines) — cinematic landing
**Sections (in order):**
1. **Hero** — full-viewport. Live `<canvas>` corneal topography (26 rings, kerato colors) that **deforms toward cursor** like a placido disc; ambient breathing; DPR-aware; full RAF/listener cleanup. Live "Reading now" ticker bar (rotating article titles). Headline "See / Further. / Lead." masks up word-by-word, underline wipe on "Further". Eyebrow pill "Now Open to Optometrists". CTA: "Join the Platform" → `/posts` (magnetic). Right column: 3 count-up stat cards (10K+/500+/120+), featured-article TiltCard (3D) with OCT sweep, "Live Now" webinar pill. Scroll cue.
2. **Trust marquee** — infinite scroll of trust items, bounded by border.
3. **OCT scan** (signature) — scroll-driven 7-layer retinal cross-section drawing in, scroll-tied sweep line, labeled legend.
4. **What you'll gain** — sticky pull-quote (left) + 6 feature rows (right), each with discipline icon (Stethoscope/FlaskConical/Sparkles/Play/Brain/GraduationCap) + numbered 01–06 + tag.
5. **Who joins** — 4-cell grid (Students/Optometrists/Researchers/Healthcare) with count-up numbers.
6. **Membership journey** (4 steps) — connected by spectrum line.
7. **Testimonials** — auto-rotating clinician quotes (5s) + selector + 4.9/5 rating.
8. **Featured stories** — 3 ArticleCards (OCT sweep on hover) → `/posts`.
9. **FAQ** — animated accordion (Plus/Minus).
10. **CTA** — dark `#050D0E` topography close, full spectrum rings.

**Local helper components:** `LiveTopography` (canvas), `SpectrumRule`, `OCTScan`, `MagneticBtn`, `CountUp`, `TiltCard`, `SplitWords`, `Marquee`, `ReadingTicker`. All links → `/posts` / `/about` / `/contact`. 19 reduced-motion guards + CSS fallback.

### 9.2 About (`About.jsx`)
Slit-lamp layered visual treatment. Founder: **Anik Dingal** (`/anikDingal.jpeg`). No brand icons — external link uses `ExternalLink`. Mission/story sections, teal system.

### 9.3 Contact (`Contact.jsx`)
Inline-SVG **ophthalmoscope aperture** centerpiece. Contact form (name/email/message). Icons: Mail, MapPin, MessageSquare, Handshake, FileText, CheckCircle/AlertCircle states, Loader.

### 9.4 Login (`Login.jsx`)
Real logo, teal. Email+password, show/hide (Eye/EyeOff), `LogIn` icon. On success redirects to `from` (location state) or `/`. Errors via `getErrorMessage`.

### 9.5 Register (`Register.jsx`)
Has **full-name field** + email + password (8-char min check), show/hide, `UserPlus` icon.

### 9.6 Profile (`Profile.jsx`)
"Member Passport" banner. **Avatar component** shows initials fallback when no photo (`show = url && !err`). **Photo set/replace/remove logic:** compares `avatarUrl` vs `originalAvatar` (=`user.imageUrl`):
- unchanged → omit `imageUrl` from PATCH (keep)
- emptied (`''`) → send `imageUrl: null` (remove; backend deletes old file)
- new url → send `imageUrl: <url>` (set/replace)
fullName validated 2–100. At least one field required. Never sends email/role. ImageUploader folder `avatars`. Reloads after save so navbar picks up changes.

### 9.7 PostList (`PostList.jsx`)
Teal "The Journal". Filters drafts (`published !== false`) for public. BrandLoader "Loading posts…". Premium badge (Crown), AuthorChip. Cards → `/posts/:slug`.

### 9.8 PostDetail (`PostDetail.jsx`)
Premium **401 gate** ONLY if `!user` (else "session expired" msg). Fetch gated on `isInitializing` (deps `[slug, user, isInitializing]`) to avoid false-gating logged-in users. 404 screen. Renders `<CommentsSection postId={post.id} />`. readTime calc. Links → `/posts`. Author chip, cover image, tags.

### 9.9 CreatePost (`CreatePost.jsx`)
Teal. Fields: title (≥5), content (≥20), excerpt, tags, isPremium (Crown toggle), published toggle, coverImage (ImageUploader, folder `posts`). Only known fields sent. getSuccessMessage.

### 9.10 EditPost (`EditPost.jsx`)
Amber (edit theme). Reads `data.coverImage` / `published` / `tags` / `excerpt` / `isPremium`. **Shows current cover preview** ("Current cover") above uploader with Replace/Remove; placeholder "No cover image yet" when none. Uploader label switches "Replace cover image" / "Upload cover image". Uses **coverImage** (not thumbnail) and **published** (not isPublished). PATCH `/posts/:id`.

### 9.11 EventList (`EventList.jsx`)
Event cards (thumbnail, title, date, venue, type, price/FREE badge). BrandLoader. getErrorMessage. → `/events/:slug`.

### 9.12 EventDetail (`EventDetail.jsx`, ~501 lines) — enrolment gating
Loads event by slug + (if logged in) user's enrollment for this event (from `getMyEnrollments`, match `en.event?.id === data.id || en.eventId === data.id`). Right panel renders by **enrollment state**:
- **Not logged in** → prompt to log in.
- **APPROVED** → "Your enrollment"; if ONLINE + `enrollment.event.meetingLink` present, show join link (link only included by backend when APPROVED).
- **PENDING** → "under review", blocks re-pay.
- **REJECTED** → retry allowed (form shown again).
- **FREE event** → `handleFreeEnrollment` (⚠ see §11 open issue).
- **PAID event (no blocking enrollment)** → payment form.

**Paid payment form fields:** UTR (12–22 alnum, mono input, maxLength 22), **Contact Email** (required), **WhatsApp Number** (required, `+91` prefix span, strips non-digits, maxLength 10), Payment **screenshot** (ImageUploader folder `payments`). Submit → `paymentsService.submitPayment`. Client validation mirrors backend: UTR `/^[A-Z0-9]{12,22}$/` uppercased, email regex, WhatsApp `/^[6-9]\d{9}$/` after stripping `+91`/spaces/dashes. On success → redirect `/profile`. Trust footer (ShieldCheck).

### 9.13 CreateEvent (`CreateEvent.jsx`)
Numbered sections + live preview. ADMIN. Fields incl. title/description/speaker/thumbnail(ImageUploader folder `events`)/venue/type(OFFLINE|ONLINE)/date/isFree/price/qrCodeUrl/upiId/upiNumber. Conditional payment fields when `isFree=false`. getSuccessMessage.

### 9.14 EditEvent (`EditEvent.jsx`)
Amber. BrandLoader. Reads by slug, PATCH by id. Same fields as create.

### 9.15 Dashboard (`Dashboard.jsx`, ~667 lines) — ADMIN
Mobile-responsive. Overall stats cards (totalEarnings, totalEventsConducted, totalUsers, totalSuccessfulEnrollments). **engagementChart** via recharts (teal, custom ChartTooltip) — month-wise enrollments. Lists posts (Draft/Live badges, Edit → `/posts/:slug/edit`) and events (Edit → `/events/:slug/edit`, "Manage" → `/dashboard/events/:id`). BrandLoader, precise toasts.

### 9.16 AdminEventDetail (`AdminEventDetail.jsx`, ~495 lines) — ADMIN
Deep-dive for one event (by `:eventId`). `eventInfo` + `stats` (totalRevenue, approvedParticipants, pendingVerifications, rejectedRequests) + `participants[]` (APPROVED only). Approve/Reject pending payments via `reviewPayment`. **Reject requires reason 5–500 chars** (validated, maxLength 500). BrandLoader, precise toasts.

---

## 10. Payment & Enrollment System (manual UPI, events + courses)

Shared payment endpoint for **events and courses** — exactly one of `eventId`/`courseId` per request.

**Submit (`POST /api/v1/payments`, logged-in, 10/min):** creates `PENDING` payment + `PENDING` enrollment atomically.
Payload: `{ eventId|courseId, amount, utr, screenshotUrl, contactEmail, whatsappNumber }`.
- `amount` integer ≥ price (overpay accepted).
- `utr` 12–22 alnum, uppercased, **globally unique** (reuse → 409).
- `contactEmail` + `whatsappNumber` **required on EVERY payment** (captured fresh for manual confirmation). WhatsApp = 10-digit Indian mobile (`+91` accepted, normalized to 10).
- Exactly one of eventId/courseId (both/neither → 400). Unknown fields → 400.

**Business rules:** event must exist & active (404 else); course must exist, active & published (404 else); free resource → 400 "No payment required"; underpay → 400; reused UTR → 409.

**Enrollment state on submit:** none→201 create · REJECTED→retry allowed, reset to PENDING, new payment, `retried:true` · PENDING→409 blocked · APPROVED→409 blocked.

**Review (`PATCH /api/v1/payments/:id/review`, ADMIN):** body `{ status:'SUCCESS'|'REJECTED', rejectionReason? }`. SUCCESS→payment SUCCESS + enrollment APPROVED. REJECTED→both REJECTED, **rejectionReason required 5–500 chars**. DB-guarded: non-PENDING → 409 "already processed". Response `payment` includes `event` OR `course` (other null), plus `user{email,fullName}`, `reviewedById`, `reviewedAt`.

**Status vocabulary:** Payment: PENDING/SUCCESS/REJECTED. Enrollment: PENDING/APPROVED/REJECTED.

**State → access matrix:** PENDING=denied · APPROVED=allowed (meetingLink revealed) · REJECTED=denied(retry).

---

## 11. Known Open Issues / TODO

1. **FREE event enrollment is unresolved.** `EventDetail.handleFreeEnrollment` currently calls `submitPayment` with `utr:'FREE'`, `screenshotUrl:'FREE'` and omits contactEmail/whatsappNumber — this is **broken** against current backend (payment endpoint rejects free resources with 400; `'FREE'` fails the 12–22 UTR rule; the two contact fields are now mandatory). **Resolution pending:** backend needs a dedicated free-enrollment route, OR free events are out of scope for now. Until resolved, treat the free path as non-functional.
2. **Course section not yet built.** Courses are a new resource paid via the same payment endpoint (`courseId`). Needs: `coursesService` + Course list/detail/create/edit pages mirroring events, with payment integration. Course must be active & published; 404 message "Course not found or is not available."

---

## 12. Conventions & Gotchas (for code generation)

- **Import paths** from `src/features/X/`: utils → `../../utils/BrandLoader`, `../../utils/apiMessage`; auth → `../auth/AuthContext`; api → `../../api/client`.
- **lucide-react v1 has NO brand icons** (GitHub/LinkedIn/etc. removed). Use generic icons or Simple Icons for logos. All icons used in this codebase are generic and verified present in v1.
- **Multipart uploads:** never hard-set `Content-Type` to a fixed `multipart/form-data` string (strips boundary). Set to `undefined`.
- **Drafts:** PostList filters `published !== false`; PostDetail draft → 404 for non-priv.
- **Posts field names:** `coverImage` (NOT thumbnail), `published` (NOT isPublished), plus `excerpt`, `isPremium`, `tags`, `title`(5–200), `content`(≥20).
- **Profile photo removal:** send `imageUrl: null` (valid lone field); backend auto-deletes old file.
- **Comments read payload** lacks `user.id` — ownership by fullName match OR admin.
- **Event edit by slug** (`/events/:slug/edit`) but **admin manage / dashboard detail by id** (`/dashboard/events/:eventId`).
- **Errors are flat:** read `err.status` (top-level number), `err.message`, `err.errors[]` — NOT `err.response.*`.
- **Reduced motion:** every animated surface must guard with `useReducedMotion()` and provide a static fallback.
- **Dark mode:** every color must have a `dark:` counterpart using the indriya-dark* tokens.

---

## 13. File Tree (frontend `src/`)

```
src/
├── api/
│   └── client.js                 # axios apiClient + interceptors
├── utils/
│   ├── BrandLoader.jsx           # full-screen branded loader
│   └── apiMessage.js             # getErrorMessage/getSuccessMessage/getErrorStatus/getFieldErrors
├── features/
│   ├── auth/
│   │   ├── AuthContext.jsx       # user/isInitializing/logout
│   │   ├── authService.js        # /auth/me, /auth/my-enrollments
│   │   ├── Login.jsx
│   │   ├── Register.jsx
│   │   └── Profile.jsx           # passport + photo set/replace/remove
│   ├── posts/
│   │   ├── postsService.js
│   │   ├── PostList.jsx
│   │   ├── PostDetail.jsx        # premium gate + comments
│   │   ├── CreatePost.jsx
│   │   └── EditPost.jsx          # current-cover preview
│   ├── events/
│   │   ├── eventsService.js
│   │   ├── EventList.jsx
│   │   ├── EventDetail.jsx       # enrolment gating + payment form
│   │   ├── CreateEvent.jsx
│   │   └── EditEvent.jsx
│   ├── comments/
│   │   ├── commentsService.js
│   │   └── CommentsSection.jsx
│   ├── payments/
│   │   └── paymentsService.js    # submitPayment/reviewPayment (events+courses)
│   ├── dashboard/
│   │   ├── dashboardService.js
│   │   ├── Dashboard.jsx
│   │   └── AdminEventDetail.jsx
│   └── uploads/
│       ├── uploadService.js      # returns URL string; Content-Type undefined
│       └── ImageUploader.jsx
├── layouts/
│   └── MainLayout.jsx            # navbar + avatar dropdown + footer + Lenis
└── pages/
    ├── Home.jsx                  # cinematic landing (canvas topography + OCT)
    ├── About.jsx
    └── Contact.jsx

(root)
├── vercel.json                   # SPA rewrite /(.*) -> /index.html
├── .env.example                  # VITE_API_URL, VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
├── vite.config.js                # react plugin + tailwind PostCSS + base:'/'
└── index.html                    # loads DM Serif Display + DM Sans
```

> Exact folder grouping (features/ vs pages/ vs layouts/) may vary in the live repo; the component names and responsibilities are authoritative.

---

*End of IndriyaX UI Context Specification.*