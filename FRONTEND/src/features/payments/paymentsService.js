import apiClient from '../../api/client';

export const paymentsService = {
  startCheckout: async (payload) => (await apiClient.post('/api/v1/payments', payload)).data,
  getStatus: async (id) => (await apiClient.get(`/api/v1/payments/${id}`)).data,
};
