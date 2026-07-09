import { Router } from 'express';
import {
  createCourse, getCourses, getCourse, updateCourse, deleteCourse,
  createModule, updateModule, deleteModule,
  createLecture, updateLecture, deleteLecture,
  getLecturePlayer, getCourseProgress, markModuleComplete, unmarkModuleComplete,
} from './course.controller.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { protect, restrictTo } from '../../middlewares/auth.middleware.js';
import { softAuth } from '../../middlewares/softAuth.middleware.js';
import {
  createCourseSchema, updateCourseSchema,
  createModuleSchema, updateModuleSchema,
  createLectureSchema, updateLectureSchema,
} from './course.validator.js';

const router = Router();

// ---- PLAYER (logged-in + enrolled; the gated video endpoint) ----
router.get('/lectures/:lectureId/player', protect, getLecturePlayer);

// ---- PROGRESS (logged-in + enrolled — NOT admin-only) ----
// Must be declared BEFORE the admin block below, or restrictTo('ADMIN') would
// block enrolled students from tracking their own progress.
router.get('/:courseId/progress', protect, getCourseProgress);
router.post('/:courseId/modules/:moduleId/complete', protect, markModuleComplete);
router.delete('/:courseId/modules/:moduleId/complete', protect, unmarkModuleComplete);

// ---- PUBLIC READS (softAuth: anon sees published syllabus; admin sees all) ----
router.get('/', softAuth, getCourses);
router.get('/:slug', softAuth, getCourse);

// ---- ADMIN WRITES ----
router.use(protect, restrictTo('ADMIN'));

// Courses
router.post('/', validate(createCourseSchema), createCourse);
router.patch('/:courseId', validate(updateCourseSchema), updateCourse);
router.delete('/:courseId', deleteCourse);

// Modules (nested under course)
router.post('/:courseId/modules', validate(createModuleSchema), createModule);
router.patch('/:courseId/modules/:moduleId', validate(updateModuleSchema), updateModule);
router.delete('/:courseId/modules/:moduleId', deleteModule);

// Lectures (nested under module)
router.post('/:courseId/modules/:moduleId/lectures', validate(createLectureSchema), createLecture);
router.patch('/:courseId/modules/:moduleId/lectures/:lectureId', validate(updateLectureSchema), updateLecture);
router.delete('/:courseId/modules/:moduleId/lectures/:lectureId', deleteLecture);

export default router;