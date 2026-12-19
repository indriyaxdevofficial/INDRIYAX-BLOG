# Razorpay payment flow

Paid courses and events use Razorpay Standard Checkout. Free enrollments are unchanged.

1. The signed-in student enters their enrollment contact details and requests checkout. The API uses the price in the database, converts INR to paise, and creates or resumes an order.
2. Razorpay handles payment. Closing checkout or a failed attempt does not grant enrollment or cancel the order; checkout can be reopened against the same order.
3. The backend verifies the `X-Razorpay-Signature` header against the raw body and checks the captured payment's order, amount, and currency. It marks the payment successful and approves enrollment in one transaction. Repeated webhook deliveries do not change an already confirmed enrollment.
4. The browser checks the authenticated status endpoint. A browser callback or a paid order fetched from Razorpay is not sufficient to grant access; confirmation is webhook-only.

## Rollout

1. Before retiring the old app, reconcile pending manual payments against actual receipts using the old admin UI. The new app preserves existing payments and approved enrollments, and shows unresolved manual payments in the admin dashboard without review buttons. Unresolved users must not pay again until support reconciles the old payment. If already cut over, reconcile the legacy payment and matching enrollment together using your existing audited database operations; do not mark either successful based solely on an uploaded screenshot.
2. Apply the additive Prisma schema with the repository's `npm run prisma:push` from the backend against the intended database, then regenerate the Prisma client (`npm run prisma:generate` or the backend build). Review the database target first; use a separate database for test mode. No data reset or destructive schema change is needed.
3. Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` on the backend. The webhook secret is the value you set when creating the webhook, not the Razorpay API key secret.
4. In Razorpay, enable automatic capture and configure a webhook for `payment.captured` at `https://<backend-host>/api/v1/payments/webhook`. Use the matching test or live dashboard mode and credentials. Deploy the frontend with its normal backend URL.
5. In test mode, complete a paid course and a paid event checkout. Confirm enrollment appears only after webhook delivery. Check that a failed attempt can retry, and resend a successful webhook to confirm the enrollment is not duplicated.

An existing checkout keeps its original order amount. New checkouts use the current catalog price. Refunds remain a Razorpay dashboard operation; this flow does not automatically revoke enrollment on refund.

See [Payments API](./payments.docs.md).
