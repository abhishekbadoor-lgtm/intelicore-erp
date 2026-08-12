import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8000';
const API_URL = `${API_BASE_URL}/ai`;

const getAuthHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    return {
        headers: {
            Authorization: `Bearer ${token}`,
        },
    };
};

export interface AIResponse<T> {
    success: boolean;
    data: T;
    message?: string;
    generated_at: string;
}

export interface EmployeePerformance {
    employee_id: number;
    employee_name: string;
    department_name: string;
    profile_photo: string | null;
    attendance_score: number;
    task_score: number;
    leave_score: number;
    total_score: number;
    performance_label: "Excellent" | "Good" | "Needs Attention" | "At Risk";
    attendance_rate_percent: number;
    task_completion_percent: number;
    leave_days_taken: number;
}

export interface EmployeePerformanceDetails {
    employee_id: number;
    employee_name: string;
    employee_code: string;
    designation: string;
    department_name: string;
    phone: string;
    address: string;
    date_of_joining: string;
    salary: number;
    is_active: boolean;
    email: string;
    scores: {
        attendance_score: number;
        task_score: number;
        leave_score: number;
        total_score: number;
        performance_label: "Excellent" | "Good" | "Needs Attention" | "At Risk";
        attendance_rate_percent: number;
        task_completion_percent: number;
        leave_days_taken_30: number;
    };
    leave_summary: {
        casual: { allocated: number; taken: number; remaining: number };
        sick: { allocated: number; taken: number; remaining: number };
        annual: { allocated: number; taken: number; remaining: number };
        unpaid: { taken: number };
    };
    leave_history: {
        id: number;
        leave_type: string;
        start_date: string;
        end_date: string;
        reason: string | null;
        status: string;
        applied_on: string | null;
        days: number;
    }[];
    task_summary: {
        counts: { to_do: number; in_progress: number; review: number; done: number };
        list: {
            id: number;
            title: string;
            priority: string;
            status: string;
            due_date: string | null;
            project_name: string;
        }[];
    };
    attendance_summary: {
        last_30_days: {
            Present: number;
            Absent: number;
            "Half-Day": number;
            Late: number;
            Leave: number;
        };
        trend: {
            date: string;
            full_date: string;
            value: number | null;
            status: string;
        }[];
        list: {
            id: number;
            date: string;
            check_in: string | null;
            check_out: string | null;
            status: string;
        }[];
    };
}

export interface InventoryForecast {
    product_id: number;
    product_name: string;
    sku: string;
    current_stock: number;
    unit: string;
    total_consumed_90_days: number;
    avg_daily_consumption: number;
    days_remaining: number | null;
    forecast_status: "Critical" | "Warning" | "Monitor" | "Healthy" | "No Movement";
    estimated_stockout_date: string;
    reorder_quantity_suggestion: number;
}

export interface MonthlyBreakdown {
    month: string;
    year: number;
    amount: number;
}

export interface ExpenseAnomaly {
    category: string;
    current_month_spend: number;
    avg_monthly_spend: number;
    deviation_percent: number;
    severity?: "High" | "Medium";
    monthly_breakdown?: MonthlyBreakdown[];
}

export interface NormalCategory {
    category: string;
    current_month_spend: number;
    avg_monthly_spend: number;
    deviation_percent: number;
}

export interface ExpenseAnomalyResponse {
    anomalies: ExpenseAnomaly[];
    normal_categories: NormalCategory[];
    summary: {
        total_anomalies_found: number;
        total_extra_spend: number;
        analysis_period: string;
    };
}

export interface HistoricalRevenue {
    month_name: string;
    year: number;
    month_number: number;
    revenue: number;
    order_count: number;
}

export interface SalesForecast {
    monthly_revenue: HistoricalRevenue[];
    projected_next_month: {
        month_name: string;
        year: number;
        projected_revenue: number;
        confidence: string;
    } | null;
    avg_monthly_growth_rate_percent: number;
    revenue_trend: "Growing" | "Stable" | "Declining";
    best_month: {
        month_name: string;
        revenue: number;
    } | null;
    worst_month: {
        month_name: string;
        revenue: number;
    } | null;
    total_revenue_6_months: number;
}

export const aiApi = {
    getEmployeePerformance: async (month?: number, year?: number): Promise<AIResponse<EmployeePerformance[]>> => {
        const response = await axios.get(`${API_URL}/employee-performance`, {
            params: { month, year },
            ...getAuthHeaders()
        });
        return response.data;
    },
    getEmployeePerformanceDetails: async (employeeId: number, month?: number, year?: number): Promise<AIResponse<EmployeePerformanceDetails>> => {
        const response = await axios.get(`${API_URL}/employee-performance/${employeeId}/details`, {
            params: { month, year },
            ...getAuthHeaders()
        });
        return response.data;
    },
    getInventoryForecast: async (): Promise<AIResponse<InventoryForecast[]>> => {
        const response = await axios.get(`${API_URL}/inventory-forecast`, getAuthHeaders());
        return response.data;
    },
    getExpenseAnomalies: async (): Promise<AIResponse<ExpenseAnomalyResponse>> => {
        const response = await axios.get(`${API_URL}/expense-anomalies`, getAuthHeaders());
        return response.data;
    },
    getSalesForecast: async (): Promise<AIResponse<SalesForecast>> => {
        const response = await axios.get(`${API_URL}/sales-forecast`, getAuthHeaders());
        return response.data;
    }
};
