# Enrollments Module

> All responses follow the [Standard Response Envelope](./Standard_Response_Envelope.md). Possible error codes: `400`, `401`, `404`, `409`, `429`, `500`.

Enrollment into an event or course happens through **one of two paths**, depending on whether the resource is free or paid:

| Resource is… | Path                                            | Result                                  |
|--------------|-------------------------------------------------|-----------------------------------------|
| **Free**     | `POST /api/v1/enrollments/free` (this module)   | Enrollment created **instantly** as `APPROVED` — no payment, no admin review |
| **Paid**     | `POST /api/v1/payments` (see [Payments](./payments_docs.md)) | `PENDING` payment + enrollment, awaiting admin verification |

Both paths capture the user's **contact email and WhatsApp number** (mandatory), stored on the enrollment for manual notification.

> There is no "free payment." A free enrollment involves **no payment record at all** — no UTR, no screenshot, no amount, no verification. The user simply enrolls and gains access immediately.

The frontend chooses the path from the resource's `isFree` flag: `isFree: true` → call the free endpoint below; `isFree: false` → go to the payment flow.

---

## Endpoints

### 1. Free Enrollment

| Property       | Details                             |
|----------------|-------------------------------------|
| **Route**      | `POST /api/v1/enrollments/free`     |
| **Access**     | Private (Logged In)                 |
| **Status**     | `201 Created`                       |
| **Rate limit** | 20 requests / minute / user         |

Creates an `APPROVED` enrollment directly for a **free** event or course. No payment, no admin review — access is immediate.

#### Request Payload

```json
{
  "courseId": "cuid-of-course",
  "contactEmail": "user@example.com",
  "whatsappNumber": "9876543210"
}
```

> For a free **event**, send `eventId` instead of `courseId`.

#### Payload Fields

| Field            | Type     | Required | Rules                                                                              |
|------------------|----------|----------|------------------------------------------------------------------------------------|
| `eventId`        | `string` | One of   | CUID of the event. **Exactly one** of `eventId` / `courseId` must be provided      |
| `courseId`       | `string` | One of   | CUID of the course. **Exactly one** of `eventId` / `courseId` must be provided     |
| `contactEmail`   | `string` | Yes      | Valid email. Stored lowercased. Used for manual notification                       |
| `whatsappNumber` | `string` | Yes      | Valid 10-digit Indian mobile (optional `+91` prefix, normalized to 10 digits)      |

> **`contactEmail` and `whatsappNumber` are mandatory** — same as paid enrollment. Free enrollees are contacted the same way.
>
> **Exactly one of `eventId` / `courseId`** — sending both, or neither, returns `400` (`Provide exactly one of eventId or courseId.`).
>
> **Unknown fields are rejected** with `400`.

#### Business Validation Rules

| Rule                                      | Failure          | Code  | `message`                                                        |
|-------------------------------------------|------------------|-------|------------------------------------------------------------------|
| Event must exist and be active            | —                | `404` | `Event not found or is no longer active.`                        |
| Course must exist, be active & published  | —                | `404` | `Course not found or is not available.`                          |
| Resource must actually be **free**        | `isFree: false`  | `400` | `This is a paid event/course. Please complete payment to enroll.` |

> A **paid** resource cannot be enrolled through this endpoint — it returns `400` directing the user to the payment flow. This prevents bypassing payment.

#### Enrollment State Rules

| Current enrollment | Behavior                                                                          |
|--------------------|-----------------------------------------------------------------------------------|
| _none_             | New enrollment created as `APPROVED` → `201`                                       |
| `REJECTED`         | Recycled straight to `APPROVED` (free needs no review) → `201`                     |
| `APPROVED`         | Blocked → `409` `You are already enrolled in this.`                                |
| `PENDING`          | Blocked → `409` (a paid attempt is mid-review; free enrollment won't override it)  |

#### Response

```json
{
  "success": true,
  "message": "Enrolled successfully.",
  "data": {
    "id": "cuid-enrollment-id",
    "userId": "uuid-user-id",
    "courseId": "cuid-of-course",
    "eventId": null,
    "status": "APPROVED",
    "contactEmail": "user@example.com",
    "whatsappNumber": "9876543210",
    "createdAt": "2026-05-22T10:00:00Z",
    "updatedAt": "2026-05-22T10:00:00Z"
  }
}
```

> The enrollment is `APPROVED` immediately — the user can access the course lectures (or event details) right away.

---

## Enrollment Statuses (shared)

Regardless of path, an enrollment carries one of:

| Status     | Meaning                                          |
|------------|--------------------------------------------------|
| `PENDING`  | Paid enrollment awaiting admin verification (free enrollments are never PENDING) |
| `APPROVED` | Active — user has access                          |
| `REJECTED` | Paid enrollment rejected by admin                 |

## Contact Info & Notification (shared)

`contactEmail`, `whatsappNumber`, and the manual-notification flags (`emailSent`, `whatsappSent`) live **on the enrollment** — for both free and paid. The admin views and manages these per resource in the [Dashboard](./dashboard_docs.md); the notification toggle is keyed on the **enrollment id**.