import assert from 'node:assert/strict';
import { test } from 'node:test';

globalThis.prisma = {
  enrollment: {
    findMany: async () => [
      { id: 'approved-event', status: 'APPROVED', event: { title: 'Workshop', meetingLink: 'https://example.com/meet' } },
      { id: 'pending-event', status: 'PENDING', event: { title: 'Seminar', meetingLink: 'https://example.com/private' } },
      { id: 'course', status: 'APPROVED', event: null, courseId: 'course-id' },
    ],
  },
};

const { authRepository } = await import('../src/modules/auth/auth.repository.js');

test('event passes exclude course enrollments and gate meeting links', async (context) => {
  const findMany = context.mock.method(globalThis.prisma.enrollment, 'findMany');
  const passes = await authRepository.findEnrollmentsByUserId('student-id');

  assert.deepEqual(findMany.mock.calls[0].arguments[0].where, {
    userId: 'student-id',
    eventId: { not: null },
  });
  assert.deepEqual(passes.map(({ id }) => id), ['approved-event', 'pending-event']);
  assert.equal(passes[0].event.meetingLink, 'https://example.com/meet');
  assert.equal('meetingLink' in passes[1].event, false);
});
