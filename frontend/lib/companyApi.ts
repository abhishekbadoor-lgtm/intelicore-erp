import api from './api';

export interface CompanyCreate {
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  industry?: string;
  company_size?: string;
  timezone?: string;
}

export interface UserCreate {
  name: string;
  email: string;
  password: string;
  role?: string;
}

export interface CompanyRegistrationRequest {
  company: CompanyCreate;
  admin_user: UserCreate;
}

export const companyApi = {
  register: async (data: CompanyRegistrationRequest) => {
    const response = await api.post('/companies/register', data);
    return response.data;
  },
  
  getAll: async () => {
    const response = await api.get('/companies/');
    return response.data;
  },
  
  getById: async (id: number) => {
    const response = await api.get(`/companies/${id}`);
    return response.data;
  },
  
  updateStatus: async (id: number, is_active: boolean) => {
    const response = await api.put(`/companies/${id}/status`, { is_active });
    return response.data;
  },

  updateSubscription: async (id: number, subscriptionData: { subscription_plan: string, subscription_status: string, subscription_end_date: string | null }) => {
    const response = await api.put(`/companies/${id}/subscription`, subscriptionData);
    return response.data;
  }
};
