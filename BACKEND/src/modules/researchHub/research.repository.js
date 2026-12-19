import prisma from '../../config/prisma.config.js';

const orderBy = [{ displayOrder: 'asc' }, { id: 'asc' }];

export const researchHubRepository = {
  createService: (data) => prisma.researchService.create({ data }),

  findAllServices: () =>
    prisma.researchService.findMany({ orderBy }),

  findServiceById: (id) =>
    prisma.researchService.findUnique({ where: { id } }),

  updateService: (id, data) =>
    prisma.researchService.update({ where: { id }, data }),

  deleteService: (id) =>
    prisma.researchService.delete({ where: { id } }),

  createResearcher: (data) => prisma.researcherProfile.create({ data }),

  findAllResearchers: () =>
    prisma.researcherProfile.findMany({ orderBy }),

  findResearcherById: (id) =>
    prisma.researcherProfile.findUnique({ where: { id } }),

  updateResearcher: (id, data) =>
    prisma.researcherProfile.update({ where: { id }, data }),

  deleteResearcher: (id) =>
    prisma.researcherProfile.delete({ where: { id } }),
};

