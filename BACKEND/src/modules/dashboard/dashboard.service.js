import { dashboardRepository } from './dashboard.repository.js';
import { NotFoundException, BadRequestException } from '../../shared/exceptions/index.js';

const buildMonthlyEngagement = (rows, months = 6) => {
  const now = new Date();
  const buckets = [];
  const indexByKey = new Map();

  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const label = d.toLocaleString('en-US', { month: 'short', year: 'numeric' });
    indexByKey.set(key, buckets.length);
    buckets.push({ month: label, enrollments: 0 });
  }
  for (const row of rows) {
    const d = new Date(row.createdAt);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const idx = indexByKey.get(key);
    if (idx !== undefined) buckets[idx].enrollments += 1;
  }
  return buckets;
};

const mapStatusCounts = (statusCounts) => {
  const counts = { APPROVED: 0, PENDING: 0, REJECTED: 0 };
  for (const item of statusCounts) counts[item.status] = item._count.id;
  return counts;
};

// Approved enrollee → contact + notify flags (all on the enrollment now).
const mapApproved = (e) => ({
  enrollmentId: e.id,
  enrolledAt: e.updatedAt,
  user: e.user,
  contactEmail: e.contactEmail,
  whatsappNumber: e.whatsappNumber,
  emailSent: e.emailSent,
  whatsappSent: e.whatsappSent,
});

const mapPending = (e) => ({
  enrollmentId: e.id,
  paymentId: e.payment?.id ?? null,
  utr: e.payment?.utr ?? null,
  screenshotUrl: e.payment?.screenshotUrl ?? null,
  amount: e.payment?.amount ?? null,
  submittedAt: e.createdAt,
  contactEmail: e.contactEmail,
  whatsappNumber: e.whatsappNumber,
  emailSent: e.emailSent,
  whatsappSent: e.whatsappSent,
  user: e.user,
});

const mapRejected = (e) => ({
  enrollmentId: e.id,
  utr: e.payment?.utr ?? null,
  amount: e.payment?.amount ?? null,
  rejectionReason: e.payment?.rejectionReason ?? null,
  submittedAt: e.updatedAt,
  contactEmail: e.contactEmail,
  whatsappNumber: e.whatsappNumber,
  emailSent: e.emailSent,
  whatsappSent: e.whatsappSent,
  user: e.user,
});

export const dashboardService = {
  getOverallStats: async () => {
    const now = new Date();
    const since = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [totals, rows] = await Promise.all([
      dashboardRepository.getTotals(),
      dashboardRepository.getApprovedEnrollmentsSince(since),
    ]);

    return {
      overview: {
        totalEarnings: totals.earnings,
        eventEarnings: totals.eventEarnings,
        courseEarnings: totals.courseEarnings,
        totalEventsConducted: totals.events,
        totalCourses: totals.courses,
        totalUsers: totals.users,
        totalSuccessfulEnrollments: totals.enrollments,
      },
      engagementChart: buildMonthlyEngagement(rows, 6),
    };
  },

  getEventSpecificStats: async (eventId) => {
    const data = await dashboardRepository.getEventDetailsWithStats(eventId);
    if (!data) throw new NotFoundException('Event not found');

    const [approved, pending, rejected] = await Promise.all([
      dashboardRepository.getEventApprovedEnrollments(eventId),
      dashboardRepository.getPendingForResource('eventId', eventId),
      dashboardRepository.getRejectedForResource('eventId', eventId),
    ]);

    const counts = mapStatusCounts(data.statusCounts);
    return {
      eventInfo: data.event,
      stats: {
        totalRevenue: data.earningsAgg._sum.amount || 0,
        approvedParticipants: counts.APPROVED,
        pendingVerifications: counts.PENDING,
        rejectedRequests: counts.REJECTED,
      },
      participants: approved.map(mapApproved),
      pendingRequests: pending.map(mapPending),
      rejectedRequests: rejected.map(mapRejected),
    };
  },

  getCourseSpecificStats: async (courseId) => {
    const data = await dashboardRepository.getCourseDetailsWithStats(courseId);
    if (!data) throw new NotFoundException('Course not found');

    const [approved, completedByUser, latestProgressByUser, pending, rejected] = await Promise.all([
      dashboardRepository.getCourseApprovedEnrollments(courseId),
      dashboardRepository.getCompletedCountsByUser(courseId),
      dashboardRepository.getLatestProgressByUser(courseId),
      dashboardRepository.getPendingForResource('courseId', courseId),
      dashboardRepository.getRejectedForResource('courseId', courseId),
    ]);

    const counts = mapStatusCounts(data.statusCounts);
    const totalModules = data.moduleCount;

    // Course participants are ENRICHED: completion progress + certificate state.
    const participants = approved.map((e) => {
      const done = completedByUser.get(e.userId) || 0;
      const completedAll = totalModules > 0 && done === totalModules;
      return {
        enrollmentId: e.id,
        enrolledAt: e.updatedAt,
        user: e.user,
        contactEmail: e.contactEmail,
        whatsappNumber: e.whatsappNumber,
        emailSent: e.emailSent,
        whatsappSent: e.whatsappSent,
        // Completion + certificate — so the admin knows who's done and who needs a cert.
        completedModules: done,
        lastModuleProgressAt: latestProgressByUser.get(e.userId) ?? null,
        totalModules,
        completedAll,
        certificateUrl: e.certificateUrl,          // link the admin has set (or null)
        certificateIssuedAt: e.certificateIssuedAt,
        // The student can only SEE the cert when completedAll && certificateUrl set.
        certificateVisibleToStudent: completedAll && !!e.certificateUrl,
      };
    });

    return {
      courseInfo: data.course,
      stats: {
        totalRevenue: data.earningsAgg._sum.amount || 0,
        approvedParticipants: counts.APPROVED,
        pendingVerifications: counts.PENDING,
        rejectedRequests: counts.REJECTED,
        totalModules,
      },
      participants,
      pendingRequests: pending.map(mapPending),
      rejectedRequests: rejected.map(mapRejected),
    };
  },

  // Toggle manual notification flags — now on the enrollment.
  updateNotificationFlags: async (enrollmentId, { emailSent, whatsappSent }) => {
    const enrollment = await dashboardRepository.findEnrollmentById(enrollmentId);
    if (!enrollment) throw new NotFoundException('Enrollment not found.');

    const data = {};
    if (emailSent !== undefined) {
      data.emailSent = emailSent;
      data.emailSentAt = emailSent ? new Date() : null;
    }
    if (whatsappSent !== undefined) {
      data.whatsappSent = whatsappSent;
      data.whatsappSentAt = whatsappSent ? new Date() : null;
    }
    return dashboardRepository.updateNotificationFlags(enrollmentId, data);
  },

  // Set a student's per-course certificate link.
  setEnrollmentCertificate: async (enrollmentId, certificateUrl) => {
    const enrollment = await dashboardRepository.findEnrollmentById(enrollmentId);
    if (!enrollment) throw new NotFoundException('Enrollment not found.');
    if (!enrollment.courseId) {
      throw new BadRequestException('Certificates apply to course enrollments only.');
    }
    return dashboardRepository.setEnrollmentCertificate(enrollmentId, certificateUrl);
  },
};
