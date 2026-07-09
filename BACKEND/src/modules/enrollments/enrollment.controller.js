import { catchAsync } from '../../shared/utils/catchAsync.js';
import { enrollmentService } from './enrollment.service.js';

/**
 * @desc    Enroll in a FREE event or course (no payment, instant approval)
 * @route   POST /api/v1/enrollments/free
 * @access  Private (Logged in users)
 */
export const enrollFree = catchAsync(async (req, res) => {
  const enrollment = await enrollmentService.enrollFree(req.user.id, req.body);
  res.status(201).json({
    success: true,
    message: 'Enrolled successfully.',
    data: enrollment,
  });
});