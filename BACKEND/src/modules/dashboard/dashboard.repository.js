import prisma from '../../config/prisma.config.js';

export const dashboardRepository = {
  // 1. High-level totals — includes courses and revenue split across both.
  getTotals: async () => {
    const [
      totalUsers, totalEvents, totalCourses, totalEnrollments,
      earningsAgg, eventEarningsAgg, courseEarningsAgg,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.event.count(),
      prisma.course.count(),
      prisma.enrollment.count({ where: { status: 'APPROVED' } }),
      prisma.payment.aggregate({ _sum: { amount: true }, where: { status: 'SUCCESS' } }),
      prisma.payment.aggregate({
        _sum: { amount: true },
        where: { status: 'SUCCESS', eventId: { not: null } },
      }),
      prisma.payment.aggregate({
        _sum: { amount: true },
        where: { status: 'SUCCESS', courseId: { not: null } },
      }),
    ]);

    return {
      users: totalUsers,
      events: totalEvents,
      courses: totalCourses,
      enrollments: totalEnrollments,
      earnings: earningsAgg._sum.amount || 0,
      eventEarnings: eventEarningsAgg._sum.amount || 0,
      courseEarnings: courseEarningsAgg._sum.amount || 0,
    };
  },

  // 2. Monthly engagement — all APPROVED enrollments (event + course) in window.
  getApprovedEnrollmentsSince: async (sinceDate) => {
    return prisma.enrollment.findMany({
      where: { status: 'APPROVED', createdAt: { gte: sinceDate } },
      select: { createdAt: true },
    });
  },

  // 3a. Single-EVENT info + revenue + status breakdown.
  getEventDetailsWithStats: async (eventId) => {
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true, title: true, isFree: true, price: true, date: true, isActive: true },
    });
    if (!event) return null;

    const [earningsAgg, statusCounts] = await Promise.all([
      prisma.payment.aggregate({ _sum: { amount: true }, where: { eventId, status: 'SUCCESS' } }),
      prisma.enrollment.groupBy({ by: ['status'], where: { eventId }, _count: { id: true } }),
    ]);
    return { event, earningsAgg, statusCounts };
  },

  // 3b. Single-COURSE info + revenue + status breakdown.
  getCourseDetailsWithStats: async (courseId) => {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, title: true, isFree: true, price: true, isPublished: true, isActive: true },
    });
    if (!course) return null;

    const [earningsAgg, statusCounts, moduleCount] = await Promise.all([
      prisma.payment.aggregate({ _sum: { amount: true }, where: { courseId, status: 'SUCCESS' } }),
      prisma.enrollment.groupBy({ by: ['status'], where: { courseId }, _count: { id: true } }),
      prisma.module.count({ where: { courseId } }),
    ]);
    return { course, earningsAgg, statusCounts, moduleCount };
  },

  // 4a. Approved EVENT enrollments — contact + notify flags now ON THE ENROLLMENT.
  getEventApprovedEnrollments: async (eventId) => {
    return prisma.enrollment.findMany({
      where: { eventId, status: 'APPROVED' },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true, updatedAt: true,
        contactEmail: true, whatsappNumber: true, emailSent: true, whatsappSent: true,
        user: { select: { id: true, fullName: true, email: true, imageUrl: true } },
      },
    });
  },

  // 4b. Approved COURSE enrollments — plus certificate + per-user completed-module count.
  getCourseApprovedEnrollments: async (courseId) => {
    return prisma.enrollment.findMany({
      where: { courseId, status: 'APPROVED' },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true, userId: true, updatedAt: true,
        contactEmail: true, whatsappNumber: true, emailSent: true, whatsappSent: true,
        certificateUrl: true, certificateIssuedAt: true,
        user: { select: { id: true, fullName: true, email: true, imageUrl: true } },
      },
    });
  },

  // Per-user completed-module counts for a course (to show completion in the list).
  getCompletedCountsByUser: async (courseId) => {
    const rows = await prisma.courseProgress.groupBy({
      by: ['userId'],
      where: { courseId, completed: true },
      _count: { id: true },
    });
    // → Map<userId, completedCount>
    return new Map(rows.map((r) => [r.userId, r._count.id]));
  },

  getLatestProgressByUser: async (courseId) => {
    const rows = await prisma.courseProgress.groupBy({
      by: ['userId'],
      where: { courseId },
      _max: { updatedAt: true },
    });
    return new Map(rows.map((row) => [row.userId, row._max.updatedAt]));
  },

  // Legacy pending enrollments with their payment evidence.
  getPendingForResource: async (key, id) => {
    const enrollments = await prisma.enrollment.findMany({
      where: { [key]: id, status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true, userId: true, createdAt: true,
        contactEmail: true, whatsappNumber: true, emailSent: true, whatsappSent: true,
        user: { select: { id: true, fullName: true, email: true } },
      },
    });

    // Attach the current PENDING payment (utr/screenshot/amount) per user.
    const payments = await prisma.payment.findMany({
      where: { [key]: id, status: 'PENDING', razorpayOrderId: null },
      select: { id: true, userId: true, utr: true, screenshotUrl: true, amount: true },
    });
    const payByUser = new Map(payments.map((p) => [p.userId, p]));

    return enrollments.map((e) => ({ ...e, payment: payByUser.get(e.userId) || null }));
  },

  // 7a/7b. REJECTED — only where the user has NO current APPROVED enrollment
  // (so we don't notify people who re-paid). Includes rejectionReason from payment.
  getRejectedForResource: async (key, id) => {
    const approved = await prisma.enrollment.findMany({
      where: { [key]: id, status: 'APPROVED' },
      select: { userId: true },
    });
    const approvedIds = approved.map((e) => e.userId);

    const enrollments = await prisma.enrollment.findMany({
      where: {
        [key]: id,
        status: 'REJECTED',
        userId: { notIn: approvedIds.length ? approvedIds : ['__none__'] },
      },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true, userId: true, updatedAt: true,
        contactEmail: true, whatsappNumber: true, emailSent: true, whatsappSent: true,
        user: { select: { id: true, fullName: true, email: true } },
      },
    });

    // Latest REJECTED payment per user (for utr + rejectionReason).
    const payments = await prisma.payment.findMany({
      where: { [key]: id, status: 'REJECTED' },
      orderBy: { createdAt: 'desc' },
      select: { userId: true, utr: true, amount: true, rejectionReason: true },
    });
    const payByUser = new Map();
    for (const p of payments) if (!payByUser.has(p.userId)) payByUser.set(p.userId, p);

    return enrollments.map((e) => ({ ...e, payment: payByUser.get(e.userId) || null }));
  },

  // 8. Toggle notification flags — now keyed on ENROLLMENT id.
  updateNotificationFlags: async (enrollmentId, data) => {
    return prisma.enrollment.update({
      where: { id: enrollmentId },
      data,
      select: { id: true, emailSent: true, whatsappSent: true, emailSentAt: true, whatsappSentAt: true },
    });
  },

  // 9. Set a student's certificate link — keyed on ENROLLMENT id.
  setEnrollmentCertificate: async (enrollmentId, certificateUrl) => {
    return prisma.enrollment.update({
      where: { id: enrollmentId },
      data: { certificateUrl, certificateIssuedAt: certificateUrl ? new Date() : null },
      select: { id: true, certificateUrl: true, certificateIssuedAt: true },
    });
  },

  findEnrollmentById: async (enrollmentId) => {
    return prisma.enrollment.findUnique({
      where: { id: enrollmentId },
      select: { id: true, courseId: true },
    });
  },
};
