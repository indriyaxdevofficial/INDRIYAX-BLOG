import { z } from 'zod';

export const createPaymentSchema = z.object({
  body: z
    .object({
      // Exactly one of eventId / courseId must be provided (refined below).
      eventId: z.string().cuid('Invalid Event ID format').optional(),
      courseId: z.string().cuid('Invalid Course ID format').optional(),

      amount: z.number().positive('Amount must be greater than 0'),

      utr: z
        .string()
        .trim()
        .min(12, 'UTR/Transaction ID must be at least 12 characters long')
        .max(22, 'UTR code is too long')
        .regex(/^[a-zA-Z0-9]+$/, 'UTR can only contain letters and numbers')
        .transform((v) => v.toUpperCase()),

      screenshotUrl: z.string().url('Invalid screenshot URL format'),

      // Contact info — required on every payment, for manual notification.
      contactEmail: z.string().trim().toLowerCase().email('A valid email is required'),
      whatsappNumber: z
        .string()
        .trim()
        .regex(/^(\+91)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')
        .transform((v) => v.replace(/^\+91/, '')), // normalize to bare 10 digits
    })
    .strict()
    .refine((d) => !!d.eventId !== !!d.courseId, {
      // XOR: exactly one of eventId/courseId. Rejects both-set and neither-set.
      message: 'Provide exactly one of eventId or courseId.',
      path: ['eventId'],
    }),
});

export const reviewPaymentSchema = z.object({
  params: z.object({
    id: z.string().cuid('Invalid payment identifier format'),
  }),
  body: z
    .object({
      status: z.enum(['SUCCESS', 'REJECTED'], {
        errorMap: () => ({ message: 'Status must be either SUCCESS or REJECTED' }),
      }),
      rejectionReason: z
        .string()
        .trim()
        .min(5, 'Please provide a reason for rejection')
        .max(500, 'Rejection reason is too long')
        .optional(),
    })
    .strict()
    .refine((data) => data.status !== 'REJECTED' || !!data.rejectionReason, {
      message: 'Rejection reason is required if payment is rejected',
      path: ['rejectionReason'],
    }),
});