import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';

const secret = 'webhook-test-secret';
Object.assign(process.env, {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
  DIRECT_URL: 'postgresql://test:test@localhost:5432/test',
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'test-key',
  SUPABASE_JWT_SECRET: 'test-jwt-secret',
  FRONTEND_URL: 'http://localhost:3000',
  RAZORPAY_WEBHOOK_SECRET: secret,
  RAZORPAY_KEY_ID: 'rzp_test_example',
  RAZORPAY_KEY_SECRET: 'api-test-secret',
});

const { default: app } = await import('../src/app.js');
const { paymentRepository } = await import('../src/modules/payments/payment.repository.js');

test('the webhook verifies original bytes and confirms only matching captures', async (context) => {
  const payment = { id: 'local-payment', amount: 499 };
  const findOrder = context.mock.method(paymentRepository, 'findByOrder', async (id) =>
    id === 'order_known' ? payment : null);
  const confirm = context.mock.method(paymentRepository, 'confirmCapture', async () => {});
  const server = app.listen(0, '127.0.0.1');
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  await once(server, 'listening');

  const post = (body, signature = createHmac('sha256', secret).update(body).digest('hex')) =>
    fetch(`http://127.0.0.1:${server.address().port}/api/v1/payments/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Razorpay-Signature': signature },
      body,
    });

  const capture = (overrides = {}, event = 'payment.captured') => JSON.stringify({
    event,
    payload: { payment: { entity: {
      id: 'pay_captured', order_id: 'order_known', status: 'captured', amount: 49900,
      currency: 'INR', ...overrides,
    } } },
  }, null, 2);

  assert.equal((await post(capture(), '0'.repeat(64))).status, 401);
  assert.equal((await post(capture({}, 'payment.failed'))).status, 204);
  assert.equal(findOrder.mock.callCount(), 0);

  assert.equal((await post(capture({ order_id: 'order_unrelated' }))).status, 204);
  assert.equal((await post(capture({ amount: 100 }))).status, 400);
  assert.equal((await post(capture({ currency: 'USD' }))).status, 400);
  assert.equal(confirm.mock.callCount(), 0);

  assert.equal((await post(capture())).status, 204);
  assert.deepEqual(confirm.mock.calls[0].arguments, [payment, 'pay_captured']);
});

test('checkout uses the catalog price and resumes the saved Razorpay order', async (context) => {
  const { paymentService } = await import('../src/modules/payments/payment.service.js');
  const { createPaymentSchema } = await import('../src/modules/payments/payment.validator.js');
  const courseId = 'clp1234567890abcdefghijkl';
  const payload = { courseId, contactEmail: 'student@example.com', whatsappNumber: '9876543210' };
  assert.equal(createPaymentSchema.safeParse({ body: { ...payload, amount: 1 } }).success, false);

  let saved;
  context.mock.method(paymentRepository, 'findCourseById', async () => ({
    id: courseId, isPublished: true, isActive: true, isFree: false, price: 499,
  }));
  context.mock.method(paymentRepository, 'findEnrollment', async () => null);
  context.mock.method(paymentRepository, 'findCheckout', async () => saved);
  context.mock.method(paymentRepository, 'saveCheckout', async (data) => {
    saved = { ...data, status: 'PENDING', id: 'local-payment' };
    return saved;
  });
  const gateway = context.mock.method(globalThis, 'fetch', async (_url, options) => {
    if (options.method === 'POST') {
      const body = JSON.parse(options.body);
      assert.equal(body.amount, 49900);
      assert.equal(body.currency, 'INR');
      return Response.json({ id: 'order_known', amount: 49900, currency: 'INR' });
    }
    return Response.json({ id: 'order_known', status: 'paid' });
  });

  const checkout = await paymentService.startCheckout('student', payload);
  assert.equal(checkout.orderId, 'order_known');
  assert.equal(checkout.amount, 49900);
  assert.equal(checkout.awaitingConfirmation, false);

  const resumed = await paymentService.startCheckout('student', payload);
  assert.equal(resumed.id, checkout.id);
  assert.equal(resumed.orderId, checkout.orderId);
  assert.equal(resumed.awaitingConfirmation, true);
  assert.equal(saved.status, 'PENDING');
  assert.equal(gateway.mock.calls.filter(({ arguments: [, options] }) => options.method === 'POST').length, 1);
});
