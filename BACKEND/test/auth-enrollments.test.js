import assert from 'node:assert/strict';
import { test } from 'node:test';

globalThis.prisma = {
  enrollment: {
    findMany: async () => [
      { id: 'approved-event', status: 'APPROVED', event: { title: 'Workshop', meetingLink: 'https://example.com/meet' } },
      { id: 'pending-event', status: 'PENDING', event: { title: 'Seminar', meetingLink: 'https://example.com/private' } },
      { id: 'course', status: 'APPROVED', event: null, courseId: 'course-id', course: { slug: 'vision-course', title: 'Vision Course' } },
    ],
  },
};

const { authRepository } = await import('../src/modules/auth/auth.repository.js');

test('profile enrollments include courses and gate event meeting links', async (context) => {
  const findMany = context.mock.method(globalThis.prisma.enrollment, 'findMany');
  const passes = await authRepository.findEnrollmentsByUserId('student-id');

  assert.deepEqual(findMany.mock.calls[0].arguments[0].where, {
    userId: 'student-id',
  });
  assert.equal(findMany.mock.calls[0].arguments[0].include.course.select.slug, true);
  assert.deepEqual(passes.map(({ id }) => id), ['approved-event', 'pending-event', 'course']);
  assert.equal(passes[0].event.meetingLink, 'https://example.com/meet');
  assert.equal('meetingLink' in passes[1].event, false);
  assert.equal(passes[2].course.slug, 'vision-course');
});
