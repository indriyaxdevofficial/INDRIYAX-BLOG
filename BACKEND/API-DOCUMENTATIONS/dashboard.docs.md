# Dashboard Module

> All responses follow the [Standard Response Envelope](./Standard_Response_Envelope.md). Possible error codes: `400`, `401`, `403`, `404`, `429`, `500`.

All endpoints are **`ADMIN` only**. Non-admin → `403`; unauthenticated → `401`.

The dashboard covers **events and courses**. Overall stats combine both (with a revenue split); per-resource detail views show three contact-bearing groups of people (approved / pending / rejected) plus, for courses, each student's completion + certificate status.

> **Contact info + notification flags live on the enrollment** (not the payment). This is why the notification toggle is keyed on the **enrollment id**, and why free enrollees (who have no payment) still appear with contact info.

---

## Endpoints

### 1. Overall Statistics

| Property   | Details                         |
|------------|---------------------------------|
| **Route**  | `GET /api/v1/dashboard/overall` |
| **Status** | `200 OK`                        |

```json
{
  "success": true,
  "data": {
    "overview": {
      "totalEarnings": 64000,
      "eventEarnings": 45000,
      "courseEarnings": 19000,
      "totalEventsConducted": 12,
      "totalCourses": 4,
      "totalUsers": 204,
      "totalSuccessfulEnrollments": 180
    },
    "engagementChart": [
      { "month": "Jan 2026", "enrollments": 0 },
      { "month": "Feb 2026", "enrollments": 42 },
      { "month": "Mar 2026", "enrollments": 60 },
      { "month": "Apr 2026", "enrollments": 18 },
      { "month": "May 2026", "enrollments": 33 },
      { "month": "Jun 2026", "enrollments": 27 }
    ]
  }
}
```

| `overview` field             | Type     | Description                                                    |
|------------------------------|----------|----------------------------------------------------------------|
| `totalEarnings`              | `number` | All `SUCCESS` payments — **events + courses combined**         |
| `eventEarnings`              | `number` | `SUCCESS` payments tied to events                             |
| `courseEarnings`             | `number` | `SUCCESS` payments tied to courses                            |
| `totalEventsConducted`       | `number` | Total events                                                  |
| `totalCourses`               | `number` | Total courses                                                 |
| `totalUsers`                 | `number` | Registered users                                              |
| `totalSuccessfulEnrollments` | `number` | `APPROVED` enrollments (events + courses; includes free)      |

> **Chart contract:** always exactly 6 entries, oldest→newest, zero-filled (no gaps). Counts `APPROVED` enrollments (free + paid) by month.

---

### 2. Event-Specific Statistics

| Property   | Details                                 |
|------------|-----------------------------------------|
| **Route**  | `GET /api/v1/dashboard/events/:eventId` |
| **Status** | `200 OK`                                |

Returns `eventInfo`, `stats`, and **three contact groups** (`participants` = approved, `pendingRequests`, `rejectedRequests`). Each person carries `contactEmail`, `whatsappNumber`, and the `emailSent` / `whatsappSent` flags — read from the enrollment.

#### Response (shape)

```json
{
  "success": true,
  "data": {
    "eventInfo": { "id": "cuid", "title": "React Workshop", "isFree": false, "price": 500, "date": "2026-06-01T10:00:00Z", "isActive": true },
    "stats": { "totalRevenue": 15000, "approvedParticipants": 30, "pendingVerifications": 5, "rejectedRequests": 1 },
    "participants": [
      {
        "enrollmentId": "cuid",
        "enrolledAt": "2026-05-20T10:00:00Z",
        "user": { "id": "uuid", "fullName": "Alice", "email": "alice@example.com", "imageUrl": "https://..." },
        "contactEmail": "alice.contact@example.com",
        "whatsappNumber": "9876543210",
        "emailSent": true,
        "whatsappSent": false
      }
    ],
    "pendingRequests": [
      {
        "enrollmentId": "cuid",
        "paymentId": "cuid",
        "utr": "ABCD12345678",
        "screenshotUrl": "https://...",
        "amount": 500,
        "submittedAt": "2026-05-21T14:30:00Z",
        "contactEmail": "bob.contact@example.com",
        "whatsappNumber": "9123456780",
        "emailSent": false,
        "whatsappSent": false,
        "user": { "id": "uuid", "fullName": "Bob", "email": "bob@example.com" }
      }
    ],
    "rejectedRequests": [
      {
        "enrollmentId": "cuid",
        "utr": "WXYZ99887766",
        "amount": 300,
        "rejectionReason": "Amount paid was less than the ticket price.",
        "submittedAt": "2026-05-19T09:00:00Z",
        "contactEmail": "carol.contact@example.com",
        "whatsappNumber": "9988776655",
        "emailSent": false,
        "whatsappSent": false,
        "user": { "id": "uuid", "fullName": "Carol", "email": "carol@example.com" }
      }
    ]
  }
}
```

