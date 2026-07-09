import { catchAsync } from '../../shared/utils/catchAsync.js';
import { BadRequestException } from '../../shared/exceptions/index.js';
import { dashboardService } from './dashboard.service.js';

const assertCuid = (value, label) => {
  if (typeof value !== 'string' || !/^c[a-z0-9]{20,}$/i.test(value)) {
    throw new BadRequestException(`Invalid ${label} format.`);
  }
};

export const getOverallDashboard = catchAsync(async (req, res) => {
  const stats = await dashboardService.getOverallStats();
  res.status(200).json({ success: true, data: stats });
});

export const getEventDashboard = catchAsync(async (req, res) => {
  assertCuid(req.params.eventId, 'event ID');
  const eventStats = await dashboardService.getEventSpecificStats(req.params.eventId);
  res.status(200).json({ success: true, data: eventStats });
});

export const getCourseDashboard = catchAsync(async (req, res) => {
  assertCuid(req.params.courseId, 'course ID');
  const courseStats = await dashboardService.getCourseSpecificStats(req.params.courseId);
  res.status(200).json({ success: true, data: courseStats });
});

/**
 * @desc    Toggle email/WhatsApp "sent" flags for an ENROLLMENT
 * @route   PATCH /api/v1/dashboard/enrollments/:enrollmentId/notification
 */
export const updateNotification = catchAsync(async (req, res) => {
  assertCuid(req.params.enrollmentId, 'enrollment ID');
  const { emailSent, whatsappSent } = req.body;

  if (emailSent === undefined && whatsappSent === undefined) {
    throw new BadRequestException('Provide emailSent and/or whatsappSent.');
  }
  if (emailSent !== undefined && typeof emailSent !== 'boolean') {
    throw new BadRequestException('emailSent must be a boolean.');
  }
  if (whatsappSent !== undefined && typeof whatsappSent !== 'boolean') {
    throw new BadRequestException('whatsappSent must be a boolean.');
  }

  const updated = await dashboardService.updateNotificationFlags(req.params.enrollmentId, {
    emailSent,
    whatsappSent,
  });
  res.status(200).json({ success: true, message: 'Notification status updated', data: updated });
});

/**
 * @desc    Set a student's per-course certificate link
 * @route   PATCH /api/v1/dashboard/enrollments/:enrollmentId/certificate
 */
export const setCertificate = catchAsync(async (req, res) => {
  assertCuid(req.params.enrollmentId, 'enrollment ID');
  const { certificateUrl } = req.body;

  if (certificateUrl !== null && certificateUrl !== undefined) {
    if (typeof certificateUrl !== 'string' || !/^https?:\/\//i.test(certificateUrl.trim())) {
      throw new BadRequestException('certificateUrl must be a valid http(s) URL, or null to clear.');
    }
  }

  const updated = await dashboardService.setEnrollmentCertificate(
    req.params.enrollmentId,
    certificateUrl ? certificateUrl.trim() : null
  );
  res.status(200).json({ success: true, message: 'Certificate link updated', data: updated });
});