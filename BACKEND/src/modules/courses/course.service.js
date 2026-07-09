import { Prisma } from '@prisma/client';
import { courseRepository } from './course.repository.js';
import {
  NotFoundException,
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
  BadRequestException,
} from '../../shared/exceptions/index.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const generateSlug = (title) => {
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
  return `${base}-${Math.random().toString(36).substring(2, 8)}`;
};

const isAdmin = (user) => !!user && user.role === 'ADMIN';

const handleSlugCollision = (err) => {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    throw new ConflictException('Could not generate a unique slug. Please try again.');
  }
  throw err;
};

const assertPaidCourseComplete = (state) => {
  if (state.isFree === false) {
    const ok = state.price != null && state.price > 0 && !!state.qrCodeUrl && !!state.upiId;
    if (!ok) {
      throw new BadRequestException(
        'Paid courses require a price greater than 0, a QR code URL, and a UPI ID.'
      );
    }
  }
};

const assertEnrolled = async (user, courseId) => {
  if (!user) throw new UnauthorizedException('Please log in.');
  if (user.role === 'ADMIN') return true;
  const e = await courseRepository.findApprovedCourseEnrollment(user.id, courseId);
  if (e?.status !== 'APPROVED') {
    throw new ForbiddenException('You must be enrolled in this course.');
  }
  return true;
};

const assertModuleInCourse = async (moduleId, courseId) => {
  const mod = await courseRepository.findModuleById(moduleId);
  if (!mod || mod.courseId !== courseId) throw new NotFoundException('Module not found');
  return mod;
};

const computeProgress = async (userId, courseId) => {
  const [modules, progressRows] = await Promise.all([
    courseRepository.findCourseModulesOrdered(courseId),
    courseRepository.findUserCourseProgress(userId, courseId),
  ]);

  const completedSet = new Set(progressRows.filter((p) => p.completed).map((p) => p.moduleId));

  const moduleProgress = modules.map((m) => ({
    moduleId: m.id,
    title: m.title,
    order: m.order,
    completed: completedSet.has(m.id),
  }));

  const totalModules = modules.length;
  const completedModules = moduleProgress.filter((m) => m.completed).length;
  const certificateUnlocked = totalModules > 0 && completedModules === totalModules;

  return {
    totalModules,
    completedModules,
    percentComplete: totalModules === 0 ? 0 : Math.round((completedModules / totalModules) * 100),
    certificateUnlocked,
    modules: moduleProgress,
  };
};

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

