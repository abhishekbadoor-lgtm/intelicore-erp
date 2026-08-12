import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8000';
const API_URL = `${API_BASE_URL}/api/inventory`;

const getAuthHeaders = () => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  return {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  };
};

export interface Product {
  id: number;
  sku: string;
  name: string;
  description?: string;
  price: number;      // stored in paise (divide by 100 for ₹)
  stock_quantity: number;
  category?: string;
  created_at: string;
}

export interface StockMovement {
  id: number;
  product_id: number;
  quantity: number;   // positive = addition, negative = deduction
  type: 'Addition' | 'Deduction' | 'Order';
  reason?: string;
  date: string;
  product?: Product;  // nested product info populated by backend
}

export const inventoryApi = {
  /** Fetch all products for the current company */
  getProducts: async (): Promise<Product[]> => {
    const response = await axios.get(`${API_URL}/products`, getAuthHeaders());
    return response.data;
  },

  /** Fetch a single product by ID */
  getProduct: async (id: number): Promise<Product> => {
    const response = await axios.get(`${API_URL}/products/${id}`, getAuthHeaders());
    return response.data;
  },

  /** Create a new product. SKU is auto-generated if omitted. */
  createProduct: async (data: {
    sku?: string;
    name: string;
    description?: string;
    price: number;         // in paise
    stock_quantity?: number;
    category?: string;
  }): Promise<Product> => {
    const payload = {
      ...data,
      sku: data.sku?.trim() ?? '',
      description: data.description ?? '',
      category: data.category?.trim() ?? '',
      stock_quantity: data.stock_quantity ?? 0,
    };
    const response = await axios.post(`${API_URL}/products`, payload, getAuthHeaders());
    return response.data;
  },

  /** Update product details (name, price, description, category). Stock via adjustStock. */
  updateProduct: async (id: number, data: Partial<Omit<Product, 'id' | 'sku' | 'created_at'>>): Promise<Product> => {
    const response = await axios.put(`${API_URL}/products/${id}`, data, getAuthHeaders());
    return response.data;
  },

  /** Adjust stock level. quantity can be positive (restock) or negative (deduction). */
  adjustStock: async (id: number, quantity: number, reason?: string): Promise<Product> => {
    const response = await axios.post(
      `${API_URL}/products/${id}/adjust`,
      { quantity, reason },
      getAuthHeaders()
    );
    return response.data;
  },

  /** Fetch all stock movements. Pass productId to filter for a specific product. */
  getMovements: async (productId?: number): Promise<StockMovement[]> => {
    const url = productId
      ? `${API_URL}/movements?product_id=${productId}`
      : `${API_URL}/movements`;
    const response = await axios.get(url, getAuthHeaders());
    return response.data;
  },

  /** Fetch all products below the low-stock threshold (default: 10 units). */
  getAlerts: async (threshold = 10): Promise<Product[]> => {
    const response = await axios.get(`${API_URL}/alerts?threshold=${threshold}`, getAuthHeaders());
    return response.data;
  },
};
