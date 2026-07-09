import apiClient from '../../api/client';

/**
 * Standard Response Envelope: { success, message?, data }.
 * unwrap() returns the inner `data` regardless of whether an axios
 * interceptor already peeled a layer.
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

export const dashboardService = {
  /**
   * Overall platform stats — GET /api/v1/dashboard/overall  (ADMIN)
   * Returns: { overview: {...}, engagementChart: [...] }
   * engagementChart is always exactly 6 entries, oldest -> newest.
   */
  getOverallStats: async () => {
    const response = await apiClient.get('/api/v1/dashboard/overall');
    return unwrap(response);
  },

  /**
   * Event-specific deep-dive — GET /api/v1/dashboard/events/:eventId  (ADMIN)
   * Returns: { eventInfo, stats, participants[], pendingRequests[], rejectedRequests[] }
   * Each person carries contactEmail/whatsappNumber + emailSent/whatsappSent flags.
   */
  getEventAdminDetails: async (eventId) => {
    const response = await apiClient.get(`/api/v1/dashboard/events/${eventId}`);
    return unwrap(response);
  },

  /**
   * Course-specific deep-dive — GET /api/v1/dashboard/courses/:courseId  (ADMIN)
   * Identical shape to the event detail, with `courseInfo` instead of `eventInfo`.
   */
  getCourseAdminDetails: async (courseId) => {
    const response = await apiClient.get(`/api/v1/dashboard/courses/${courseId}`);
    return unwrap(response);
  },

  /**
   * Toggle manual-notification flags —
   * PATCH /api/v1/dashboard/enrollments/:enrollmentId/notification  (ADMIN)
   *
   * NOTE: keyed on the ENROLLMENT id (not payment id) — the flags live on the
   * enrollment, so free enrollees (who have no payment) work too.
   * Pass at least one of { emailSent, whatsappSent }; the other is untouched.
   * Returns: { id, emailSent, whatsappSent, emailSentAt, whatsappSentAt }.
   */
  toggleNotification: async (enrollmentId, flags) => {
    const response = await apiClient.patch(`/api/v1/dashboard/enrollments/${enrollmentId}/notification`, flags);
    return unwrap(response);
  },

  /**
   * Set (or clear) a student's course certificate link —
   * PATCH /api/v1/dashboard/enrollments/:enrollmentId/certificate  (ADMIN)
   *
   * Per-student certificate. The student sees it only once they have ALSO
   * completed all modules (dual gate). Pass `null` to clear.
   * body: { certificateUrl: string | null }
   * Returns: { id, certificateUrl, certificateIssuedAt }.
   */
  setCertificate: async (enrollmentId, certificateUrl) => {
    const response = await apiClient.patch(
      `/api/v1/dashboard/enrollments/${enrollmentId}/certificate`,
      { certificateUrl }
    );
    return unwrap(response);
  },
};