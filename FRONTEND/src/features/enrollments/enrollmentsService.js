import apiClient from '../../api/client';

/**
 * Standard Response Envelope: { success, message?, data }.
 * unwrap() returns the inner `data` regardless of interceptor behavior.
 */
const unwrap = (res) => {
  if (res && res.data && typeof res.data === 'object' && 'success' in res.data) {
    return res.data.data;
  }
  if (res && typeof res === 'object' && 'success' in res && 'data' in res) {
    return res.data;
  }
  return res?.data ?? res;
};

export const enrollmentsService = {
  /**
   * Free enrollment — POST /api/v1/enrollments/free  (logged in, 20/min)
   *
   * Creates an APPROVED enrollment INSTANTLY for a FREE event or course.
   * No payment record at all — no UTR, no screenshot, no admin review.
   *
   * payload: { eventId | courseId, contactEmail, whatsappNumber }
   *   - EXACTLY ONE of eventId / courseId (both/neither -> 400)
   *   - contactEmail + whatsappNumber are MANDATORY (same as paid)
   *
   * Errors:
   *   400 — resource is actually paid ("Please complete payment to enroll.")
   *   404 — event/course not found or unavailable
   *   409 — already APPROVED, or a paid attempt is PENDING review
   */
  enrollFree: async (payload) => {
    const response = await apiClient.post('/api/v1/enrollments/free', payload);
    return unwrap(response);
  },
};