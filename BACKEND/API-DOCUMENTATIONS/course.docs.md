# Courses Module

> All responses follow the [Standard Response Envelope](./Standard_Response_Envelope.md). Possible error codes: `400`, `401`, `403`, `404`, `409`, `429`, `500`.

A course is a paid, video-based learning product with the structure:

```
Course → Modules (ordered) → Lectures (ordered, private YouTube videos)
```

Courses **reuse the Events payment flow** — enrolling in a paid course goes through `POST /api/v1/payments` with a `courseId` (see [Payments](./payments_docs.md)). Quizzes are external **Google Form URLs** (not graded by the API). Certificates are **per-student**: the admin uploads an individual certificate link for each student (via the dashboard), and the student sees it only after they have **also** completed all modules (a dual gate).

---

## Security & Access Model

| Capability                         | Anonymous | Enrolled student (`APPROVED`) | Admin |
|------------------------------------|-----------|-------------------------------|-------|
| List courses                       | published + active only | same                | all (incl. drafts) |
| Course detail / syllabus           | published: titles & structure | same          | all |
| **Lecture video (player)**         | ❌ `401`  | ✅ if enrolled                | ✅ |
| Module & final quiz form URLs      | ❌ (`null`) | ✅                          | ✅ |
| Certificate link (per-student)     | ❌ (`null`) | ✅ only when all modules complete **AND** admin has set their link | ✅ |
| Progress (view / mark complete)    | ❌        | ✅                            | ✅ |
| Create / update / delete           | ❌        | ❌                            | ✅ |

**Core security principle — video IDs are never broadcast.** A lecture's `youtubeVideoId` is **never** present in the course list or the course detail/syllabus response. It is returned by **exactly one endpoint** — the lecture player — and only after login **and** an `APPROVED` enrollment check. The syllabus shows lecture *titles and durations*, never the video.

**Navigation is free** — an enrolled student may play any lecture in any module in any order. (Sequential module-locking is not enforced.)

> **Note on video protection:** gating by enrollment prevents non-paying users from obtaining video URLs, and the player response carries the student's identity for **dynamic watermarking** (rendered by the frontend over the player). This deters redistribution but is not DRM — a determined enrolled user can still capture a stream. Watermarking is the primary anti-piracy deterrent.

---

## Public Endpoints

### 1. List Courses

| Property   | Details                                              |
|------------|------------------------------------------------------|
| **Route**  | `GET /api/v1/courses`                                |
| **Access** | Public (published+active) · Admin (all)              |
| **Status** | `200 OK`                                             |

Returns course cards (no nested modules, no video data), newest first.

#### Response

```json
{
  "success": true,
  "data": [
    {
      "id": "cuid",
      "slug": "fullstack-bootcamp-x7y2",
      "title": "Full-Stack Bootcamp",
      "description": "Learn the MERN stack...",
      "thumbnail": "https://...",
      "category": "Web Development",
      "teacherName": "Jane Doe",
      "isFree": false,
      "price": 1999,
      "isPublished": true,
      "isActive": true,
      "createdAt": "2026-05-22T10:00:00Z"
    }
  ]
}
```

---

### 2. Get Course by Slug (Syllabus)

| Property   | Details                      |
|------------|------------------------------|
| **Route**  | `GET /api/v1/courses/:slug`  |
| **Access** | Public (with optional auth)  |
| **Status** | `200 OK`                     |

Returns the full course with ordered modules and their ordered lectures — **lecture titles and durations only, never `youtubeVideoId`**. Certificate and quiz links are gated (see below).

#### Response

