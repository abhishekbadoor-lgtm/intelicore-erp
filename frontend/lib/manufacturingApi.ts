import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8000';
const API_URL = `${API_BASE_URL}/api/manufacturing`;

const getAuthHeaders = () => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  return {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  };
};

// ── TYPES ──────────────────────────────────────────────────────────────────

export interface ProductionOrder {
  id: number;
  company_id: number;
  order_number: string;
  product_name: string;
  quantity_planned: number;
  quantity_produced: number;
  unit: string;
  production_line: string;
  assigned_team: string;
  start_date: string;
  end_date: string;
  status: 'planned' | 'in_progress' | 'completed' | 'on_hold' | 'cancelled';
  priority: 'low' | 'medium' | 'high' | 'critical';
  notes?: string;
  created_at: string;
  updated_at: string;
  // new fields
  product_id?: number;
  line_id?: number;
  planned_qty?: number;
  produced_qty?: number;
  progress_percent?: number;
  target_end_date?: string;
  actual_end_date?: string;
}

export interface ProductionLine {
  id: number;
  company_id: number;
  name: string;
  description?: string;
  status: 'active' | 'idle' | 'maintenance' | 'offline' | 'running' | 'down';
  capacity_per_day: number;
  current_output: number;
  efficiency_percent: number;
  last_maintenance_date?: string;
  // new fields
  capacity?: number;
  current_order_id?: number;
  shift_team?: string;
  created_at?: string;
  updated_at?: string;
}

export interface ProductionSummary {
  total_orders: number;
  in_progress: number;
  completed_today: number;
  avg_efficiency: number;
}

export interface ProductionStats {
  total_orders: number;
  in_progress_count: number;
  completed_today_count: number;
  avg_efficiency_percent: number;
}

export interface SupplyChainItem {
  id: number;
  company_id: number;
  supplier_name: string;
  supplier_contact: string;
  material_name: string;
  quantity_ordered: number;
  quantity_received: number;
  unit: string;
  order_date: string;
  expected_delivery: string;
  actual_delivery?: string;
  status: 'ordered' | 'in_transit' | 'received' | 'delayed' | 'cancelled';
  unit_cost: number;
  total_cost: number;
}

export interface SupplyChainSummary {
  total_ordered: number;
  in_transit: number;
  delayed: number;
  total_value: number;
}

export interface WarehouseLocation {
  id: number;
  company_id: number;
  zone: string;
  aisle: string;
  rack: string;
  bin: string;
  product_name: string;
  sku: string;
  quantity: number;
  min_quantity: number;
  max_capacity: number;
  last_updated: string;
}

export interface WarehouseSummary {
  total_locations: number;
  low_stock_locations: number;
  total_items: number;
  zones_list: string[];
}

export interface ProcurementRequest {
  id: number;
  company_id: number;
  requested_by: number;
  item_name: string;
  quantity: number;
  unit: string;
  estimated_cost: number;
  vendor_name: string;
  reason: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'draft' | 'submitted' | 'approved' | 'rejected' | 'ordered' | 'received';
  approved_by?: number;
  created_at: string;
  updated_at: string;
}

export interface ProcurementSummary {
  pending_approvals: number;
  urgent_requests: number;
  approved_this_month: number;
  total_spend_this_month: number;
}

export interface QualityCheck {
  id: number;
  company_id: number;
  production_order_id?: number;
  product_name: string;
  batch_number: string;
  checked_by: number;
  check_date: string;
  total_units_checked: number;
  units_passed: number;
  units_failed: number;
  defect_type?: string;
  result: 'passed' | 'failed' | 'partial';
  remarks?: string;
  created_at: string;
}

export interface QualitySummary {
  total_checks: number;
  pass_rate_percent: number;
  failed_units_total: number;
  most_common_defect: string;
}

// ── API CLIENT ─────────────────────────────────────────────────────────────

