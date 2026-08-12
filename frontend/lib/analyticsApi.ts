import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8000';
const API_URL = `${API_BASE_URL}/api/analytics`;

const getAuthHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    return {
        headers: {
            Authorization: `Bearer ${token}`,
        },
    };
};

export interface HRAnalytics {
    total_employees: number;
    department_headcount: { department: string; count: number }[];
    attendance_rate: number;
    leaves_summary: { pending: number; approved: number };
}

export interface FinanceAnalytics {
    total_payroll: number;
    total_expenses: number;
    expense_breakdown: { category: string; amount: number }[];
}

export interface InventoryAnalytics {
    total_products: number;
    low_stock_count: number;
    movement_summary: { type: string; quantity: number }[];
    stock_movement_trend: { date: string; additions: number; deductions: number }[];
}

export interface SalesAnalytics {
    total_orders: number;
    total_revenue: number;
    top_customers: { name: string; value: number }[];
    revenue_trend: { date: string; revenue: number }[];
}

export interface CombinedSummary {
    hr: HRAnalytics;
    finance: FinanceAnalytics;
    inventory: InventoryAnalytics;
    sales: SalesAnalytics;
}

export const analyticsApi = {
    getHRAnalytics: async (): Promise<HRAnalytics> => {
        const response = await axios.get(`${API_URL}/hr`, getAuthHeaders());
        return response.data;
    },
    getFinanceAnalytics: async (): Promise<FinanceAnalytics> => {
        const response = await axios.get(`${API_URL}/finance`, getAuthHeaders());
        return response.data;
    },
    getInventoryAnalytics: async (): Promise<InventoryAnalytics> => {
        const response = await axios.get(`${API_URL}/inventory`, getAuthHeaders());
        return response.data;
    },
    getSalesAnalytics: async (): Promise<SalesAnalytics> => {
        const response = await axios.get(`${API_URL}/sales`, getAuthHeaders());
        return response.data;
    },
    getCombinedSummary: async (): Promise<CombinedSummary> => {
        const response = await axios.get(`${API_URL}/summary`, getAuthHeaders());
        return response.data;
    }
};
