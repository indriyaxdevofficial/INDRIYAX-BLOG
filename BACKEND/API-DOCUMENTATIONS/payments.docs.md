# Payments & Enrollments Module

> All responses follow the [Standard Response Envelope](./Standard_Response_Envelope.md). Possible error codes: `400`, `401`, `403`, `404`, `409`, `429`, `500`.

This module handles the **paid** enrollment path — a manual UPI payment + verification flow, shared by **both Events and Courses**. Free enrollment is separate and instant; see [Enrollments](./enrollment_docs.md).

> **Contact info now lives on the enrollment.** `contactEmail` and `whatsappNumber` are still collected here, but they are stored on the **enrollment record**, not the payment (so free and paid enrollments carry contact info uniformly). The payment row no longer holds them.

---

## Endpoints

### 1. Submit Manual Payment

| Property       | Details                       |
|----------------|-------------------------------|
| **Route**      | `POST /api/v1/payments`       |
| **Access**     | Private (Logged In)           |
| **Status**     | `201 Created`                 |
| **Rate limit** | 10 requests / minute / user   |

Creates a `PENDING` payment **and** a `PENDING` enrollment **atomically**. Targets an event or course via `eventId` / `courseId`.

#### Request Payload

```json
{
  "eventId": "cuid-of-event",
  "amount": 500,
  "utr": "ABCD12345678",
  "screenshotUrl": "https://...",
  "contactEmail": "user@example.com",
  "whatsappNumber": "9876543210"
}
```

> For a **course** payment, send `courseId` instead of `eventId`.

#### Payload Fields

| Field            | Type     | Required | Rules                                                                              |
|------------------|----------|----------|------------------------------------------------------------------------------------|
| `eventId`        | `string` | One of   | CUID of the event. **Exactly one** of `eventId` / `courseId`                        |
| `courseId`       | `string` | One of   | CUID of the course. **Exactly one** of `eventId` / `courseId`                       |
| `amount`         | `number` | Yes      | Integer; must be **≥** the resource `price`                                         |
| `utr`            | `string` | Yes      | 12–22 alphanumeric chars. Normalized to uppercase; **globally unique**              |
| `screenshotUrl`  | `string` | Yes      | Valid URL of the payment screenshot                                                |
| `contactEmail`   | `string` | Yes      | Valid email. Stored (lowercased) **on the enrollment** for manual notification      |
| `whatsappNumber` | `string` | Yes      | Valid 10-digit Indian mobile (optional `+91`, normalized). Stored on the enrollment |

> `contactEmail` / `whatsappNumber` are mandatory. Exactly one of `eventId` / `courseId` (both/neither → `400`). Unknown fields rejected.

#### Business Validation Rules

| Rule                              | Failure              | Code  | `message`                                                                |
|-----------------------------------|----------------------|-------|--------------------------------------------------------------------------|
| Event must exist and be active    | —                    | `404` | `Event not found or is no longer active.`                                |
| Course must exist, active & published | —                | `404` | `Course not found or is not available.`                                  |
| Resource must be paid             | `isFree: true`       | `400` | `This is a free event/course. No payment is required.`                   |
| No underpaying                    | `amount < price`     | `400` | `The payment amount (X) is less than the required event/course price (Y).` |
| UTR must be unused                | reused UTR           | `409` | `This UTR / transaction reference has already been used.`                |

> A **free** resource is rejected here (`400`) — use the [free enrollment](./enrollment_docs.md) endpoint instead. Overpayment (`amount > price`) is accepted; the admin verifies the figure.

#### Enrollment State Rules (Duplicate Handling & Retry)

| Current enrollment | Behavior                                                                        |
|--------------------|---------------------------------------------------------------------------------|
| _none_             | New payment + enrollment created → `201`                                         |
| `REJECTED`         | **Retry** — enrollment reset to `PENDING`, contact info refreshed, new payment → `201` |
| `PENDING`          | Blocked → `409` `You already have a payment pending verification for this event/course.` |
| `APPROVED`         | Blocked → `409` `You are already enrolled in this event/course.`                |

> Each retry creates a **new** payment row; the previous `REJECTED` payment is kept for audit history.

#### Response

```json
{
  "success": true,
  "message": "Payment submitted successfully. Your enrollment is pending admin verification.",
  "data": {
    "payment": { "id": "cuid", "status": "PENDING", "amount": 500, "utr": "ABCD12345678", "...": "..." },
    "enrollment": { "id": "cuid", "status": "PENDING", "contactEmail": "user@example.com", "whatsappNumber": "9876543210", "...": "..." },
    "retried": false
  }
}
```

| Field        | Type      | Description                                                          |
|--------------|-----------|----------------------------------------------------------------------|
| `payment`    | `object`  | The payment record (amount, utr, screenshot, status — **no contact fields**) |
| `enrollment` | `object`  | The enrollment record (**carries `contactEmail` / `whatsappNumber`**) |
| `retried`    | `boolean` | `true` if this was a resubmission after a prior rejection            |

#### Statuses

| Status     | Applies to            | Meaning                              |
|------------|-----------------------|--------------------------------------|
| `PENDING`  | Payment & Enrollment  | Submitted, awaiting admin review     |
| `SUCCESS`  | Payment               | Verified and approved                |
| `REJECTED` | Payment & Enrollment  | Rejected by admin                    |
| `APPROVED` | Enrollment            | Activated after payment success      |

---

### 2. Review Pending Payment

| Property   | Details                              |
|------------|--------------------------------------|
| **Route**  | `PATCH /api/v1/payments/:id/review`  |
| **Access** | Private (`ADMIN` only)               |
| **Status** | `200 OK`                             |

Approves or rejects a `PENDING` payment and updates its enrollment **atomically**, with a DB-level guard so a non-`PENDING` payment can't be re-processed. Works for event and course payments.

#### Path Parameters

| Parameter | Type     | Description         |
|-----------|----------|---------------------|
| `id`      | `string` | CUID of the payment |

#### Request Payload

```json
{ "status": "SUCCESS", "rejectionReason": "" }
```

#### Payload Fields

| Field             | Type     | Required        | Rules                                                              |
|-------------------|----------|-----------------|-------------------------------------------------------------------|
| `status`          | `string` | Yes             | `SUCCESS` or `REJECTED`                                            |
| `rejectionReason` | `string` | If `REJECTED`   | 5–500 chars. Required when `status=REJECTED`; ignored otherwise    |

#### Transition Logic

| `status` sent | Payment becomes | Enrollment becomes |
|---------------|-----------------|--------------------|
| `SUCCESS`     | `SUCCESS`       | `APPROVED`         |
| `REJECTED`    | `REJECTED`      | `REJECTED`         |

Records `reviewedById` and `reviewedAt`.

#### Errors

| Status | `message`                                                                  |
|--------|----------------------------------------------------------------------------|
| `404`  | `Payment record not found.`                                                |
| `409`  | `This payment has already been processed (current status: X).`             |
| `409`  | `This payment was just processed by another request. Please refresh.`       |

#### Response

```json
{
  "success": true,
  "message": "Payment has been marked as SUCCESS. Enrollment is now APPROVED.",
  "data": {
    "payment": {
      "id": "cuid", "status": "SUCCESS", "reviewedById": "admin-uuid",
      "reviewedAt": "2026-05-23T09:00:00Z",
      "user": { "email": "user@example.com", "fullName": "John Doe" },
      "event": { "title": "React Summit" },
      "course": null
    },
    "enrollment": { "id": "cuid", "status": "APPROVED", "...": "..." }
  }
}
```

> The included `event` / `course` reflects whichever the payment targeted; the other is `null`.