```json
{
  "success": true,
  "data": {
    "id": "cuid",
    "slug": "fullstack-bootcamp-x7y2",
    "title": "Full-Stack Bootcamp",
    "description": "Learn the MERN stack...",
    "thumbnail": "https://...",
    "category": "Web Development",
    "teacherName": "Jane Doe",
    "teacherBio": "10 years building...",
    "teacherPhoto": "https://...",
    "teacherLinkedin": "https://linkedin.com/in/...",
    "teacherTwitter": "https://twitter.com/...",
    "teacherInstagram": null,
    "teacherFacebook": null,
    "learningOutcomes": ["Build REST APIs", "Deploy to production"],
    "prerequisites": ["Basic JavaScript"],
    "resourcesDriveLink": "https://drive.google.com/...",
    "finalQuizFormUrl": null,
    "isFree": false,
    "price": 1999,
    "qrCodeUrl": "https://...",
    "upiId": "indriyax@ybl",
    "upiNumber": "9876543210",
    "isPublished": true,
    "isActive": true,
    "createdAt": "2026-05-22T10:00:00Z",
    "isEnrolled": false,
    "certificateUnlocked": false,
    "certificateAvailable": false,
    "certificateUrl": null,
    "certificateAvailable": false,
    "certificateUrl": null,
    "modules": [
      {
        "id": "cuid-module",
        "title": "Module 1: Foundations",
        "description": "...",
        "order": 0,
        "resourcesDriveLink": "https://drive.google.com/...",
        "quizFormUrl": null,
        "lectures": [
          {
            "id": "cuid-lecture",
            "title": "Lecture 1: Setup",
            "durationSeconds": 720,
            "order": 0,
            "resourcesDriveLink": "https://drive.google.com/..."
          }
        ]
      }
    ]
  }
}
```

#### Gated Fields

| Field                        | Returned when…                                         | Otherwise |
|------------------------------|--------------------------------------------------------|-----------|
| `modules[].lectures[].youtubeVideoId` | **never** (use the player endpoint)          | absent    |
| `modules[].quizFormUrl`      | requester is enrolled (`APPROVED`) or admin            | `null`    |
| `finalQuizFormUrl`           | requester is enrolled (`APPROVED`) or admin            | `null`    |
| `certificateUrl` (per-student) | requester completed **all modules** AND admin has set their link | `null` |

#### Helper Flags

| Field                 | Type      | Description                                              |
|-----------------------|-----------|----------------------------------------------------------|
| `isEnrolled`          | `boolean` | Whether the requesting user has an `APPROVED` enrollment |
| `certificateUnlocked` | `boolean` | Whether the user has completed all modules (regardless of link) |
| `certificateAvailable`| `boolean` | `true` only when **both** gates pass (completed AND admin set the link) |
| `certificateUrl`      | `string \| null` | The student's certificate link — populated only when `certificateAvailable` is `true` |

#### Errors

| Status | `message`          |
|--------|--------------------|
| `404`  | `Course not found` (also returned for an unpublished/inactive course to non-admins) |

---

## Lecture Player (Gated Video)

### 3. Get Lecture Player

| Property   | Details                                          |
|------------|--------------------------------------------------|
| **Route**  | `GET /api/v1/courses/lectures/:lectureId/player` |
| **Access** | Private (logged in **and** enrolled)             |
| **Status** | `200 OK`                                          |

The **only** endpoint that returns video access. Runs login → enrollment checks, then returns a constructed YouTube **embed URL** (never stored) plus the student's identity for watermarking. Admins bypass the enrollment check.

#### Response

```json
{
  "success": true,
  "data": {
    "lectureId": "cuid-lecture",
    "title": "Lecture 1: Setup",
    "durationSeconds": 720,
    "embedUrl": "https://www.youtube.com/embed/dQw4w9WgXcQ",
    "watermark": {
      "userId": "uuid-user",
      "fullName": "John Doe",
      "email": "john@example.com"
    }
  }
}
```

| Field                | Type     | Description                                                       |
|----------------------|----------|-------------------------------------------------------------------|
| `embedUrl`           | `string` | YouTube embed URL, built per-request. Render in an `<iframe>`     |
| `watermark.fullName` | `string` | Render over the player as a leak deterrent                        |
| `watermark.email`    | `string` | Render over the player                                            |
| `watermark.userId`   | `string` | Render over the player (e.g. as an ID stamp)                      |

> The watermark identity is returned **with** the video access, by design — a student cannot obtain the video without their own identifying stamp attached.

#### Errors

| Status | `message`                                                          | Cause                          |
|--------|--------------------------------------------------------------------|--------------------------------|
| `401`  | `Please log in to watch this lecture.`                             | Not authenticated              |
| `403`  | `You must be enrolled in this course to watch its lectures.`        | Logged in but not enrolled     |
| `404`  | `Lecture not found`                                               | No lecture with that id        |

---

## Progress Tracking

Progress is **module-level and manual** — a student marks a module complete (there is no automatic completion). The certificate unlocks when **all** modules are marked complete.

### 4. Get Course Progress

| Property   | Details                                  |
|------------|------------------------------------------|
| **Route**  | `GET /api/v1/courses/:courseId/progress` |
| **Access** | Private (enrolled or admin)              |
| **Status** | `200 OK`                                 |

