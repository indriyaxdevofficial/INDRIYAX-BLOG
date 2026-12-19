import { Prisma } from '@prisma/client';
import prisma from '../../config/prisma.config.js';

const enrollmentKey = (userId, { eventId, courseId }) =>
  eventId
    ? { userId_eventId: { userId, eventId } }
    : { userId_courseId: { userId, courseId } };

export const paymentRepository = {
  findEventById: (id) => prisma.event.findUnique({ where: { id } }),
  findCourseById: (id) => prisma.course.findUnique({ where: { id } }),

  findEnrollment: (userId, resource) =>
    prisma.enrollment.findUnique({ where: enrollmentKey(userId, resource) }),

  findCheckout: (checkoutKey) => prisma.payment.findUnique({ where: { checkoutKey } }),

  findByOrder: (razorpayOrderId) => prisma.payment.findUnique({ where: { razorpayOrderId } }),

  findOwnedCheckout: (id, userId) => prisma.payment.findFirst({
    where: { id, userId, razorpayOrderId: { not: null } },
    select: { status: true },
  }),

  saveCheckout: async (data) => {
    try {
      return await prisma.payment.create({ data });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        // Concurrent requests may create unused gateway orders, but only the
        // order persisted under this unique checkout key is ever exposed.
        const existing = await paymentRepository.findCheckout(data.checkoutKey);
        if (existing) return existing;
      }
      throw error;
    }
  },

  confirmCapture: (payment, razorpayPaymentId) => prisma.$transaction(async (tx) => {
    const updated = await tx.payment.updateMany({
      where: { id: payment.id, status: 'PENDING' },
      data: { status: 'SUCCESS', razorpayPaymentId },
    });

    // Already processed: duplicate delivery must not change the enrollment.
    if (updated.count === 0) return;

    const { userId, eventId, courseId, checkoutEmail, checkoutPhone } = payment;
    const contact = { contactEmail: checkoutEmail, whatsappNumber: checkoutPhone };
    await tx.enrollment.upsert({
      where: enrollmentKey(userId, payment),
      create: { userId, eventId, courseId, status: 'APPROVED', ...contact },
      update: { status: 'APPROVED', ...contact },
    });
  }),
};
