import { Prisma } from '@prisma/client';
import prisma from '../../config/prisma.config.js';

// Lecture fields safe for the syllabus (NO youtubeVideoId).
const LECTURE_PUBLIC_SELECT = {
  id: true,
  title: true,
  durationSeconds: true,
  order: true,
  resourcesDriveLink: true,
};

const MODULE_PUBLIC_SELECT = {
  id: true,
  title: true,
  description: true,
  order: true,
  resourcesDriveLink: true,
  quizFormUrl: true,
  lectures: { select: LECTURE_PUBLIC_SELECT, orderBy: { order: 'asc' } },
};

// Course list card — no nested modules, no payment internals beyond price/isFree.
const COURSE_LIST_SELECT = {
  id: true,
  slug: true,
  title: true,
  description: true,
  thumbnail: true,
  category: true,
  teacherName: true,
  isFree: true,
  price: true,
  isPublished: true,
  isActive: true,
  createdAt: true,
};

export const courseRepository = {
  createCourse: (data) => prisma.course.create({ data, select: { id: true, slug: true } }),

  findAllCourses: (filters = {}) =>
    prisma.course.findMany({
      where: filters,
      orderBy: { createdAt: 'desc' },
      select: COURSE_LIST_SELECT,
    }),

  // Full syllabus by slug — modules + lecture TITLES, but no video IDs.
  // NOTE: certificateDriveLink is gone — certificates are now per-student and
  // live on the Enrollment (see findUserCourseEnrollment).
  findCourseBySlug: (slug) =>
    prisma.course.findUnique({
      where: { slug },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        thumbnail: true,
        category: true,
        teacherName: true,
        teacherBio: true,
        teacherPhoto: true,
        teacherLinkedin: true,
        teacherTwitter: true,
        teacherInstagram: true,
        teacherFacebook: true,
        learningOutcomes: true,
        prerequisites: true,
        resourcesDriveLink: true,
        finalQuizFormUrl: true, // gated in the service before returning
        isFree: true,
        price: true,
        qrCodeUrl: true,
        upiId: true,
        upiNumber: true,
        isPublished: true,
        isActive: true,
        createdAt: true,
        modules: { select: MODULE_PUBLIC_SELECT, orderBy: { order: 'asc' } },
      },
    }),

  findCourseById: (id) => prisma.course.findUnique({ where: { id } }),

  // Lean existence/flags check used by admin write guards.
  findCourseFlags: (id) =>
    prisma.course.findUnique({
      where: { id },
      select: { id: true, isPublished: true, isActive: true },
    }),

  updateCourse: (id, data) => prisma.course.update({ where: { id }, data }),
  deleteCourse: (id) => prisma.course.delete({ where: { id } }),

  // --- Modules ---
  createModule: (data) => prisma.module.create({ data }),
  findModuleById: (id) =>
    prisma.module.findUnique({ where: { id }, select: { id: true, courseId: true } }),
  updateModule: (id, data) => prisma.module.update({ where: { id }, data }),
  deleteModule: (id) => prisma.module.delete({ where: { id } }),

  // --- Lectures ---
  createLecture: (data) => prisma.lecture.create({ data }),
  findLectureById: (id) =>
    prisma.lecture.findUnique({
      where: { id },
      select: { id: true, moduleId: true },
    }),
  updateLecture: (id, data) => prisma.lecture.update({ where: { id }, data }),
  deleteLecture: (id) => prisma.lecture.delete({ where: { id } }),

  // THE ONLY query that returns youtubeVideoId. Pulls the lecture + its module's
  // courseId so the service can run the enrollment check.
  getLectureForPlayer: (lectureId) =>
    prisma.lecture.findUnique({
      where: { id: lectureId },
      select: {
        id: true,
        title: true,
        youtubeVideoId: true,
        durationSeconds: true,
        module: { select: { id: true, courseId: true } },
      },
    }),

  // Is this user APPROVED-enrolled in this course? (status only)
  findApprovedCourseEnrollment: (userId, courseId) =>
    prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
      select: { id: true, status: true },
    }),

  // Richer enrollment lookup: status + the student's per-course certificate link.
  // Used by the course detail to apply the certificate dual-gate.
  findUserCourseEnrollment: (userId, courseId) =>
    prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
      select: { id: true, status: true, certificateUrl: true },
    }),

  // --- Progress ---

  // All modules of a course (id + order), for computing completion %.
  findCourseModulesOrdered: (courseId) =>
    prisma.module.findMany({
      where: { courseId },
      orderBy: { order: 'asc' },
      select: { id: true, title: true, order: true },
    }),

  // All of a user's progress rows for a course.
  findUserCourseProgress: (userId, courseId) =>
    prisma.courseProgress.findMany({
      where: { userId, courseId },
      select: { moduleId: true, completed: true, completedAt: true },
    }),

  // Idempotent upsert: mark a module complete (or re-complete) for a user.
  upsertModuleProgress: (userId, courseId, moduleId, completed) =>
    prisma.courseProgress.upsert({
      where: { userId_moduleId: { userId, moduleId } },
      update: { completed, completedAt: completed ? new Date() : null },
      create: {
        userId,
        courseId,
        moduleId,
        completed,
        completedAt: completed ? new Date() : null,
      },
      select: { moduleId: true, completed: true, completedAt: true },
    }),

  // Count completed modules for a user in a course (for the certificate gate).
  countCompletedModules: (userId, courseId) =>
    prisma.courseProgress.count({
      where: { userId, courseId, completed: true },
    }),
};

export { Prisma };