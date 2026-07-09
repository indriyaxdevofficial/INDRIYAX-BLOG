import { Prisma } from '@prisma/client';
import prisma from '../../config/prisma.config.js';
import { ConflictException } from '../../shared/exceptions/index.js';

const enrollmentWhereUnique = (userId, { eventId, courseId }) =>
  eventId
    ? { userId_eventId: { userId, eventId } }
    : { userId_courseId: { userId, courseId } };

export const paymentRepository = {
  findEventById: async (eventId) => {
    return prisma.event.findUnique({ where: { id: eventId } });
  },

  findCourseById: async (courseId) => {
    return prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, isFree: true, price: true, isActive: true, isPublished: true },
    });
  },

  findEnrollment: async (userId, ids) => {
    return prisma.enrollment.findUnique({
      where: enrollmentWhereUnique(userId, ids),
    });
  },

  findPaymentById: async (paymentId) => {
    return prisma.payment.findUnique({ where: { id: paymentId } });
  },

  createOrRetryPaymentAndEnrollment: async (data) => {
    const ids = { eventId: data.eventId, courseId: data.courseId };

    // Payment row: NO contact fields anymore (they live on the enrollment).
    const paymentData = {
      userId: data.userId,
      eventId: data.eventId,
      courseId: data.courseId,
      amount: data.amount,
      utr: data.utr,
      screenshotUrl: data.screenshotUrl,
      status: 'PENDING',
    };

    // Contact fields go on the enrollment.
    const enrollmentContact = {
      contactEmail: data.contactEmail,
      whatsappNumber: data.whatsappNumber,
    };

    try {
      return await prisma.$transaction(async (tx) => {
        const existing = await tx.enrollment.findUnique({
          where: enrollmentWhereUnique(data.userId, ids),
        });

        if (existing) {
          if (existing.status === 'PENDING') {
            throw new ConflictException(
              'You already have a payment pending verification for this.'
            );
          }
          if (existing.status === 'APPROVED') {
            throw new ConflictException('You are already enrolled in this.');
          }
          // REJECTED → recycle enrollment to PENDING, refresh contact info, new payment.
          const enrollment = await tx.enrollment.update({
            where: enrollmentWhereUnique(data.userId, ids),
            data: { status: 'PENDING', ...enrollmentContact },
          });
          const payment = await tx.payment.create({ data: paymentData });
          return { payment, enrollment, retried: true };
        }

        // First-time submission.
        const payment = await tx.payment.create({ data: paymentData });
        const enrollment = await tx.enrollment.create({
          data: {
            userId: data.userId,
            eventId: data.eventId,
            courseId: data.courseId,
            status: 'PENDING',
            ...enrollmentContact,
          },
        });
        return { payment, enrollment, retried: false };
      });
    } catch (err) {
      if (err instanceof ConflictException) throw err;

      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        const target = err.meta?.target;
        const fields = Array.isArray(target) ? target.join(',') : String(target || '');
        if (fields.includes('utr')) {
          throw new ConflictException(
            'This UTR / transaction reference has already been used.'
          );
        }
        throw new ConflictException('A payment for this is already being processed.');
      }
      throw err;
    }
  },

  reviewPaymentTransition: async (data) => {
    const ids = { eventId: data.eventId, courseId: data.courseId };

    return prisma.$transaction(async (tx) => {
      const updated = await tx.payment.updateMany({
        where: { id: data.paymentId, status: 'PENDING' },
        data: {
          status: data.status,
          reviewedById: data.adminId,
          reviewedAt: new Date(),
          rejectionReason: data.rejectionReason,
        },
      });

      if (updated.count === 0) return null;

      await tx.enrollment.update({
        where: enrollmentWhereUnique(data.userId, ids),
        data: { status: data.enrollmentStatus },
      });

      const payment = await tx.payment.findUnique({
        where: { id: data.paymentId },
        include: {
          user: { select: { email: true, fullName: true } },
          event: { select: { title: true } },
          course: { select: { title: true } },
        },
      });
      const enrollment = await tx.enrollment.findUnique({
        where: enrollmentWhereUnique(data.userId, ids),
      });

      return { payment, enrollment };
    });
  },
};