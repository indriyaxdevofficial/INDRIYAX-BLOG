import { Prisma } from '@prisma/client';
import { NotFoundException } from '../../shared/exceptions/index.js';
import { researchHubRepository } from './research.repository.js';

const notFound = (message) => new NotFoundException(message);

const rethrowNotFound = (error, message) => {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
    throw notFound(message);
  }
  throw error;
};

export const researchHubService = {
  async getResearchHub() {
    const [services, researchers] = await Promise.all([
      researchHubRepository.findAllServices(),
      researchHubRepository.findAllResearchers(),
    ]);
    return { services, researchers };
  },

  createService(data) {
    return researchHubRepository.createService(data);
  },

  async updateService(id, data) {
    try {
      return await researchHubRepository.updateService(id, data);
    } catch (error) {
      rethrowNotFound(error, 'Research service not found');
    }
  },

  async deleteService(id) {
    try {
      return await researchHubRepository.deleteService(id);
    } catch (error) {
      rethrowNotFound(error, 'Research service not found');
    }
  },

  createResearcher(data) {
    return researchHubRepository.createResearcher(data);
  },

  async updateResearcher(id, data) {
    try {
      return await researchHubRepository.updateResearcher(id, data);
    } catch (error) {
      rethrowNotFound(error, 'Researcher profile not found');
    }
  },

  async deleteResearcher(id) {
    try {
      return await researchHubRepository.deleteResearcher(id);
    } catch (error) {
      rethrowNotFound(error, 'Researcher profile not found');
    }
  },
};