#### Response

```json
{
  "success": true,
  "data": {
    "totalModules": 4,
    "completedModules": 2,
    "percentComplete": 50,
    "certificateUnlocked": false,
    "modules": [
      { "moduleId": "cuid-m1", "title": "Module 1", "order": 0, "completed": true },
      { "moduleId": "cuid-m2", "title": "Module 2", "order": 1, "completed": true },
      { "moduleId": "cuid-m3", "title": "Module 3", "order": 2, "completed": false },
      { "moduleId": "cuid-m4", "title": "Module 4", "order": 3, "completed": false }
    ]
  }
}
```

| Field                 | Type      | Description                                       |
|-----------------------|-----------|---------------------------------------------------|
| `totalModules`        | `number`  | Number of modules in the course                   |
| `completedModules`    | `number`  | How many the user has marked complete             |
| `percentComplete`     | `number`  | `0–100`, rounded                                  |
| `certificateUnlocked` | `boolean` | `true` when all modules are complete              |
| `modules[]`           | `array`   | Per-module completion state, ordered              |

#### Errors

| Status | `message`                              |
|--------|----------------------------------------|
| `403`  | `You must be enrolled in this course.` |
| `404`  | `Course not found`                     |

---

### 5. Mark Module Complete

| Property   | Details                                                       |
|------------|---------------------------------------------------------------|
| **Route**  | `POST /api/v1/courses/:courseId/modules/:moduleId/complete`   |
| **Access** | Private (enrolled or admin)                                   |
| **Status** | `200 OK`                                                      |

Idempotent — calling it on an already-complete module is safe. Returns the **fresh full progress object** (same shape as endpoint 4) so the UI can update the bar and certificate state in one call.

#### Errors

| Status | `message`                              |
|--------|----------------------------------------|
| `403`  | `You must be enrolled in this course.` |
| `404`  | `Module not found` / `Course not found`|

---

### 6. Unmark Module Complete

| Property   | Details                                                       |
|------------|---------------------------------------------------------------|
| **Route**  | `DELETE /api/v1/courses/:courseId/modules/:moduleId/complete` |
| **Access** | Private (enrolled or admin)                                   |
| **Status** | `200 OK`                                                      |

Reverts a module to incomplete. Returns the fresh full progress object. If this drops the user below 100%, the certificate link becomes gated again on the course detail.

---

---

## Certificates (Per-Student)

Certificates are issued **per student** and gated by two conditions that must **both** be true before the student sees their link:

1. **Completion** — the student has marked **all modules** complete (`certificateUnlocked: true`).
2. **Admin upload** — the admin has set that student's individual certificate link.

The admin can upload a student's link at any time (before or at course end) via the dashboard: `PATCH /api/v1/dashboard/enrollments/:enrollmentId/certificate` (see [Dashboard](./dashboard_docs.md)). Until **both** conditions hold, the course detail returns `certificateAvailable: false` and `certificateUrl: null`.

| Student state | `certificateUnlocked` | `certificateAvailable` | `certificateUrl` |
|---------------|-----------------------|------------------------|------------------|
| Not finished all modules | `false` | `false` | `null` |
| Finished, admin hasn't uploaded link yet | `true` | `false` | `null` |
| Finished **and** admin uploaded link | `true` | `true` | the link |

## Admin Endpoints (`ADMIN` only)

All endpoints below require a valid token **and** the `ADMIN` role.

### 7. Create Course

| Property   | Details                 |
|------------|-------------------------|
| **Route**  | `POST /api/v1/courses`  |
| **Status** | `201 Created`           |

The `slug` is generated automatically from the title.

#### Request Payload

```json
{
  "title": "Full-Stack Bootcamp",
  "description": "Learn the MERN stack from scratch.",
  "thumbnail": "https://...",
  "category": "Web Development",
  "teacherName": "Jane Doe",
  "teacherBio": "10 years building products.",
  "teacherPhoto": "https://...",
  "teacherLinkedin": "https://linkedin.com/in/janedoe",
  "teacherTwitter": "https://twitter.com/janedoe",
  "teacherInstagram": "https://instagram.com/janedoe",
  "teacherFacebook": "https://facebook.com/janedoe",
  "learningOutcomes": ["Build REST APIs", "Deploy to production"],
  "prerequisites": ["Basic JavaScript"],
  "resourcesDriveLink": "https://drive.google.com/...",
  "finalQuizFormUrl": "https://forms.gle/...",
  "isFree": false,
  "price": 1999,
  "qrCodeUrl": "https://...",
  "upiId": "indriyax@ybl",
  "upiNumber": "9876543210",
  "isPublished": false,
  "isActive": true
}
```