#### Group notes

- **`participants`** (`APPROVED`) — includes **free enrollees** (they have `enrollmentId`, contact info, and notify flags, but no payment). Notify "you're confirmed."
- **`pendingRequests`** (`PENDING`) — paid attempts awaiting review; `paymentId`/`utr`/`screenshotUrl` come from the pending payment. (Free enrollments are never pending.)
- **`rejectedRequests`** (`REJECTED`) — paid rejections to notify, with `rejectionReason` and `utr` from the payment. **Excludes users who later re-paid and are now approved.** One row per rejected user (latest rejection).
- Each person uses **`enrollmentId`** for the notification toggle (endpoint 5).

#### Errors

| Status | `message`                  |
|--------|----------------------------|
| `400`  | `Invalid event ID format.` |
| `404`  | `Event not found`          |

---

### 3. Course-Specific Statistics

| Property   | Details                                   |
|------------|-------------------------------------------|
| **Route**  | `GET /api/v1/dashboard/courses/:courseId` |
| **Status** | `200 OK`                                  |

Same three groups as the event detail, plus **course participants are enriched** with each student's module-completion progress and certificate status — so the admin knows who has finished and who needs a certificate uploaded.

#### Response (course-specific parts)

```json
{
  "success": true,
  "data": {
    "courseInfo": { "id": "cuid", "title": "Full-Stack Bootcamp", "isFree": false, "price": 1999, "isPublished": true, "isActive": true },
    "stats": { "totalRevenue": 19000, "approvedParticipants": 10, "pendingVerifications": 2, "rejectedRequests": 1, "totalModules": 4 },
    "participants": [
      {
        "enrollmentId": "cuid",
        "enrolledAt": "2026-05-20T10:00:00Z",
        "user": { "id": "uuid", "fullName": "Dana", "email": "dana@example.com", "imageUrl": "https://..." },
        "contactEmail": "dana.contact@example.com",
        "whatsappNumber": "9876500000",
        "emailSent": false,
        "whatsappSent": false,
        "completedModules": 4,
        "totalModules": 4,
        "completedAll": true,
        "certificateUrl": "https://drive.google.com/...",
        "certificateIssuedAt": "2026-06-02T08:00:00Z",
        "certificateVisibleToStudent": true
      }
    ],
    "pendingRequests": [ /* same shape as event pendingRequests */ ],
    "rejectedRequests": [ /* same shape as event rejectedRequests */ ]
  }
}
```

#### Enriched participant fields (course only)

| Field                          | Type      | Description                                                        |
|--------------------------------|-----------|--------------------------------------------------------------------|
| `completedModules`             | `number`  | Modules this student has marked complete                          |
| `totalModules`                 | `number`  | Total modules in the course                                       |
| `completedAll`                 | `boolean` | Whether they've completed every module                            |
| `certificateUrl`               | `string`  | The per-student certificate link the admin has set (or `null`)    |
| `certificateIssuedAt`          | `string`  | When the link was set (or `null`)                                 |
| `certificateVisibleToStudent`  | `boolean` | The **dual gate**: `completedAll` AND `certificateUrl` set — i.e. whether the student can actually see it |

> `courseInfo` carries `isPublished`/`isActive` instead of a `date`; `stats` adds `totalModules`. All three group shapes otherwise match the event detail.

#### Errors

| Status | `message`                   |
|--------|-----------------------------|
| `400`  | `Invalid course ID format.` |
| `404`  | `Course not found`          |