export const courseService = {
  // ---------- COURSE ----------
  createCourse: async (payload) => {
    const slug = generateSlug(payload.title);
    try {
      return await courseRepository.createCourse({ ...payload, slug });
    } catch (err) {
      handleSlugCollision(err);
    }
  },

  getAllCourses: async (user) => {
    const filters = isAdmin(user) ? {} : { isPublished: true, isActive: true };
    return courseRepository.findAllCourses(filters);
  },

  getCourseBySlug: async (slug, user) => {
    const course = await courseRepository.findCourseBySlug(slug);
    if (!course) throw new NotFoundException('Course not found');

    const admin = isAdmin(user);

    if ((!course.isPublished || !course.isActive) && !admin) {
      throw new NotFoundException('Course not found');
    }

    // One fetch gives status AND the student's per-course certificate link.
    let enrollment = null;
    if (user && !admin) {
      enrollment = await courseRepository.findUserCourseEnrollment(user.id, course.id);
    }
    const enrolled = enrollment?.status === 'APPROVED';
    const canSeeGated = admin || enrolled;

    // Completion (all modules done) for enrolled users.
    let certificateUnlocked = false;
    if (enrolled) {
      const [moduleCount, completedCount] = await Promise.all([
        courseRepository.findCourseModulesOrdered(course.id).then((m) => m.length),
        courseRepository.countCompletedModules(user.id, course.id),
      ]);
      certificateUnlocked = moduleCount > 0 && completedCount === moduleCount;
    }

    // DUAL GATE: a student sees their certificate ONLY when they have completed
    // all modules AND the admin has uploaded their individual link.
    const certificateReady = certificateUnlocked && !!enrollment?.certificateUrl;

    return {
      ...course,
      finalQuizFormUrl: canSeeGated ? course.finalQuizFormUrl : null,
      modules: course.modules.map((m) => ({
        ...m,
        quizFormUrl: canSeeGated ? m.quizFormUrl : null,
      })),
      isEnrolled: enrolled,
      certificateUnlocked, // all modules complete (regardless of link)
      certificateAvailable: certificateReady, // BOTH gates passed
      certificateUrl: certificateReady ? enrollment.certificateUrl : null,
    };
  },

  updateCourse: async (courseId, payload) => {
    const existing = await courseRepository.findCourseById(courseId);
    if (!existing) throw new NotFoundException('Course not found');
    assertPaidCourseComplete({ ...existing, ...payload });
    return courseRepository.updateCourse(courseId, payload);
  },

  deleteCourse: async (courseId) => {
    const existing = await courseRepository.findCourseFlags(courseId);
    if (!existing) throw new NotFoundException('Course not found');
    try {
      return await courseRepository.deleteCourse(courseId);
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
        throw new ConflictException(
          'This course has payment records and cannot be deleted. Deactivate it instead (isActive: false).'
        );
      }
      throw err;
    }
  },

  // ---------- MODULE ----------
  createModule: async (courseId, payload) => {
    const course = await courseRepository.findCourseFlags(courseId);
    if (!course) throw new NotFoundException('Course not found');
    return courseRepository.createModule({ ...payload, courseId });
  },

  updateModule: async (courseId, moduleId, payload) => {
    await assertModuleInCourse(moduleId, courseId);
    return courseRepository.updateModule(moduleId, payload);
  },

  deleteModule: async (courseId, moduleId) => {
    await assertModuleInCourse(moduleId, courseId);
    return courseRepository.deleteModule(moduleId);
  },

  // ---------- LECTURE ----------
  createLecture: async (courseId, moduleId, payload) => {
    await assertModuleInCourse(moduleId, courseId);
    return courseRepository.createLecture({ ...payload, moduleId });
  },

  updateLecture: async (courseId, moduleId, lectureId, payload) => {
    await assertModuleInCourse(moduleId, courseId);
    const lec = await courseRepository.findLectureById(lectureId);
    if (!lec || lec.moduleId !== moduleId) throw new NotFoundException('Lecture not found');
    return courseRepository.updateLecture(lectureId, payload);
  },

  deleteLecture: async (courseId, moduleId, lectureId) => {
    await assertModuleInCourse(moduleId, courseId);
    const lec = await courseRepository.findLectureById(lectureId);
    if (!lec || lec.moduleId !== moduleId) throw new NotFoundException('Lecture not found');
    return courseRepository.deleteLecture(lectureId);
  },

  // ---------- PROGRESS ----------
  getCourseProgress: async (courseId, user) => {
    const course = await courseRepository.findCourseFlags(courseId);
    if (!course) throw new NotFoundException('Course not found');
    await assertEnrolled(user, courseId);
    return computeProgress(user.id, courseId);
  },

  markModuleComplete: async (courseId, moduleId, user) => {
    await assertEnrolled(user, courseId);
    await assertModuleInCourse(moduleId, courseId);
    await courseRepository.upsertModuleProgress(user.id, courseId, moduleId, true);
    return computeProgress(user.id, courseId);
  },

  unmarkModuleComplete: async (courseId, moduleId, user) => {
    await assertEnrolled(user, courseId);
    await assertModuleInCourse(moduleId, courseId);
    await courseRepository.upsertModuleProgress(user.id, courseId, moduleId, false);
    return computeProgress(user.id, courseId);
  },

  // ---------- PLAYER ----------
  getLecturePlayer: async (lectureId, user) => {
    if (!user) throw new UnauthorizedException('Please log in to watch this lecture.');

    const lecture = await courseRepository.getLectureForPlayer(lectureId);
    if (!lecture) throw new NotFoundException('Lecture not found');

    const courseId = lecture.module.courseId;

    if (user.role !== 'ADMIN') {
      const enrollment = await courseRepository.findApprovedCourseEnrollment(user.id, courseId);
      if (enrollment?.status !== 'APPROVED') {
        throw new ForbiddenException('You must be enrolled in this course to watch its lectures.');
      }
    }

    const embedUrl = `https://www.youtube.com/embed/${lecture.youtubeVideoId}`;

    return {
      lectureId: lecture.id,
      title: lecture.title,
      durationSeconds: lecture.durationSeconds,
      embedUrl,
      watermark: {
        userId: user.id,
        fullName: user.fullName,
        email: user.email,
      },
    };
  },
};