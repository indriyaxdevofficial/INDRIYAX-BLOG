import { z } from 'zod';

const id = z.string().cuid('Invalid Research Hub entry ID format');
const text = (label, max) =>
  z.string().trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be at most ${max} characters`);
const displayOrder = z.number().int().min(1).max(2147483647);
const photoUrl = z.string().url('Valid photo URL is required').nullable();

const serviceFields = {
  title: text('Service name', 150),
  description: text('Description', 3000),
  displayOrder,
};

const researcherFields = {
  name: text('Name', 150),
  credentials: text('Credentials', 300),
  niche: text('Niche', 300),
  specialty: text('Specialty', 300),
  experience: text('Experience', 1000),
  photoUrl,
  displayOrder,
};

const updateBody = (fields) =>
  z.object(fields).strict().refine((body) => Object.keys(body).length > 0, {
    message: 'Provide at least one field to update.',
  });

export const createServiceSchema = z.object({
  body: z.object(serviceFields).strict(),
});

export const updateServiceSchema = z.object({
  params: z.object({ id }),
  body: updateBody({
    title: serviceFields.title.optional(),
    description: serviceFields.description.optional(),
    displayOrder: serviceFields.displayOrder.optional(),
  }),
});

export const createResearcherSchema = z.object({
  body: z.object(researcherFields).strict(),
});

export const updateResearcherSchema = z.object({
  params: z.object({ id }),
  body: updateBody({
    name: researcherFields.name.optional(),
    credentials: researcherFields.credentials.optional(),
    niche: researcherFields.niche.optional(),
    specialty: researcherFields.specialty.optional(),
    experience: researcherFields.experience.optional(),
    photoUrl: researcherFields.photoUrl.optional(),
    displayOrder: researcherFields.displayOrder.optional(),
  }),
});

// Backward-compatible schema names for consumers that imported the old module.
export const serviceEntrySchema = createServiceSchema;
export const researcherEntrySchema = createResearcherSchema;

