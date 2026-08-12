"use client";

import { useEffect, useState } from 'react';
import { documentApi } from '@/lib/documentApi';
import Navbar from '@/components/Navbar';

const CATEGORIES = ['General', 'HR', 'Project', 'Finance', 'Inventory'];

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('General');
const [filters, setFilters] = useState({
  search: '',
  category: 'General',
  department_id: '',
  uploaded_before: '',
  uploaded_after: '',
});
  const [userName, setUserName] = useState('User');

  useEffect(() => {
  setUserName(localStorage.getItem('name') || 'User');
  setFilters(prev => ({ ...prev, category: selectedCategory }));
  fetchDocuments();
}, [selectedCategory, filters.search, filters.uploaded_before, filters.uploaded_after]);

  const fetchDocuments = async () => {
    setLoading(true);
    try {
      const data = await documentApi.getDocuments({
        ...filters,
        department_id: filters.department_id ? parseInt(filters.department_id, 10) : undefined
      });
      setDocuments(data);
    } catch (error) {
      console.error('Failed to fetch documents', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      await documentApi.uploadDocument(file, selectedCategory);
      fetchDocuments();
    } catch (error) {
      console.error('Upload failed', error);
      alert('File upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#0f1117', color: '#e2e8f0', fontFamily: 'Inter, sans-serif' }}>
      {/* Sidebar Placeholder for consistency (simplified) */}
      <aside style={{ width: 240, background: '#1a1d2e', borderRight: '1px solid #1f2937', flexShrink: 0 }}>
        <div style={{ padding: 24, fontSize: 18, fontWeight: 700, color: '#818cf8' }}>⚡ Documents</div>
        <nav style={{ padding: 12 }}>
          {CATEGORIES.map(cat => (
            <div 
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              style={{ 
                padding: '10px 16px', borderRadius: 8, cursor: 'pointer', marginBottom: 4,
                background: selectedCategory === cat ? 'rgba(99,102,241,0.1)' : 'transparent',
                color: selectedCategory === cat ? '#818cf8' : '#94a3b8',
                fontSize: 14, fontWeight: selectedCategory === cat ? 600 : 400
              }}
            >
              📁 {cat}
            </div>
          ))}
        </nav>
      </aside>

      <main style={{ flex: 1, overflow: 'auto' }}>
        <Navbar name={userName} />
        
        <div style={{ padding: 40 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
            <div>
              <h1 style={{ fontSize: 26, fontWeight: 700, marginBottom: 8 }}>{selectedCategory} Knowledge Base</h1>
              <p style={{ color: '#94a3b8' }}>Secure storage and document sharing for the team</p>
            </div>
            
            <div>
  <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
    <input
      type="text"
      placeholder="Search..."
      value={filters.search}
      onChange={e => setFilters({ ...filters, search: e.target.value, category: selectedCategory })}
      style={{ padding: '8px', borderRadius: '4px', border: '1px solid #3f3f46', background: '#111827', color: '#e2e8f0' }}
    />
    <input
      type="date"
      placeholder="Uploaded after"
      value={filters.uploaded_after}
      onChange={e => setFilters({ ...filters, uploaded_after: e.target.value })}
      style={{ padding: '8px', borderRadius: '4px', border: '1px solid #3f3f46', background: '#111827', color: '#e2e8f0' }}
    />
    <input
      type="date"
      placeholder="Uploaded before"
      value={filters.uploaded_before}
      onChange={e => setFilters({ ...filters, uploaded_before: e.target.value })}
      style={{ padding: '8px', borderRadius: '4px', border: '1px solid #3f3f46', background: '#111827', color: '#e2e8f0' }}
    />
  </div>
  <label style={{ padding: '12px 24px', borderRadius: 8, background: '#6366f1', color: 'white', fontWeight: 600, cursor: 'pointer', display: 'inline-block' }}>
    {uploading ? 'Uploading...' : '↑ Upload Document'}
    <input type="file" hidden onChange={handleUpload} disabled={uploading} />
  </label>
</div>
          </div>

          <div style={{ background: '#111827', borderRadius: 12, border: '1px solid #1f2937', overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead style={{ background: '#1f2937', color: '#94a3b8', fontSize: 12, textTransform: 'uppercase' }}>
                <tr>
                  <th style={{ padding: '16px 20px' }}>File Name</th>
                  <th style={{ padding: '16px 20px' }}>Type</th>
                  <th style={{ padding: '16px 20px' }}>Size</th>
                  <th style={{ padding: '16px 20px' }}>Uploaded</th>
                  <th style={{ padding: '16px 20px' }}>Action</th>
                </tr>
              </thead>
              <tbody style={{ color: '#e2e8f0', fontSize: 14 }}>
                {loading ? (
                  <tr><td colSpan={5} style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>Refreshing Vault...</td></tr>
                ) : documents.length === 0 ? (
                  <tr><td colSpan={5} style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>No documents in this category.</td></tr>
                ) : (
                  documents.map((doc) => (
                    <tr key={doc.id} style={{ borderBottom: '1px solid #1f2937' }}>
                      <td style={{ padding: '16px 20px', fontWeight: 600 }}>{doc.name}</td>
                      <td style={{ padding: '16px 20px', color: '#94a3b8' }}>{doc.file_type?.split('/')[1]?.toUpperCase() || 'FILE'}</td>
                      <td style={{ padding: '16px 20px' }}>{formatSize(doc.size)}</td>
                      <td style={{ padding: '16px 20px', color: '#64748b' }}>{new Date(doc.created_at).toLocaleDateString()}</td>
                      <td style={{ padding: '16px 20px' }}>
<button
  onClick={() => documentApi.downloadDocument(doc.id, doc.name)}
  style={{ background: 'transparent', border: '1px solid #6366f1', color: '#818cf8', padding: '6px 12px', borderRadius: 6, fontSize: 13, cursor: 'pointer' }}
>
  Download
</button>
<button
  onClick={async () => {
    const versions = await documentApi.getDocumentVersions(doc.id);
    const versionList = versions.map((v: any) => `#${v.id} - ${new Date(v.uploaded_at).toLocaleDateString()}`).join('\n');
    const choice = prompt(`Versions for ${doc.name}:\n${versionList}\nEnter version ID to download:`);
    if (choice) {
      const selected = versions.find((v: any) => v.id.toString() === choice);
      if (selected) {
        await documentApi.downloadDocumentVersion(doc.id, selected.id, `${doc.name}_v${selected.version_number}`);
      } else {
        alert('Invalid version selected');
      }
    }
  }}
  style={{ marginLeft: '8px', background: 'transparent', border: '1px solid #10b981', color: '#10b981', padding: '6px 12px', borderRadius: 6, fontSize: 13, cursor: 'pointer' }}
>
  Versions
</button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
