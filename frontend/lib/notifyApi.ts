import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8000';
const API_URL = `${API_BASE_URL}/api/notifications`;

const getAuthHeaders = () => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  return {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };
};

export interface Notification {
  id: number;
  company_id: number;
  user_id: number;
  title: string;
  message?: string;
  link?: string;
  is_read: boolean;
  created_at: string;
}

export interface NotificationCreatePayload {
  title: string;
  message?: string;
  link?: string;
  user_id?: number;
  employee_id?: number;
  employee_ids?: number[];
}

export const notifyApi = {
  getNotifications: async (limit: number = 20) => {
    const response = await axios.get(`${API_URL}?limit=${limit}`, getAuthHeaders());
    return response.data;
  },
  markRead: async (id: number) => {
    const response = await axios.put(`${API_URL}/${id}/read`, {}, getAuthHeaders());
    return response.data;
  },
  markAllRead: async () => {
    const response = await axios.put(`${API_URL}/mark-all-read`, {}, getAuthHeaders());
    return response.data;
  },
  sendNotification: async (payload: NotificationCreatePayload) => {
    const response = await axios.post(`${API_URL}/send`, payload, getAuthHeaders());
    return response.data;
  },
  getWebSocketUrl: (userId: number) => {
    const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8000';
    const wsBase = apiBase.replace(/^http/, 'ws');
    return `${wsBase}/api/notifications/ws/${userId}`;
  }
};
