import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8000';
const API_URL = `${API_BASE_URL}/api/sales`;

const getAuthHeaders = () => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  return {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };
};

export const salesApi = {
  getCustomers: async () => {
    const response = await axios.get(`${API_URL}/customers`, getAuthHeaders());
    return response.data;
  },
  createCustomer: async (data: any) => {
    const response = await axios.post(`${API_URL}/customers`, data, getAuthHeaders());
    return response.data;
  },
  getOrders: async () => {
    const response = await axios.get(`${API_URL}/orders`, getAuthHeaders());
    return response.data;
  },
  createOrder: async (data: { customer_id: number; items: { product_id: number; quantity: number }[]; status?: string; payment_status?: string }) => {
    const response = await axios.post(`${API_URL}/orders`, data, getAuthHeaders());
    return response.data;
  },
  getOrder: async (id: number) => {
    const response = await axios.get(`${API_URL}/orders/${id}`, getAuthHeaders());
    return response.data;
  },
  downloadInvoice: async (id: number) => {
    const response = await axios.get(`${API_URL}/orders/${id}/invoice`, {
      ...getAuthHeaders(),
      responseType: 'blob'
    });
    return response.data;
  },
  updateOrderStatus: async (id: number, status: string, remarks?: string) => {
    const response = await axios.patch(`${API_URL}/orders/${id}/status`, { status, remarks }, getAuthHeaders());
    return response.data;
  },
  updateOrderPaymentStatus: async (id: number, payment_status: string, remarks?: string) => {
    const response = await axios.patch(`${API_URL}/orders/${id}/payment-status`, { payment_status, remarks }, getAuthHeaders());
    return response.data;
  },
  getSalesAnalytics: async () => {
    const response = await axios.get(`${API_URL}/analytics`, getAuthHeaders());
    return response.data;
  }
};
