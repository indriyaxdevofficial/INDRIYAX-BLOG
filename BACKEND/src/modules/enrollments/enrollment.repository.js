import { Prisma } from '@prisma/client';
import prisma from '../../config/prisma.config.js';
import { ConflictException } from '../../shared/exceptions/index.js';

const enrollmentWhereUnique = (userId, { eventId, courseId }) =>
  eventId
    ? { userId_eventId: { userId, eventId } }
    : { userId_courseId: { userId, courseId } };

export const enrollmentRepository = {
  findEventById: async (eventId) => {
    return prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true, isFree: true, isActive: true },
    });
  },

  findCourseById: async (courseId) => {
    return prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, isFree: true, isActive: true, isPublished: true },
    });
  },

  findEnrollment: async (userId, ids) => {
    return prisma.enrollment.findUnique({ where: enrollmentWhereUnique(userId, ids) });
  },

  // Create (or recycle a REJECTED) enrollment directly as APPROVED — no payment,
  // no review. Atomic + unique-constraint guarded against double-enroll races.
  createOrRetryFreeEnrollment: async (data) => {
    const ids = { eventId: data.eventId, courseId: data.courseId };
    const contact = {
      contactEmail: data.contactEmail,
      whatsappNumber: data.whatsappNumber,
    };

    try {
      return await prisma.$transaction(async (tx) => {
        const existing = await tx.enrollment.findUnique({
          where: enrollmentWhereUnique(data.userId, ids),
        });

        if (existing) {
          if (existing.status === 'APPROVED') {
            throw new ConflictException('You are already enrolled in this.');
          }
          if (existing.status === 'PENDING') {
            // A pending PAID attempt exists; don't silently override it.
            throw new ConflictException(
              'You have a pending enrollment for this. Please wait for it to be reviewed.'
            );
          }
          // REJECTED → recycle straight to APPROVED (free needs no review).
          return tx.enrollment.update({
            where: enrollmentWhereUnique(data.userId, ids),
            data: { status: 'APPROVED', ...contact },
          });
        }

        // First-time free enrollment — APPROVED immediately.
        return tx.enrollment.create({
          data: {
            userId: data.userId,
            eventId: data.eventId,
            courseId: data.courseId,
            status: 'APPROVED',
            ...contact,
          },
        });
      });
    } catch (err) {
      if (err instanceof ConflictException) throw err;
      // Concurrent first-time enroll hit the unique constraint.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('You are already enrolled in this.');
      }
      throw err;
    }
  },
};