import { Router } from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { enrollFree } from './enrollment.controller.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { freeEnrollmentSchema } from './enrollment.validator.js';
import { protect } from '../../middlewares/auth.middleware.js';

const router = Router();

// Rate limit free enrollment to stop scripted mass-enrollment. Lighter than
// payments, keyed per-user (falls back to normalized IP).
const freeEnrollLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id || ipKeyGenerator(req.ip),
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      status: 'fail',
      message: 'Too many enrollment attempts. Please wait a moment and try again.',
    });
  },
});

// POST /api/v1/enrollments/free
router.post('/free', protect, freeEnrollLimiter, validate(freeEnrollmentSchema), enrollFree);

export default router;