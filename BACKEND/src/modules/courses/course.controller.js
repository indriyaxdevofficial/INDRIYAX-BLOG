import { catchAsync } from '../../shared/utils/catchAsync.js';
import { courseService } from './course.service.js';

// Courses
export const createCourse = catchAsync(async (req, res) => {
  const course = await courseService.createCourse(req.body);
  res.status(201).json({ success: true, message: 'Course created successfully', data: course });
});

export const getCourses = catchAsync(async (req, res) => {
  const courses = await courseService.getAllCourses(req.user);
  res.status(200).json({ success: true, data: courses });
});

export const getCourse = catchAsync(async (req, res) => {
  const course = await courseService.getCourseBySlug(req.params.slug, req.user);
  res.status(200).json({ success: true, data: course });
});

export const updateCourse = catchAsync(async (req, res) => {
  const course = await courseService.updateCourse(req.params.courseId, req.body);
  res.status(200).json({ success: true, message: 'Course updated successfully', data: course });
});

export const deleteCourse = catchAsync(async (req, res) => {
  await courseService.deleteCourse(req.params.courseId);
  res.status(200).json({ success: true, message: 'Course deleted successfully' });
});

// Modules
export const createModule = catchAsync(async (req, res) => {
  const mod = await courseService.createModule(req.params.courseId, req.body);
  res.status(201).json({ success: true, message: 'Module created successfully', data: mod });
});

export const updateModule = catchAsync(async (req, res) => {
  const mod = await courseService.updateModule(req.params.courseId, req.params.moduleId, req.body);
  res.status(200).json({ success: true, message: 'Module updated successfully', data: mod });
});

export const deleteModule = catchAsync(async (req, res) => {
  await courseService.deleteModule(req.params.courseId, req.params.moduleId);
  res.status(200).json({ success: true, message: 'Module deleted successfully' });
});

// Lectures @anirban_jana
export const createLecture = catchAsync(async (req, res) => {
  const lec = await courseService.createLecture(req.params.courseId, req.params.moduleId, req.body);
  res.status(201).json({ success: true, message: 'Lecture created successfully', data: lec });
});

export const updateLecture = catchAsync(async (req, res) => {
  const lec = await courseService.updateLecture(
    req.params.courseId,
    req.params.moduleId,
    req.params.lectureId,
    req.body
  );
  res.status(200).json({ success: true, message: 'Lecture updated successfully', data: lec });
});

export const deleteLecture = catchAsync(async (req, res) => {
  await courseService.deleteLecture(req.params.courseId, req.params.moduleId, req.params.lectureId);
  res.status(200).json({ success: true, message: 'Lecture deleted successfully' });
});

// Player (gated)
export const getLecturePlayer = catchAsync(async (req, res) => {
  const data = await courseService.getLecturePlayer(req.params.lectureId, req.user);
  res.status(200).json({ success: true, data });
});

// Progress
export const getCourseProgress = catchAsync(async (req, res) => {
  const data = await courseService.getCourseProgress(req.params.courseId, req.user);
  res.status(200).json({ success: true, data });
});

export const markModuleComplete = catchAsync(async (req, res) => {
  const data = await courseService.markModuleComplete(
    req.params.courseId,
    req.params.moduleId,
    req.user
  );
  res.status(200).json({ success: true, message: 'Module marked as complete', data });
});

export const unmarkModuleComplete = catchAsync(async (req, res) => {
  const data = await courseService.unmarkModuleComplete(
    req.params.courseId,
    req.params.moduleId,
    req.user
  );
  res.status(200).json({ success: true, message: 'Module marked as incomplete', data });
});