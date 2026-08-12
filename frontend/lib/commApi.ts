import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8000';
const API_URL = `${API_BASE_URL}/api/communication`;

const getAuthHeaders = () => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  return {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };
};

export interface Announcement {
  id: number;
  title: string;
  content: string;
  priority: "High" | "Medium" | "Low";
  created_by: number;
  created_at: string;
  expires_at: string;
  creator?: {
    id: number;
    name: string;
    email: string;
    role: string;
  };
}

export interface AnnouncementCreatePayload {
  title: string;
  content: string;
  priority: "High" | "Medium" | "Low";
}

export const commApi = {
  getAnnouncements: async (limit: number = 10) => {
    const response = await axios.get<Announcement[]>(`${API_URL}/announcements?limit=${limit}`, getAuthHeaders());
    return response.data;
  },
  createAnnouncement: async (data: AnnouncementCreatePayload) => {
    const response = await axios.post<Announcement>(`${API_URL}/announcements`, data, getAuthHeaders());
    return response.data;
  },
  getMessages: async (otherUserId?: number) => {
    const url = otherUserId ? `${API_URL}/messages?other_user_id=${otherUserId}` : `${API_URL}/messages`;
    const response = await axios.get(url, getAuthHeaders());
    return response.data;
  },
  sendMessage: async (data: { recipient_id: number; content: string }) => {
    const response = await axios.post(`${API_URL}/messages`, data, getAuthHeaders());
    return response.data;
  },
  markRead: async (id: number) => {
    const response = await axios.put(`${API_URL}/messages/${id}/read`, {}, getAuthHeaders());
    return response.data;
  },
  getRooms: async () => {
    const response = await axios.get(`${API_URL}/chat/rooms`, getAuthHeaders());
    return response.data;
  },
  createRoom: async (data: { room_type: string; recipient_id?: number; name?: string; department_id?: number }) => {
    const response = await axios.post(`${API_URL}/chat/rooms`, data, getAuthHeaders());
    return response.data;
  },
  getRoomMessages: async (roomId: number, page: number = 1, limit: number = 50) => {
    const response = await axios.get(`${API_URL}/chat/rooms/${roomId}/messages?page=${page}&limit=${limit}`, getAuthHeaders());
    return response.data;
  },
};
