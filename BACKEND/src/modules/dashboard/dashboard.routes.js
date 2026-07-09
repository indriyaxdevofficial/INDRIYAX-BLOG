import { Router } from 'express';
import {
  getOverallDashboard,
  getEventDashboard,
  getCourseDashboard,
  updateNotification,
  setCertificate,
} from './dashboard.controller.js';
import { protect, restrictTo } from '../../middlewares/auth.middleware.js';

const router = Router();

router.use(protect, restrictTo('ADMIN'));

router.get('/overall', getOverallDashboard);
router.get('/events/:eventId', getEventDashboard);
router.get('/courses/:courseId', getCourseDashboard);

// Manual notification tracking — now keyed on ENROLLMENT id (was payment id).
router.patch('/enrollments/:enrollmentId/notification', updateNotification);

// Set a student's per-course certificate link.
router.patch('/enrollments/:enrollmentId/certificate', setCertificate);

export default router;