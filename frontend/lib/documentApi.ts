import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8000';
const API_URL = `${API_BASE_URL}/api/documents`;

const getAuthHeaders = () => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  return {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };
};

/**
 * Build query string from filter parameters.
 */
const buildQuery = (params: Record<string, any>) => {
  const esc = encodeURIComponent;
  const query = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${esc(k)}=${esc(v)}`)
    .join('&');
  return query ? `?${query}` : '';
};

export const documentApi = {
  /**
   * Fetch documents with optional filters.
   * filters can include: search, category, department_id, uploaded_before, uploaded_after
   */
  getDocuments: async (filters?: {
    search?: string;
    category?: string;
    department_id?: number;
    uploaded_before?: string; // ISO date string
    uploaded_after?: string; // ISO date string
  }) => {
    const query = filters ? buildQuery(filters) : '';
    const url = `${API_URL}${query}`;
    const response = await axios.get(url, getAuthHeaders());
    return response.data;
  },
  uploadDocument: async (file: File, category: string = 'General') => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('category', category);
    const response = await axios.post(`${API_URL}/upload`, formData, {
      headers: {
        ...getAuthHeaders().headers,
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },
  downloadDocument: async (id: number, filename: string) => {
    const response = await axios.get(`${API_URL}/${id}/download`, {
      ...getAuthHeaders(),
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
  },
  /** Fetch version history for a document */
  getDocumentVersions: async (documentId: number) => {
    const response = await axios.get(`${API_URL}/${documentId}/versions`, getAuthHeaders());
    return response.data; // expect array of versions
  },
  /** Download a specific version */
  downloadDocumentVersion: async (documentId: number, versionId: number, filename: string) => {
    const response = await axios.get(
      `${API_URL}/${documentId}/versions/${versionId}/download`,
      { ...getAuthHeaders(), responseType: 'blob' }
    );
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
  },
};
