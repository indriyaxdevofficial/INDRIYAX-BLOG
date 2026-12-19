import { catchAsync } from '../../shared/utils/catchAsync.js';
import { researchHubService } from './research.service.js';

/**
 * @desc    Get the public research hub content
 * @route   GET /api/v1/research-hub
 * @access  Public
 */
export const getResearchHub = catchAsync(async (_req, res) => {
  const data = await researchHubService.getResearchHub();
  res.status(200).json({ success: true, data });
});

/** @desc Create a research service */
export const createService = catchAsync(async (req, res) => {
  const service = await researchHubService.createService(req.body);
  res.status(201).json({
    success: true,
    message: 'Research service created successfully',
    data: service,
  });
});

/** @desc Update a research service */
export const updateService = catchAsync(async (req, res) => {
  const service = await researchHubService.updateService(req.params.id, req.body);
  res.status(200).json({
    success: true,
    message: 'Research service updated successfully',
    data: service,
  });
});

/** @desc Delete a research service */
export const deleteService = catchAsync(async (req, res) => {
  await researchHubService.deleteService(req.params.id);
  res.status(200).json({
    success: true,
    message: 'Research service deleted successfully',
  });
});

/** @desc Create a researcher profile */
export const createResearcher = catchAsync(async (req, res) => {
  const researcher = await researchHubService.createResearcher(req.body);
  res.status(201).json({
    success: true,
    message: 'Researcher profile created successfully',
    data: researcher,
  });
});

/** @desc Update a researcher profile */
export const updateResearcher = catchAsync(async (req, res) => {
  const researcher = await researchHubService.updateResearcher(req.params.id, req.body);
  res.status(200).json({
    success: true,
    message: 'Researcher profile updated successfully',
    data: researcher,
  });
});

/** @desc Delete a researcher profile */
export const deleteResearcher = catchAsync(async (req, res) => {
  await researchHubService.deleteResearcher(req.params.id);
  res.status(200).json({
    success: true,
    message: 'Researcher profile deleted successfully',
  });
});

// Backward-compatible alias for any existing route import.
export const listResearchHub = getResearchHub;

