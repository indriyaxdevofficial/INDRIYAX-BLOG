import assert from 'node:assert/strict';
import { test } from 'node:test';

Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
  DIRECT_URL: 'postgresql://test:test@localhost:5432/test',
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'test-key',
  SUPABASE_JWT_SECRET: 'test-jwt-secret',
});

const courseDelegate = {
  findUnique() {
    throw new Error('Unexpected course lookup in test');
  },
};
globalThis.prisma = { course: courseDelegate };
const { courseRepository } = await import('../src/modules/courses/course.repository.js');
const { courseService } = await import('../src/modules/courses/course.service.js');

test('a published course exposes its trailer without selecting lecture video IDs', async (context) => {
  context.mock.method(courseDelegate, 'findUnique', async ({ select }) => {
    assert.equal(select.trailerYoutubeVideoId, true);
    assert.equal(select.modules.select.lectures.select.youtubeVideoId, undefined);
    return {
      id: 'course',
      isPublished: true,
      isActive: true,
      trailerYoutubeVideoId: 'abcdefghijk',
      modules: [{ lectures: [{ id: 'lecture', title: 'First lecture' }] }],
    };
  });

  const syllabus = await courseService.getCourseBySlug('course');
  assert.equal(syllabus.trailerYoutubeVideoId, 'abcdefghijk');
  assert.equal(syllabus.isEnrolled, false);
  assert.equal(syllabus.modules[0].lectures[0].youtubeVideoId, undefined);
});

test('course detail exposes pending enrollment without granting course access', async (context) => {
  context.mock.method(courseRepository, 'findCourseBySlug', async () => ({
    id: 'course', isPublished: true, isActive: true, modules: [],
  }));
  context.mock.method(courseRepository, 'findUserCourseEnrollment', async () => ({ status: 'PENDING' }));

  const course = await courseService.getCourseBySlug('course', { id: 'student', role: 'USER' });
  assert.equal(course.enrollmentStatus, 'PENDING');
  assert.equal(course.isEnrolled, false);
});

test('an enrolled admin is not sent back to checkout', async (context) => {
  context.mock.method(courseRepository, 'findCourseBySlug', async () => ({
    id: 'course', isPublished: true, isActive: true, modules: [],
  }));
  const findEnrollment = context.mock.method(courseRepository, 'findUserCourseEnrollment', async () => ({ status: 'APPROVED' }));
  context.mock.method(courseRepository, 'findCourseModulesOrdered', async () => []);
  context.mock.method(courseRepository, 'countCompletedModules', async () => 0);

  const course = await courseService.getCourseBySlug('course', { id: 'admin', role: 'ADMIN' });
  assert.deepEqual(findEnrollment.mock.calls[0].arguments, ['admin', 'course']);
  assert.equal(course.isEnrolled, true);
  assert.equal(course.enrollmentStatus, 'APPROVED');
});

test('the full lecture requires an approved enrollment for students', async (context) => {
  const student = { id: 'student', role: 'STUDENT' };
  context.mock.method(courseRepository, 'getLectureForPlayer', async () => ({
    id: 'lecture',
    youtubeVideoId: 'lmnopqrstuv',
    module: { courseId: 'course' },
  }));
  let status = 'PENDING';
  context.mock.method(courseRepository, 'findApprovedCourseEnrollment', async (userId, courseId) => {
    assert.equal(userId, student.id);
    assert.equal(courseId, 'course');
    return { status };
  });

  await assert.rejects(courseService.getLecturePlayer('lecture'), /log in/i);
  await assert.rejects(courseService.getLecturePlayer('lecture', student), /must be enrolled/i);
  status = 'APPROVED';
  const player = await courseService.getLecturePlayer('lecture', student);
  assert.equal(player.embedUrl, 'https://www.youtube.com/embed/lmnopqrstuv');
});
