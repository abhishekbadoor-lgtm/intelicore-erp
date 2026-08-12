import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8000';
const API_URL = `${API_BASE_URL}/api/projects`;

const getAuthHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    return {
        headers: {
            Authorization: `Bearer ${token}`,
        },
    };
};

export interface Project {
    id: number;
    name: string;
    description?: string;
    deadline?: string;
    status: string;
    created_at: string;
    priority?: string;
    manager_id?: number;
    progress_percent?: number;
    department_id?: number;
    tags?: string;
    
    // Computed fields
    task_count?: number;
    completed_task_count?: number;
    manager_name?: string;
    member_count?: number;
    
    // Relations
    manager?: any;
    department?: any;
}

export interface Task {
    id: number;
    project_id: number;
    title: string;
    description?: string;
    assigned_to?: number;
    priority: string;
    status: string;
    due_date?: string;
    created_at: string;
    updated_at: string;
    assignee?: any;
    
    estimated_hours?: number;
    actual_hours?: number;
    completion_note?: string;
    order_index?: number;
    
    // Computed fields
    days_until_due?: number;
    is_overdue?: boolean;
}

export const projectApi = {
    getProjects: async (params?: { status?: string; priority?: string; manager_id?: number; my_projects?: boolean }) => {
        const response = await axios.get(`${API_URL}/`, {
            ...getAuthHeaders(),
            params
        });
        return response.data;
    },
    createProject: async (data: any) => {
        const response = await axios.post(`${API_URL}/`, data, getAuthHeaders());
        return response.data;
    },
    getProject: async (projectId: number) => {
        const response = await axios.get(`${API_URL}/${projectId}`, getAuthHeaders());
        return response.data;
    },
    updateProject: async (projectId: number, data: any) => {
        const response = await axios.put(`${API_URL}/${projectId}`, data, getAuthHeaders());
        return response.data;
    },
    deleteProject: async (projectId: number) => {
        const response = await axios.delete(`${API_URL}/${projectId}`, getAuthHeaders());
        return response.data;
    },
    getProjectMembers: async (projectId: number) => {
        const response = await axios.get(`${API_URL}/${projectId}/members`, getAuthHeaders());
        return response.data;
    },
    getTasks: async (projectId: number) => {
        const response = await axios.get(`${API_URL}/${projectId}/tasks`, getAuthHeaders());
        return response.data;
    },
    createTask: async (projectId: number, data: any) => {
        const response = await axios.post(`${API_URL}/${projectId}/tasks`, data, getAuthHeaders());
        return response.data;
    },
    updateTask: async (taskId: number, data: any) => {
        const response = await axios.put(`${API_URL}/tasks/${taskId}`, data, getAuthHeaders());
        return response.data;
    },
    deleteTask: async (taskId: number) => {
        const response = await axios.delete(`${API_URL}/tasks/${taskId}`, getAuthHeaders());
        return response.data;
    },
    getMyTasks: async () => {
        const response = await axios.get(`${API_URL}/my-tasks`, getAuthHeaders());
        return response.data;
    },
    getStats: async () => {
        const response = await axios.get(`${API_URL}/stats/overview`, getAuthHeaders());
        return response.data;
    }
};