#### Payload Fields

| Field                  | Type       | Required    | Description |
|------------------------|------------|-------------|-------------|
| `title`                | `string`   | Yes         | 3–200 chars |
| `description`          | `string`   | Yes         | Min 10 chars |
| `thumbnail`            | `string`   | No          | Valid URL |
| `category`             | `string`   | No          | Max 100 chars |
| `teacherName`          | `string`   | No          | Max 120 chars |
| `teacherBio`           | `string`   | No          | Max 2000 chars |
| `teacherPhoto`         | `string`   | No          | Valid URL |
| `teacherLinkedin`      | `string`   | No          | Valid URL |
| `teacherTwitter`       | `string`   | No          | Valid URL |
| `teacherInstagram`     | `string`   | No          | Valid URL |
| `teacherFacebook`      | `string`   | No          | Valid URL |
| `learningOutcomes`     | `string[]` | No          | Max 50 items |
| `prerequisites`        | `string[]` | No          | Max 50 items |
| `resourcesDriveLink`   | `string`   | No          | Valid URL (single Drive folder) |
| `finalQuizFormUrl`     | `string`   | No          | Valid URL (Google Form) |
| `isFree`               | `boolean`  | No          | Defaults to `true`. If `false`, payment fields required |
| `price`                | `number`   | Conditional | Integer. Required & > 0 if `isFree=false` |
| `qrCodeUrl`            | `string`   | Conditional | Required if `isFree=false` |
| `upiId`                | `string`   | Conditional | Required if `isFree=false` |
| `upiNumber`            | `string`   | No          | Optional UPI contact number |
| `isPublished`          | `boolean`  | No          | Defaults to `false` (draft) |
| `isActive`             | `boolean`  | No          | Defaults to `true` |

> **Conditional validation:** a paid course (`isFree: false`) requires `price` (> 0), `qrCodeUrl`, and `upiId` — else `400`. **Unknown fields are rejected.**

---

### 8. Update Course

| Property   | Details                      |
|------------|------------------------------|
| **Route**  | `PATCH /api/v1/courses/:courseId` |
| **Status** | `200 OK`                     |

