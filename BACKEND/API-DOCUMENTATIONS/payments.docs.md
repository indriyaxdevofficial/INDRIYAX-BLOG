# Payments API

## POST /api/v1/payments

Authenticated. Starts or resumes a Razorpay order. Submit exactly one of `eventId` or `courseId` plus `contactEmail` and `whatsappNumber`. Do not send an amount, UTR, or screenshot.

Example request:

```json
{
  "courseId": "clp1234567890abcdefghijkl",
  "contactEmail": "student@example.com",
  "whatsappNumber": "9876543210"
}
```

The success envelope's `data` contains the local payment `id`, Razorpay `keyId` and `orderId`, `amount` in paise, `currency` (INR), stored enrollment contact details, and `awaitingConfirmation`. If awaiting confirmation, poll the status endpoint instead of opening checkout. Repeat attempts for the same user and resource reuse the saved order.

## GET /api/v1/payments/:id

Authenticated and owner-only. Returns `{ "success": true, "data": { "status": "PENDING" } }` while waiting for capture, or `SUCCESS` after the enrollment transaction commits.

## POST /api/v1/payments/webhook

For Razorpay, not browser clients. Requires the `X-Razorpay-Signature` header and the original JSON body. Only `payment.captured` can change local payment or enrollment status. Successful processing, repeat deliveries, and irrelevant events return HTTP 204.

The manual review endpoint has been removed. See [Rollout](./payment_flow.docs.md#rollout).
