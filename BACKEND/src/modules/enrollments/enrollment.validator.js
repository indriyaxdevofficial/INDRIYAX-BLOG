import { z } from 'zod';

export const freeEnrollmentSchema = z.object({
  body: z
    .object({
      // Exactly one of eventId / courseId (same XOR rule as payments).
      eventId: z.string().cuid('Invalid Event ID format').optional(),
      courseId: z.string().cuid('Invalid Course ID format').optional(),

      // Contact info — mandatory on every enrollment (same as paid).
      contactEmail: z.string().trim().toLowerCase().email('A valid email is required'),
      whatsappNumber: z
        .string()
        .trim()
        .regex(/^(\+91)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')
        .transform((v) => v.replace(/^\+91/, '')),
    })
    .strict()
    .refine((d) => !!d.eventId !== !!d.courseId, {
      message: 'Provide exactly one of eventId or courseId.',
      path: ['eventId'],
    }),
});