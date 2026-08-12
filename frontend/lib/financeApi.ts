import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8000';
const API_URL = `${API_BASE_URL}/api/finance`;

const getAuthHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    return {
        headers: {
            Authorization: `Bearer ${token}`,
        },
    };
};

export const financeApi = {
    // Patched dashboard endpoints with start_date & end_date parameters
    getExpenses: async (startDate?: string, endDate?: string) => {
        const params = new URLSearchParams();
        if (startDate) params.append('start_date', startDate);
        if (endDate) params.append('end_date', endDate);
        const response = await axios.get(`${API_URL}/expenses?${params.toString()}`, getAuthHeaders());
        return response.data;
    },
    createExpense: async (data: any) => {
        const response = await axios.post(`${API_URL}/expenses`, data, getAuthHeaders());
        return response.data;
    },
    updateExpenseStatus: async (id: number, status: 'Approved' | 'Rejected') => {
        const response = await axios.patch(`${API_URL}/expenses/${id}/status`, { status }, getAuthHeaders());
        return response.data;
    },
    getPayroll: async (startDate?: string, endDate?: string) => {
        const params = new URLSearchParams();
        if (startDate) params.append('start_date', startDate);
        if (endDate) params.append('end_date', endDate);
        const response = await axios.get(`${API_URL}/payroll?${params.toString()}`, getAuthHeaders());
        return response.data;
    },
    generatePayroll: async (month: number, year: number) => {
        const response = await axios.post(`${API_URL}/payroll/generate`, { month, year }, getAuthHeaders());
        return response.data;
    },
    getSummary: async () => {
        const response = await axios.get(`${API_URL}/stats/summary`, getAuthHeaders());
        return response.data;
    },
    downloadPayslip: async (payrollId: number) => {
        const response = await axios.get(`${API_URL}/payroll/${payrollId}/payslip`, {
            ...getAuthHeaders(),
            responseType: 'blob'
        });
        return response.data;
    },
    getBudgets: async (startDate?: string, endDate?: string) => {
        const params = new URLSearchParams();
        if (startDate) params.append('start_date', startDate);
        if (endDate) params.append('end_date', endDate);
        const response = await axios.get(`${API_URL}/budgets?${params.toString()}`, getAuthHeaders());
        return response.data;
    },
    createBudget: async (data: any) => {
        const response = await axios.post(`${API_URL}/budgets`, data, getAuthHeaders());
        return response.data;
    },
    updateBudget: async (id: number, data: any) => {
        const response = await axios.put(`${API_URL}/budgets/${id}`, data, getAuthHeaders());
        return response.data;
    },
    deleteBudget: async (id: number) => {
        const response = await axios.delete(`${API_URL}/budgets/${id}`, getAuthHeaders());
        return response.data;
    },
    getBudgetComparison: async () => {
        const response = await axios.get(`${API_URL}/budgets/compare`, getAuthHeaders());
        return response.data;
    },
    getFinanceReports: async (startDate?: string, endDate?: string) => {
        const params = new URLSearchParams();
        if (startDate) params.append('start_date', startDate);
        if (endDate) params.append('end_date', endDate);
        const response = await axios.get(`${API_URL}/reports/data?${params.toString()}`, getAuthHeaders());
        return response.data;
    },

    // Deduction rules & monthly calculations
    getDeductionRules: async (isActive?: boolean) => {
        const url = isActive !== undefined ? `${API_URL}/deductions/rules?is_active=${isActive}` : `${API_URL}/deductions/rules`;
        const response = await axios.get(url, getAuthHeaders());
        return response.data;
    },
    createDeductionRule: async (data: any) => {
        const response = await axios.post(`${API_URL}/deductions/rules`, data, getAuthHeaders());
        return response.data;
    },
    updateDeductionRule: async (id: number, data: any) => {
        const response = await axios.patch(`${API_URL}/deductions/rules/${id}`, data, getAuthHeaders());
        return response.data;
    },
    deleteDeductionRule: async (id: number) => {
        const response = await axios.delete(`${API_URL}/deductions/rules/${id}`, getAuthHeaders());
        return response.data;
    },
    getDeductionsSummary: async () => {
        const response = await axios.get(`${API_URL}/deductions/summary`, getAuthHeaders());
        return response.data;
    },
    calculateDeductions: async (data: { employee_ids: number[], month: number, year: number }) => {
        const response = await axios.post(`${API_URL}/deductions/calculate`, data, getAuthHeaders());
        return response.data;
    },
    getEmployeeDeductions: async (employeeId: number, year?: number) => {
        const url = year ? `${API_URL}/deductions/employee/${employeeId}?year=${year}` : `${API_URL}/deductions/employee/${employeeId}`;
        const response = await axios.get(url, getAuthHeaders());
        return response.data;
    },

    // Vendor Payments
    getVendorPayments: async (params?: { status?: string, category?: string, start_date?: string, end_date?: string, search?: string }) => {
        const q = new URLSearchParams();
        if (params) {
            Object.entries(params).forEach(([k, v]) => {
                if (v !== undefined && v !== '') q.append(k, v.toString());
            });
        }
        const response = await axios.get(`${API_URL}/vendor-payments?${q.toString()}`, getAuthHeaders());
        return response.data;
    },
    createVendorPayment: async (data: any) => {
        const response = await axios.post(`${API_URL}/vendor-payments`, data, getAuthHeaders());
        return response.data;
    },
    updateVendorPayment: async (id: number, data: { status: string, notes?: string }) => {
        const response = await axios.patch(`${API_URL}/vendor-payments/${id}`, data, getAuthHeaders());
        return response.data;
    },
    getVendorPaymentsSummary: async () => {
        const response = await axios.get(`${API_URL}/vendor-payments/summary`, getAuthHeaders());
        return response.data;
    },

    // Receivables (Invoices Payments)
    getReceivables: async (params?: { status?: string, start_date?: string, end_date?: string }) => {
        const q = new URLSearchParams();
        if (params) {
            Object.entries(params).forEach(([k, v]) => {
                if (v !== undefined && v !== '') q.append(k, v.toString());
            });
        }
        const response = await axios.get(`${API_URL}/receivables?${q.toString()}`, getAuthHeaders());
        return response.data;
    },
    createReceivable: async (data: any) => {
        const response = await axios.post(`${API_URL}/receivables`, data, getAuthHeaders());
        return response.data;
    },
    recordReceivablePayment: async (id: number, data: { amount_received: number, payment_date: string, payment_method: string, notes?: string }) => {
        const response = await axios.patch(`${API_URL}/receivables/${id}`, data, getAuthHeaders());
        return response.data;
    },
    getReceivablesSummary: async () => {
        const response = await axios.get(`${API_URL}/receivables/summary`, getAuthHeaders());
        return response.data;
    },

    // Activity Log
    getActivityLogs: async (params?: { action_type?: string, user_id?: number, start_date?: string, end_date?: string, page?: number, page_size?: number, search?: string }) => {
        const q = new URLSearchParams();
        if (params) {
            Object.entries(params).forEach(([k, v]) => {
                if (v !== undefined && v !== '') q.append(k, v.toString());
            });
        }
        const response = await axios.get(`${API_URL}/activity-log?${q.toString()}`, getAuthHeaders());
        return response.data;
    },

    // Odoo Sync
    syncExpensesToOdoo: async () => {
        const response = await axios.post(`${API_URL}/odoo/sync/expenses`, {}, getAuthHeaders());
        return response.data;
    },
    syncInvoicesToOdoo: async () => {
        const response = await axios.post(`${API_URL}/odoo/sync/invoices`, {}, getAuthHeaders());
        return response.data;
    },
    syncVendorPaymentsToOdoo: async () => {
        const response = await axios.post(`${API_URL}/odoo/sync/vendor-payments`, {}, getAuthHeaders());
        return response.data;
    },
    pullOdooVendors: async () => {
        const response = await axios.post(`${API_URL}/odoo/sync/pull-vendors`, {}, getAuthHeaders());
        return response.data;
    },
    getOdooSyncStatus: async () => {
        const response = await axios.get(`${API_URL}/odoo/sync/status`, getAuthHeaders());
        return response.data;
    },
    searchOdooVendors: async (q: string) => {
        const response = await axios.get(`${API_URL}/odoo/vendors/search?q=${encodeURIComponent(q)}`, getAuthHeaders());
        return response.data;
    },
    getVendors: async (search?: string) => {
        const params = new URLSearchParams();
        if (search) params.append('search', search);
        const response = await axios.get(`${API_URL}/vendors?${params.toString()}`, getAuthHeaders());
        return response.data;
    },
    createVendor: async (data: any) => {
        const response = await axios.post(`${API_URL}/vendors`, data, getAuthHeaders());
        return response.data;
    },
    updateVendor: async (id: number, data: any) => {
        const response = await axios.put(`${API_URL}/vendors/${id}`, data, getAuthHeaders());
        return response.data;
    },
    deleteVendor: async (id: number) => {
        const response = await axios.delete(`${API_URL}/vendors/${id}`, getAuthHeaders());
        return response.data;
    }
};
