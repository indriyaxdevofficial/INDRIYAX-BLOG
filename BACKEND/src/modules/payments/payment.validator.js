import { z } from 'zod';

export const createPaymentSchema = z.object({
  body: z.object({
    eventId: z.string().cuid('Invalid Event ID format').optional(),
    courseId: z.string().cuid('Invalid Course ID format').optional(),
    contactEmail: z.string().trim().toLowerCase().email('A valid email is required'),
    whatsappNumber: z.string().trim()
      .regex(/^(\+91)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')
      .transform((value) => value.replace(/^\+91/, '')),
  }).strict().refine((data) => !!data.eventId !== !!data.courseId, {
    message: 'Provide exactly one of eventId or courseId.',
    path: ['eventId'],
  }),
});

export const paymentStatusSchema = z.object({
  params: z.object({ id: z.string().cuid('Invalid payment identifier format') }),
});
