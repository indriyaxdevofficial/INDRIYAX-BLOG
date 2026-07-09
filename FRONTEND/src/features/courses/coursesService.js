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

export const coursesService = {
  /**
   * List courses — GET /api/v1/courses
   * Public sees published+active; admin sees all. Newest first.
   * Returns course cards (no modules, no video data).
   */
  getAllCourses: async () => {
    const response = await apiClient.get('/api/v1/courses');
    return unwrap(response);
  },

  /**
   * Course by slug (syllabus) — GET /api/v1/courses/:slug
   * Full course w/ ordered modules + lectures (titles/durations only —
   * NEVER youtubeVideoId). Includes helper flags `isEnrolled`,
   * `certificateUnlocked`, `certificateAvailable`, `certificateUrl`, and gated
   * fields (quizFormUrl, finalQuizFormUrl) that are null unless the requester qualifies.
   */
  getCourseBySlug: async (slug) => {
    const response = await apiClient.get(`/api/v1/courses/${slug}`);
    return unwrap(response);
  },

  /**
   * Lecture player (GATED VIDEO) — GET /api/v1/courses/lectures/:lectureId/player
   * The ONLY endpoint returning video access. Requires login + APPROVED
   * enrollment (admin bypasses). Returns { lectureId, title, durationSeconds,
   * embedUrl, watermark{ userId, fullName, email } }.
   * Errors: 401 (not logged in), 403 (not enrolled), 404 (no lecture).
   */
  getLecturePlayer: async (lectureId) => {
    const response = await apiClient.get(`/api/v1/courses/lectures/${lectureId}/player`);
    return unwrap(response);
  },

  /**
   * Course progress — GET /api/v1/courses/:courseId/progress
   * Enrolled or admin. Returns { totalModules, completedModules,
   * percentComplete, certificateUnlocked, modules[] }.
   */
  getProgress: async (courseId) => {
    const response = await apiClient.get(`/api/v1/courses/${courseId}/progress`);
    return unwrap(response);
  },

  /**
   * Mark a module complete — POST /api/v1/courses/:courseId/modules/:moduleId/complete
   * Idempotent. Returns the fresh full progress object.
   */
  markModuleComplete: async (courseId, moduleId) => {
    const response = await apiClient.post(`/api/v1/courses/${courseId}/modules/${moduleId}/complete`);
    return unwrap(response);
  },

  /**
   * Unmark a module — DELETE /api/v1/courses/:courseId/modules/:moduleId/complete
   * Reverts to incomplete; may re-gate the certificate. Returns fresh progress.
   */
  unmarkModuleComplete: async (courseId, moduleId) => {
    const response = await apiClient.delete(`/api/v1/courses/${courseId}/modules/${moduleId}/complete`);
    return unwrap(response);
  },

  /* ──────────────────────────────────────────────────────────
     ADMIN — Course / Module / Lecture management (ADMIN only)
  ────────────────────────────────────────────────────────── */

  /**
   * Create course — POST /api/v1/courses  (ADMIN)
   * slug auto-generated from title. Paid course requires price>0 + qrCodeUrl + upiId.
   */
  createCourse: async (data) => {
    const response = await apiClient.post('/api/v1/courses', data);
    return unwrap(response);
  },

  /**
   * Update course — PATCH /api/v1/courses/:courseId  (ADMIN)
   * Send only changed fields. Conditional payment validation on merged result.
   */
  updateCourse: async (courseId, data) => {
    const response = await apiClient.patch(`/api/v1/courses/${courseId}`, data);
    return unwrap(response);
  },

  /**
   * Delete course — DELETE /api/v1/courses/:courseId  (ADMIN)
   * 409 if the course has payment records (deactivate instead).
   */
  deleteCourse: async (courseId) => {
    const response = await apiClient.delete(`/api/v1/courses/${courseId}`);
    return unwrap(response);
  },

  /**
   * Get course by slug for ADMIN editing — same route as syllabus, but as admin
   * the response includes drafts + ungated fields. Provided as an alias for clarity.
   */
  getCourseForAdmin: async (slug) => {
    const response = await apiClient.get(`/api/v1/courses/${slug}`);
    return unwrap(response);
  },

  /* ── Modules ── */

  /**
   * Create module — POST /api/v1/courses/:courseId/modules  (ADMIN)
   * body: { title, description?, order?, resourcesDriveLink?, quizFormUrl? }
   */
  createModule: async (courseId, data) => {
    const response = await apiClient.post(`/api/v1/courses/${courseId}/modules`, data);
    return unwrap(response);
  },

  /** Update module — PATCH /api/v1/courses/:courseId/modules/:moduleId  (ADMIN) */
  updateModule: async (courseId, moduleId, data) => {
    const response = await apiClient.patch(`/api/v1/courses/${courseId}/modules/${moduleId}`, data);
    return unwrap(response);
  },

  /** Delete module — DELETE /api/v1/courses/:courseId/modules/:moduleId  (ADMIN, cascades) */
  deleteModule: async (courseId, moduleId) => {
    const response = await apiClient.delete(`/api/v1/courses/${courseId}/modules/${moduleId}`);
    return unwrap(response);
  },

  /* ── Lectures ── */

  /**
   * Create lecture — POST /api/v1/courses/:courseId/modules/:moduleId/lectures  (ADMIN)
   * body: { title, youtubeVideoId, durationSeconds?, order?, resourcesDriveLink? }
   * IMPORTANT: youtubeVideoId is the 11-char ID ONLY (not a URL).
   */
  createLecture: async (courseId, moduleId, data) => {
    const response = await apiClient.post(`/api/v1/courses/${courseId}/modules/${moduleId}/lectures`, data);
    return unwrap(response);
  },

  /** Update lecture — PATCH .../lectures/:lectureId  (ADMIN) */
  updateLecture: async (courseId, moduleId, lectureId, data) => {
    const response = await apiClient.patch(`/api/v1/courses/${courseId}/modules/${moduleId}/lectures/${lectureId}`, data);
    return unwrap(response);
  },

  /** Delete lecture — DELETE .../lectures/:lectureId  (ADMIN) */
  deleteLecture: async (courseId, moduleId, lectureId) => {
    const response = await apiClient.delete(`/api/v1/courses/${courseId}/modules/${moduleId}/lectures/${lectureId}`);
    return unwrap(response);
  },
};