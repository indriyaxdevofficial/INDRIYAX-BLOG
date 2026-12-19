import { Router } from 'express';
import { protect, restrictTo } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import {
  getResearchHub,
  createService,
  updateService,
  deleteService,
  createResearcher,
  updateResearcher,
  deleteResearcher,
} from './research.controller.js';
import {
  createServiceSchema,
  updateServiceSchema,
  createResearcherSchema,
  updateResearcherSchema,
} from './research.validator.js';

const router = Router();

// PUBLIC ROUTES
router.get('/', getResearchHub);

// ADMIN ROUTES
router.use(protect, restrictTo('ADMIN'));

router.post('/services', validate(createServiceSchema), createService);
router.patch('/services/:id', validate(updateServiceSchema), updateService);
router.delete('/services/:id', deleteService);

router.post('/researchers', validate(createResearcherSchema), createResearcher);
router.patch('/researchers/:id', validate(updateResearcherSchema), updateResearcher);
router.delete('/researchers/:id', deleteResearcher);

export default router;

