import { z } from 'zod';

const urlField = (msg) => z.string().url(msg);
const trailerIdField = z.string().regex(/^[A-Za-z0-9_-]{11}$/, 'Invalid YouTube trailer ID').nullable().optional();

export const createCourseSchema = z.object({
  body: z
    .object({
      title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
      description: z.string().trim().min(10, 'Description must be at least 10 characters'),
      thumbnail: urlField('Valid thumbnail URL is required').optional().nullable(),
      category: z.string().trim().max(100).optional().nullable(),
      trailerYoutubeVideoId: trailerIdField,

      // Teacher info
      teacherName: z.string().trim().max(120).optional().nullable(),
      teacherBio: z.string().trim().max(2000).optional().nullable(),
      teacherPhoto: urlField('Invalid teacher photo URL').optional().nullable(),
      teacherLinkedin: urlField('Invalid LinkedIn URL').optional().nullable(),
      teacherTwitter: urlField('Invalid Twitter URL').optional().nullable(),
      teacherInstagram: urlField('Invalid Instagram URL').optional().nullable(),
      teacherFacebook: urlField('Invalid Facebook URL').optional().nullable(),

      learningOutcomes: z.array(z.string().trim().min(1).max(300)).max(50).default([]),
      prerequisites: z.array(z.string().trim().min(1).max(300)).max(50).default([]),
      resourcesDriveLink: urlField('Invalid resources link').optional().nullable(),

      finalQuizFormUrl: urlField('Invalid final quiz form URL').optional().nullable(),

      // Payment (mirrors events)
      isFree: z.boolean().default(true),
      price: z.number().int().min(0, 'Price cannot be negative').default(0),
      qrCodeUrl: urlField('Invalid QR code URL').optional().nullable(),
      upiId: z.string().trim().optional().nullable(),
      upiNumber: z.string().trim().optional().nullable(),

      isPublished: z.boolean().default(false),
      isActive: z.boolean().default(true),
    })
    .strict()
    .refine(
      (d) => d.isFree === true || (d.price > 0),
      {
        message: 'Paid courses require a price greater than 0.',
        path: ['isFree'],
      }
    ),
});

export const updateCourseSchema = z.object({
  params: z.object({ courseId: z.string().cuid('Invalid Course ID format') }),
  body: z
    .object({
      title: z.string().trim().min(3).max(200).optional(),
      description: z.string().trim().min(10).optional(),
      thumbnail: urlField('Invalid thumbnail URL').optional().nullable(),
      trailerYoutubeVideoId: trailerIdField,
      category: z.string().trim().max(100).optional().nullable(),
      teacherName: z.string().trim().max(120).optional().nullable(),
      teacherBio: z.string().trim().max(2000).optional().nullable(),
      teacherPhoto: urlField('Invalid teacher photo URL').optional().nullable(),
      teacherLinkedin: urlField('Invalid LinkedIn URL').optional().nullable(),
      teacherTwitter: urlField('Invalid Twitter URL').optional().nullable(),
      teacherInstagram: urlField('Invalid Instagram URL').optional().nullable(),
      teacherFacebook: urlField('Invalid Facebook URL').optional().nullable(),
      learningOutcomes: z.array(z.string().trim().min(1).max(300)).max(50).optional(),
      prerequisites: z.array(z.string().trim().min(1).max(300)).max(50).optional(),
      resourcesDriveLink: urlField('Invalid resources link').optional().nullable(),
      finalQuizFormUrl: urlField('Invalid final quiz form URL').optional().nullable(),
      isFree: z.boolean().optional(),
      price: z.number().int().min(0).optional(),
      qrCodeUrl: urlField('Invalid QR code URL').optional().nullable(),
      upiId: z.string().trim().optional().nullable(),
      upiNumber: z.string().trim().optional().nullable(),
      isPublished: z.boolean().optional(),
      isActive: z.boolean().optional(),
    })
    .strict()
    .refine((b) => Object.keys(b).length > 0, {
      message: 'Provide at least one field to update.',
    }),
});

export const createModuleSchema = z.object({
  params: z.object({ courseId: z.string().cuid('Invalid Course ID format') }),
  body: z
    .object({
      title: z.string().trim().min(2).max(200),
      description: z.string().trim().max(2000).optional().nullable(),
      order: z.number().int().min(0).default(0),
      resourcesDriveLink: urlField('Invalid resources link').optional().nullable(),
      quizFormUrl: urlField('Invalid quiz form URL').optional().nullable(),
    })
    .strict(),
});

export const updateModuleSchema = z.object({
  params: z.object({
    courseId: z.string().cuid('Invalid Course ID format'),
    moduleId: z.string().cuid('Invalid Module ID format'),
  }),
  body: z
    .object({
      title: z.string().trim().min(2).max(200).optional(),
      description: z.string().trim().max(2000).optional().nullable(),
      order: z.number().int().min(0).optional(),
      resourcesDriveLink: urlField('Invalid resources link').optional().nullable(),
      quizFormUrl: urlField('Invalid quiz form URL').optional().nullable(),
    })
    .strict()
    .refine((b) => Object.keys(b).length > 0, { message: 'Provide at least one field to update.' }),
});

// YouTube video ID: 11-char standard format. We store ONLY this, never a URL.
const youtubeVideoId = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9_-]{11}$/, 'Must be a valid 11-character YouTube video ID (not a URL)');

export const createLectureSchema = z.object({
  params: z.object({
    courseId: z.string().cuid('Invalid Course ID format'),
    moduleId: z.string().cuid('Invalid Module ID format'),
  }),
  body: z
    .object({
      title: z.string().trim().min(2).max(200),
      youtubeVideoId,
      durationSeconds: z.number().int().min(0).optional().nullable(),
      order: z.number().int().min(0).default(0),
      resourcesDriveLink: urlField('Invalid resources link').optional().nullable(),
    })
    .strict(),
});

export const updateLectureSchema = z.object({
  params: z.object({
    courseId: z.string().cuid('Invalid Course ID format'),
    moduleId: z.string().cuid('Invalid Module ID format'),
    lectureId: z.string().cuid('Invalid Lecture ID format'),
  }),
  body: z
    .object({
      title: z.string().trim().min(2).max(200).optional(),
      youtubeVideoId: youtubeVideoId.optional(),
      durationSeconds: z.number().int().min(0).optional().nullable(),
      order: z.number().int().min(0).optional(),
      resourcesDriveLink: urlField('Invalid resources link').optional().nullable(),
    })
    .strict()
    .refine((b) => Object.keys(b).length > 0, { message: 'Provide at least one field to update.' }),
});
