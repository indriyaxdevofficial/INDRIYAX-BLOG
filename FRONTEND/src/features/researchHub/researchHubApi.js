import apiClient from '../../api/client';

const base = '/api/v1/research-hub';

export const researchHubApi = {
  async list(signal) {
    const response = await apiClient.get(base, { signal });
    return response.data;
  },
  save(section, id, data) {
    return id ? apiClient.patch(`${base}/${section}/${id}`, data)
      : apiClient.post(`${base}/${section}`, data);
  },
  remove(section, id) {
    return apiClient.delete(`${base}/${section}/${id}`);
  },
};
