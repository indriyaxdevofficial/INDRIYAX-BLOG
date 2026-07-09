import { enrollmentRepository } from './enrollment.repository.js';
import { NotFoundException, BadRequestException } from '../../shared/exceptions/index.js';

// Resolve event OR course and confirm it's available + FREE.
const resolveFreeResource = async ({ eventId, courseId }) => {
  if (eventId) {
    const event = await enrollmentRepository.findEventById(eventId);
    if (!event || !event.isActive) {
      throw new NotFoundException('Event not found or is no longer active.');
    }
    return { isFree: event.isFree, label: 'event' };
  }

  const course = await enrollmentRepository.findCourseById(courseId);
  if (!course || !course.isActive || !course.isPublished) {
    throw new NotFoundException('Course not found or is not available.');
  }
  return { isFree: course.isFree, label: 'course' };
};

export const enrollmentService = {
  enrollFree: async (userId, payload) => {
    const { eventId, courseId } = payload;

    const resource = await resolveFreeResource({ eventId, courseId });

    // Guard: a PAID resource must go through the payment flow, not here.
    if (!resource.isFree) {
      throw new BadRequestException(
        `This is a paid ${resource.label}. Please complete payment to enroll.`
      );
    }

    return enrollmentRepository.createOrRetryFreeEnrollment({
      userId,
      eventId: eventId ?? null,
      courseId: courseId ?? null,
      contactEmail: payload.contactEmail,
      whatsappNumber: payload.whatsappNumber,
    });
  },
};