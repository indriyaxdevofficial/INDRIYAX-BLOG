import { createHmac, timingSafeEqual } from 'node:crypto';
import { config } from '../../config/env.config.js';
import { AppError, UnauthorizedException } from '../../shared/exceptions/index.js';

export const currency = 'INR';

export function requireCheckoutConfig() {
  if (!config.razorpay.keyId || !config.razorpay.keySecret || !config.razorpay.webhookSecret) {
    throw new AppError('Online checkout is temporarily unavailable.', 503);
  }
}

async function requestOrder(path, options) {
  const { keyId, keySecret } = config.razorpay;
  const authorization = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  try {
    const response = await fetch(`https://api.razorpay.com/v1/orders${path}`, {
      ...options,
      headers: { Authorization: `Basic ${authorization}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error(`Razorpay HTTP ${response.status}`);
    return await response.json();
  } catch {
    throw new AppError('Could not reach Razorpay. Please try again shortly.', 502);
  }
}

export function createOrder(amount, receipt) {
  return requestOrder('', {
    method: 'POST',
    body: JSON.stringify({ amount, currency, receipt }),
  });
}

export function getOrder(orderId) {
  return requestOrder(`/${encodeURIComponent(orderId)}`);
}

export function verifyWebhookSignature(rawBody, signature) {
  const secret = config.razorpay.webhookSecret;
  if (!secret) throw new AppError('Razorpay webhook is not configured.', 503);
  if (!Buffer.isBuffer(rawBody) || !/^[a-f0-9]{64}$/i.test(signature ?? '')) {
    throw new UnauthorizedException('Invalid Razorpay signature.');
  }

  const expected = createHmac('sha256', secret).update(rawBody).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, 'hex'))) {
    throw new UnauthorizedException('Invalid Razorpay signature.');
  }
}
