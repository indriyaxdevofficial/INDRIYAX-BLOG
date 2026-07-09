import { paymentRepository } from './payment.repository.js';
import {
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '../../shared/exceptions/index.js';

const resolvePayableResource = async ({ eventId, courseId }) => {
  if (eventId) {
    const event = await paymentRepository.findEventById(eventId);
    if (!event || !event.isActive) {
      throw new NotFoundException('Event not found or is no longer active.');
    }
    return { kind: 'event', isFree: event.isFree, price: event.price, label: 'event' };
  }

  const course = await paymentRepository.findCourseById(courseId);
  if (!course || !course.isActive || !course.isPublished) {
    throw new NotFoundException('Course not found or is not available.');
  }
  return { kind: 'course', isFree: course.isFree, price: course.price, label: 'course' };
};

export const paymentService = {
  processNewPayment: async (userId, payload) => {
    const { eventId, courseId } = payload;

    const resource = await resolvePayableResource({ eventId, courseId });

    if (resource.isFree) {
      throw new BadRequestException(
        `This is a free ${resource.label}. No payment is required.`
      );
    }

    if (payload.amount < resource.price) {
      throw new BadRequestException(
        `The payment amount (${payload.amount}) is less than the required ${resource.label} price (${resource.price}).`
      );
    }

    const existing = await paymentRepository.findEnrollment(userId, { eventId, courseId });
    if (existing && existing.status === 'PENDING') {
      throw new ConflictException(
        `You already have a payment pending verification for this ${resource.label}.`
      );
    }
    if (existing && existing.status === 'APPROVED') {
      throw new ConflictException(`You are already enrolled in this ${resource.label}.`);
    }

    return paymentRepository.createOrRetryPaymentAndEnrollment({
      userId,
      eventId: eventId ?? null,
      courseId: courseId ?? null,
      amount: payload.amount,
      utr: payload.utr,
      screenshotUrl: payload.screenshotUrl,
      contactEmail: payload.contactEmail,
      whatsappNumber: payload.whatsappNumber,
    });
  },

  reviewPendingPayment: async (paymentId, adminId, payload) => {
    const payment = await paymentRepository.findPaymentById(paymentId);
    if (!payment) {
      throw new NotFoundException('Payment record not found.');
    }
    if (payment.status !== 'PENDING') {
      throw new ConflictException(
        `This payment has already been processed (current status: ${payment.status}).`
      );
    }

    const newEnrollmentStatus = payload.status === 'SUCCESS' ? 'APPROVED' : 'REJECTED';

    const result = await paymentRepository.reviewPaymentTransition({
      paymentId,
      userId: payment.userId,
      eventId: payment.eventId,
      courseId: payment.courseId,
      status: payload.status,
      enrollmentStatus: newEnrollmentStatus,
      adminId,
      rejectionReason: payload.status === 'REJECTED' ? payload.rejectionReason : null,
    });

    if (result === null) {
      throw new ConflictException(
        'This payment was just processed by another request. Please refresh.'
      );
    }

    return result;
  },
};