Send only fields to change. All Create fields accepted. Conditional payment validation applies to the **merged** result (a course can't be left paid-but-unpayable). Unknown fields rejected; empty body → `400`.

#### Errors

| Status | `message`                                                                       |
|--------|---------------------------------------------------------------------------------|
| `404`  | `Course not found`                                                              |
| `400`  | `Paid courses require a price greater than 0, a QR code URL, and a UPI ID.`      |

---

### 9. Delete Course

| Property   | Details                       |
|------------|-------------------------------|
| **Route**  | `DELETE /api/v1/courses/:courseId` |
| **Status** | `200 OK`                      |

Deletes the course and cascades to its modules, lectures, and progress records.

#### Errors

| Status | `message`                                                                                              |
|--------|-------------------------------------------------------------------------------------------------------|
| `404`  | `Course not found`                                                                                    |
| `409`  | `This course has payment records and cannot be deleted. Deactivate it instead (isActive: false).`     |

> A course that has ever received a payment **cannot be hard-deleted** (financial history is preserved). Set `isActive: false` to remove it from the catalog instead.

---

### 10. Create / Update / Delete Module

| Action  | Route                                              | Status |
|---------|----------------------------------------------------|--------|
| Create  | `POST /api/v1/courses/:courseId/modules`           | `201`  |
| Update  | `PATCH /api/v1/courses/:courseId/modules/:moduleId`| `200`  |
| Delete  | `DELETE /api/v1/courses/:courseId/modules/:moduleId`| `200` |

#### Create / Update Payload

```json
{
  "title": "Module 1: Foundations",
  "description": "Getting set up and oriented.",
  "order": 0,
  "resourcesDriveLink": "https://drive.google.com/...",
  "quizFormUrl": "https://forms.gle/..."
}
```

| Field                | Type     | Required (create) | Description |
|----------------------|----------|-------------------|-------------|
| `title`              | `string` | Yes               | 2–200 chars |
| `description`        | `string` | No                | Max 2000 chars |
| `order`              | `number` | No                | Integer ≥ 0 — controls display order (defaults to 0) |
| `resourcesDriveLink` | `string` | No                | Valid URL (Drive folder) |
| `quizFormUrl`        | `string` | No                | Valid URL (Google Form — module quiz). Gated to enrolled users on read |

> Deleting a module cascades to its lectures and related progress. Unknown fields rejected.

#### Errors

| Status | `message`                                |
|--------|------------------------------------------|
| `404`  | `Module not found` / `Course not found`  |

---

### 11. Create / Update / Delete Lecture

| Action  | Route                                                                  | Status |
|---------|------------------------------------------------------------------------|--------|
| Create  | `POST /api/v1/courses/:courseId/modules/:moduleId/lectures`            | `201`  |
| Update  | `PATCH /api/v1/courses/:courseId/modules/:moduleId/lectures/:lectureId`| `200`  |
| Delete  | `DELETE /api/v1/courses/:courseId/modules/:moduleId/lectures/:lectureId`| `200` |

#### Create / Update Payload

```json
{
  "title": "Lecture 1: Setup",
  "youtubeVideoId": "dQw4w9WgXcQ",
  "durationSeconds": 720,
  "order": 0,
  "resourcesDriveLink": "https://drive.google.com/..."
}
```

| Field                | Type     | Required (create) | Description |
|----------------------|----------|-------------------|-------------|
| `title`              | `string` | Yes               | 2–200 chars |
| `youtubeVideoId`     | `string` | Yes               | **The 11-character YouTube video ID only — not a URL.** e.g. `dQw4w9WgXcQ` |
| `durationSeconds`    | `number` | No                | Integer ≥ 0 |
| `order`              | `number` | No                | Integer ≥ 0 — display order (defaults to 0) |
| `resourcesDriveLink` | `string` | No                | Valid URL |

> **Store the video ID, never the URL.** `https://youtube.com/watch?v=dQw4w9WgXcQ` → submit `dQw4w9WgXcQ`. Submitting a full URL fails validation with `400` (`Must be a valid 11-character YouTube video ID (not a URL)`). The embed URL is constructed server-side only at player time and is never exposed in list/detail responses.

#### Errors

| Status | `message`                                                  |
|--------|------------------------------------------------------------|
| `404`  | `Lecture not found` / `Module not found` / `Course not found` |

---

## Enrolling in a Course (Payment)

Course enrollment uses the shared payment flow. Submit `POST /api/v1/payments` with `courseId` (not `eventId`), plus `amount`, `utr`, `screenshotUrl`, `contactEmail`, and `whatsappNumber`. On admin approval the enrollment becomes `APPROVED`, unlocking the lecture player. See [Payments](./payments_docs.md) for the full contract.

---

## Certificates (Per-Student)

Certificates are **per-student**, not one shared file. The admin uploads each student's certificate (a Google Drive link) individually — typically toward the end of the course — and the student can access it only once they have finished.

### Dual gate — the student sees their certificate only when BOTH are true:

1. **Completion** — the student has marked **all modules** complete (`certificateUnlocked: true`).
2. **Link set** — an admin has set that student's individual `certificateUrl` (via the dashboard).

Until both hold, `certificateUrl` is `null` and `certificateAvailable` is `false` on the course detail response.

| Student state                              | `certificateUnlocked` | `certificateAvailable` | `certificateUrl` |
|--------------------------------------------|:---------------------:|:----------------------:|:----------------:|
| Not finished, no link                      | `false`               | `false`                | `null`           |
| Finished, admin hasn't set link yet        | `true`                | `false`                | `null`           |
| Admin set link, student not finished       | `false`               | `false`                | `null`           |
| Finished **and** admin set link            | `true`                | `true`                 | the link         |

> The admin can upload a student's link **before** they finish — it simply stays hidden until the student completes all modules. This lets admins prepare certificates in advance.

### Admin sets a student's certificate

Done from the dashboard, keyed on the **enrollment id**:

`PATCH /api/v1/dashboard/enrollments/:enrollmentId/certificate` with `{ "certificateUrl": "https://drive.google.com/..." }` (or `null` to clear). See [Dashboard](./dashboard_docs.md). The per-course participant list shows each student's completion status and current certificate link.