export const manufacturingApi = {
  // Production Line
  getProductionOrders: async (filters?: { status?: string; priority?: string; line?: string }): Promise<ProductionOrder[]> => {
    let query = '';
    if (filters) {
      const parts = [];
      if (filters.status) parts.push(`status=${filters.status}`);
      if (filters.priority) parts.push(`priority=${filters.priority}`);
      if (filters.line) parts.push(`line=${encodeURIComponent(filters.line)}`);
      if (parts.length > 0) query = `?${parts.join('&')}`;
    }
    const response = await axios.get(`${API_URL}/production/orders${query}`, getAuthHeaders());
    return response.data;
  },

  createProductionOrder: async (data: Partial<ProductionOrder>): Promise<ProductionOrder> => {
    const response = await axios.post(`${API_URL}/production/orders`, data, getAuthHeaders());
    return response.data;
  },

  updateProductionOrder: async (id: number, data: Partial<ProductionOrder>): Promise<ProductionOrder> => {
    const response = await axios.patch(`${API_URL}/production/orders/${id}`, data, getAuthHeaders());
    return response.data;
  },

  deleteProductionOrder: async (id: number): Promise<void> => {
    await axios.delete(`${API_URL}/production/orders/${id}`, getAuthHeaders());
  },

  getProductionLines: async (): Promise<ProductionLine[]> => {
    const response = await axios.get(`${API_URL}/production/lines`, getAuthHeaders());
    return response.data;
  },

  createProductionLine: async (data: Partial<ProductionLine>): Promise<ProductionLine> => {
    const response = await axios.post(`${API_URL}/production/lines`, data, getAuthHeaders());
    return response.data;
  },

  updateProductionLine: async (id: number, data: Partial<ProductionLine>): Promise<ProductionLine> => {
    const response = await axios.patch(`${API_URL}/production/lines/${id}`, data, getAuthHeaders());
    return response.data;
  },

  getProductionSummary: async (): Promise<ProductionSummary> => {
    const response = await axios.get(`${API_URL}/production/summary`, getAuthHeaders());
    return response.data;
  },

  getProductionStats: async (): Promise<ProductionStats> => {
    const response = await axios.get(`${API_URL}/production/stats`, getAuthHeaders());
    return response.data;
  },

  // Supply Chain
  getSupplyChainItems: async (status?: string): Promise<SupplyChainItem[]> => {
    const query = status ? `?status=${status}` : '';
    const response = await axios.get(`${API_URL}/supply-chain${query}`, getAuthHeaders());
    return response.data;
  },

  createSupplyChainItem: async (data: Omit<SupplyChainItem, 'id' | 'company_id' | 'quantity_received' | 'actual_delivery' | 'status'>): Promise<SupplyChainItem> => {
    const response = await axios.post(`${API_URL}/supply-chain`, data, getAuthHeaders());
    return response.data;
  },

  updateSupplyChainItem: async (id: number, data: Partial<Pick<SupplyChainItem, 'status' | 'quantity_received' | 'actual_delivery'>>): Promise<SupplyChainItem> => {
    const response = await axios.patch(`${API_URL}/supply-chain/${id}`, data, getAuthHeaders());
    return response.data;
  },

  getSupplyChainSummary: async (): Promise<SupplyChainSummary> => {
    const response = await axios.get(`${API_URL}/supply-chain/summary`, getAuthHeaders());
    return response.data;
  },

  deleteSupplyChainItem: async (id: number): Promise<void> => {
    await axios.delete(`${API_URL}/supply-chain/${id}`, getAuthHeaders());
  },

  // Warehouse
  getWarehouseLocations: async (zone?: string): Promise<WarehouseLocation[]> => {
    const query = zone ? `?zone=${encodeURIComponent(zone)}` : '';
    const response = await axios.get(`${API_URL}/warehouse${query}`, getAuthHeaders());
    return response.data;
  },

  createWarehouseLocation: async (data: Omit<WarehouseLocation, 'id' | 'company_id' | 'last_updated'>): Promise<WarehouseLocation> => {
    const response = await axios.post(`${API_URL}/warehouse`, data, getAuthHeaders());
    return response.data;
  },

  updateWarehouseLocation: async (id: number, data: Partial<Omit<WarehouseLocation, 'id' | 'company_id' | 'last_updated'>>): Promise<WarehouseLocation> => {
    const response = await axios.patch(`${API_URL}/warehouse/${id}`, data, getAuthHeaders());
    return response.data;
  },

  getWarehouseSummary: async (): Promise<WarehouseSummary> => {
    const response = await axios.get(`${API_URL}/warehouse/summary`, getAuthHeaders());
    return response.data;
  },

  // Procurement
  getProcurementRequests: async (filters?: { status?: string; priority?: string }): Promise<ProcurementRequest[]> => {
    let query = '';
    if (filters) {
      const parts = [];
      if (filters.status) parts.push(`status=${filters.status}`);
      if (filters.priority) parts.push(`priority=${filters.priority}`);
      if (parts.length > 0) query = `?${parts.join('&')}`;
    }
    const response = await axios.get(`${API_URL}/procurement${query}`, getAuthHeaders());
    return response.data;
  },

  createProcurementRequest: async (data: Omit<ProcurementRequest, 'id' | 'company_id' | 'requested_by' | 'status' | 'approved_by' | 'created_at' | 'updated_at'>): Promise<ProcurementRequest> => {
    const response = await axios.post(`${API_URL}/procurement`, data, getAuthHeaders());
    return response.data;
  },

  updateProcurementStatus: async (id: number, status: string): Promise<ProcurementRequest> => {
    const response = await axios.patch(`${API_URL}/procurement/${id}/status`, { status }, getAuthHeaders());
    return response.data;
  },

  getProcurementSummary: async (): Promise<ProcurementSummary> => {
    const response = await axios.get(`${API_URL}/procurement/summary`, getAuthHeaders());
    return response.data;
  },

  // Quality Control
  getQualityChecks: async (filters?: { result?: string; start_date?: string; end_date?: string }): Promise<QualityCheck[]> => {
    let query = '';
    if (filters) {
      const parts = [];
      if (filters.result) parts.push(`result=${filters.result}`);
      if (filters.start_date) parts.push(`start_date=${filters.start_date}`);
      if (filters.end_date) parts.push(`end_date=${filters.end_date}`);
      if (parts.length > 0) query = `?${parts.join('&')}`;
    }
    const response = await axios.get(`${API_URL}/quality${query}`, getAuthHeaders());
    return response.data;
  },

  createQualityCheck: async (data: Omit<QualityCheck, 'id' | 'company_id' | 'checked_by' | 'created_at'>): Promise<QualityCheck> => {
    const response = await axios.post(`${API_URL}/quality`, data, getAuthHeaders());
    return response.data;
  },

  getQualitySummary: async (): Promise<QualitySummary> => {
    const response = await axios.get(`${API_URL}/quality/summary`, getAuthHeaders());
    return response.data;
  },
};