---

### 4. Set a Student's Certificate Link

| Property   | Details                                                          |
|------------|------------------------------------------------------------------|
| **Route**  | `PATCH /api/v1/dashboard/enrollments/:enrollmentId/certificate`  |
| **Status** | `200 OK`                                                         |

Sets (or clears) an individual student's course certificate link. Keyed on the enrollment id (from the participant list). The student sees it only once they've also completed all modules (dual gate — see [Courses](./course_docs.md)).

#### Path Parameters

| Parameter      | Type     | Description               |
|----------------|----------|---------------------------|
| `enrollmentId` | `string` | CUID of the enrollment    |

#### Request Payload

```json
{ "certificateUrl": "https://drive.google.com/..." }
```

| Field            | Type              | Description                                              |
|------------------|-------------------|----------------------------------------------------------|
| `certificateUrl` | `string` \| `null`| Valid `http(s)` URL to set, or `null` to clear           |

#### Response

```json
{
  "success": true,
  "message": "Certificate link updated",
  "data": {
    "id": "cuid-enrollment-id",
    "certificateUrl": "https://drive.google.com/...",
    "certificateIssuedAt": "2026-06-02T08:00:00Z"
  }
}
```

#### Errors

| Status | `message`                                                            | Cause                                   |
|--------|----------------------------------------------------------------------|-----------------------------------------|
| `400`  | `Invalid enrollment ID format.`                                      | Malformed id                            |
| `400`  | `certificateUrl must be a valid http(s) URL, or null to clear.`      | Bad value                               |
| `400`  | `Certificates apply to course enrollments only.`                     | Enrollment is for an event, not a course |
| `404`  | `Enrollment not found.`                                              | No enrollment with that id              |

---

### 5. Toggle Notification Status

| Property   | Details                                                          |
|------------|------------------------------------------------------------------|
| **Route**  | `PATCH /api/v1/dashboard/enrollments/:enrollmentId/notification` |
| **Status** | `200 OK`                                                         |

Marks whether the admin has **manually** sent the email and/or WhatsApp note for a given enrollment. Works for any enrollment in a resource detail (approved / pending / rejected), including free enrollees. Each flag is independent.

> **Keyed on enrollment id** (previously payment id). This is because the flags moved to the enrollment, and free enrollees have no payment to reference.

#### Path Parameters

| Parameter      | Type     | Description             |
|----------------|----------|-------------------------|
| `enrollmentId` | `string` | CUID of the enrollment  |

#### Request Payload

```json
{ "emailSent": true, "whatsappSent": false }
```

| Field          | Type      | Required | Description                                |
|----------------|-----------|----------|--------------------------------------------|
| `emailSent`    | `boolean` | One of   | Mark the email note as sent / not sent     |
| `whatsappSent` | `boolean` | One of   | Mark the WhatsApp note as sent / not sent  |

> At least one flag must be provided; each provided flag is updated, the other untouched. Setting `true` stamps its timestamp; `false` clears it.

#### Response

```json
{
  "success": true,
  "message": "Notification status updated",
  "data": {
    "id": "cuid-enrollment-id",
    "emailSent": true,
    "whatsappSent": false,
    "emailSentAt": "2026-05-23T09:15:00Z",
    "whatsappSentAt": null
  }
}
```

#### Errors

| Status | `message`                                  |
|--------|--------------------------------------------|
| `400`  | `Invalid enrollment ID format.`            |
| `400`  | `Provide emailSent and/or whatsappSent.`   |
| `400`  | `emailSent must be a boolean.`             |
| `400`  | `whatsappSent must be a boolean.`          |
| `404`  | `Enrollment not found.`                    |

---

## Notes on Retries & Counts

- `totalRevenue` / `totalEarnings` / `eventEarnings` / `courseEarnings` sum **`SUCCESS`** payments only.
- `participants` (and `approvedParticipants`) count **`APPROVED`** enrollments — **including free** enrollees.
- `pendingRequests` / `rejectedRequests` reflect **paid** attempts only (free enrollments are instantly approved and never pending/rejected).
- `rejectedRequests` excludes users who later re-paid successfully, and shows one row per rejected user.