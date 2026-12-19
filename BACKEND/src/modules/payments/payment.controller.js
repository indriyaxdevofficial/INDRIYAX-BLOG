import { catchAsync } from '../../shared/utils/catchAsync.js';
import { paymentService } from './payment.service.js';

export const createPayment = catchAsync(async (req, res) => {
  const data = await paymentService.startCheckout(req.user.id, req.body);
  res.status(200).json({ success: true, data });
});

export const getPaymentStatus = catchAsync(async (req, res) => {
  const data = await paymentService.getStatus(req.params.id, req.user.id);
  res.set('Cache-Control', 'no-store').json({ success: true, data });
});

export const razorpayWebhook = catchAsync(async (req, res) => {
  await paymentService.processWebhook(req.body, req.get('X-Razorpay-Signature'));
  res.sendStatus(204);
});
