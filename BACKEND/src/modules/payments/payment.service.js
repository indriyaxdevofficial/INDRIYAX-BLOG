import { randomUUID } from 'node:crypto';
import { config } from '../../config/env.config.js';
import { paymentRepository } from './payment.repository.js';
import { createOrder, currency, getOrder, requireCheckoutConfig, verifyWebhookSignature } from './razorpay.js';
import { AppError, BadRequestException, ConflictException, NotFoundException } from '../../shared/exceptions/index.js';

async function resolvePayableResource({ eventId, courseId }) {
  const resource = eventId
    ? await paymentRepository.findEventById(eventId)
    : await paymentRepository.findCourseById(courseId);
  if (!resource?.isActive || (!eventId && !resource.isPublished)) {
    throw new NotFoundException('This event or course is not available.');
  }
  if (resource.isFree || resource.price <= 0) {
    throw new BadRequestException('This event or course does not require payment.');
  }
  return resource;
}

export const paymentService = {
  startCheckout: async (userId, payload) => {
    requireCheckoutConfig();
    const { eventId, courseId, contactEmail, whatsappNumber } = payload;
    const resource = await resolvePayableResource(payload);
    const enrollment = await paymentRepository.findEnrollment(userId, payload);
    if (enrollment?.status === 'APPROVED') {
      throw new ConflictException('You are already enrolled.');
    }
    if (enrollment?.status === 'PENDING') {
      throw new ConflictException('A previous manual payment is unresolved. Contact support before paying again.');
    }

    const checkoutKey = `${userId}:${eventId ? 'event' : 'course'}:${resource.id}`;
    let payment = await paymentRepository.findCheckout(checkoutKey);
    let awaitingConfirmation = false;
    if (payment) {
      awaitingConfirmation = payment.status === 'SUCCESS' ||
        (await getOrder(payment.razorpayOrderId)).status === 'paid';
    } else {
      const amount = resource.price * 100;
      const order = await createOrder(amount, randomUUID());
      if (!order.id || order.amount !== amount || order.currency !== currency) {
        throw new AppError('Razorpay returned an invalid order.', 502);
      }
      payment = await paymentRepository.saveCheckout({
        checkoutKey, userId, eventId, courseId, amount: resource.price,
        razorpayOrderId: order.id, checkoutEmail: contactEmail, checkoutPhone: whatsappNumber,
      });
      awaitingConfirmation = payment.status === 'SUCCESS' ||
        (payment.razorpayOrderId !== order.id && (await getOrder(payment.razorpayOrderId)).status === 'paid');
    }

    return {
      id: payment.id,
      awaitingConfirmation,
      keyId: config.razorpay.keyId,
      orderId: payment.razorpayOrderId,
      amount: payment.amount * 100,
      currency,
      contactEmail: payment.checkoutEmail,
      whatsappNumber: payment.checkoutPhone,
    };
  },

  getStatus: async (id, userId) => {
    const payment = await paymentRepository.findOwnedCheckout(id, userId);
    if (!payment) throw new NotFoundException('Payment not found.');
    return payment;
  },

  processWebhook: async (rawBody, signature) => {
    verifyWebhookSignature(rawBody, signature);
    let body;
    try {
      body = JSON.parse(rawBody.toString('utf8'));
    } catch {
      throw new BadRequestException('Invalid webhook JSON.');
    }
    // Failed attempts do not invalidate an order: a later attempt can succeed.
    if (body?.event !== 'payment.captured') return;

    const capture = body.payload?.payment?.entity;
    if (!capture?.id || !capture.order_id || capture.status !== 'captured') {
      throw new BadRequestException('Invalid Razorpay capture.');
    }
    const payment = await paymentRepository.findByOrder(capture.order_id);
    if (!payment) return; // The account can also deliver events for unrelated orders.
    if (capture.amount !== payment.amount * 100 || capture.currency !== currency) {
      throw new BadRequestException('Razorpay capture does not match the order amount or currency.');
    }
    await paymentRepository.confirmCapture(payment, capture.id);
  },
};
