"use client";

import { useEffect, useState } from 'react';
import { salesApi } from '@/lib/salesApi';

interface Customer {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ name: '', email: '', phone: '', address: '' });
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetchCustomers();
  }, []);

  const fetchCustomers = async () => {
    try {
      const data = await salesApi.getCustomers();
      setCustomers(data);
    } catch (error) {
      console.error('Failed to fetch customers', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await salesApi.createCustomer(newCustomer);
      setShowModal(false);
      setNewCustomer({ name: '', email: '', phone: '', address: '' });
      fetchCustomers();
    } catch (error) {
      console.error('Failed to create customer', error);
    }
  };

  // Search Filter
  const filteredCustomers = customers.filter(c => {
    const q = searchQuery.toLowerCase();
    return !q || 
      c.name.toLowerCase().includes(q) || 
      (c.email || '').toLowerCase().includes(q) || 
      (c.phone || '').includes(q);
  });

  return (
    <>
      <style>{`
        @keyframes fadeIn { from { opacity:0; transform:translateY(-8px); } to { opacity:1; transform:translateY(0); } }
        input:focus, textarea:focus { border-color: #6366f1 !important; box-shadow: 0 0 0 3px rgba(99,102,241,0.15); }
        .row-hover:hover { background: rgba(255,255,255,0.02) !important; }
      `}</style>

      {/* Main Customers Page Container */}
      <div style={{ padding: '72px 40px 40px', maxWidth: 1000, margin: '0 auto', fontFamily: "'Outfit', 'Inter', sans-serif" }}>
        
        {/* Header Section */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 36 }}>
          <div>
            <h1 style={{ fontSize: 32, fontWeight: 800, margin: 0, background: 'linear-gradient(135deg, #fff 0%, #cbd5e1 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', letterSpacing: '-0.5px' }}>
              Customer Directory
            </h1>
            <p style={{ color: '#64748b', fontSize: 14, margin: '6px 0 0' }}>Manage client profiles, transaction details, and company communications</p>
          </div>
          <button
            onClick={() => setShowModal(true)}
            style={{
              padding: '12px 24px', borderRadius: 10, background: 'linear-gradient(135deg, #6366f1, #4f46e5)', color: 'white',
              border: 'none', fontWeight: 700, cursor: 'pointer', fontSize: 14, boxShadow: '0 4px 14px rgba(99,102,241,0.4)',
              transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: 6
            }}
            onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-1px)'}
            onMouseLeave={e => e.currentTarget.style.transform = 'none'}
          >
            <span style={{ fontSize: 18, lineHeight: 1 }}>+</span> Add Customer
          </button>
        </div>

        {/* Customer Directory Statistics */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20, marginBottom: 36 }}>
          {[
            { label: 'Total Enrolled Clients', value: customers.length, icon: '👥', color: '#6366f1' },
            { label: 'Active Contact Rates', value: `${customers.length > 0 ? Math.round((customers.filter(c => c.email).length / customers.length) * 100) : 100}%`, icon: '📞', color: '#10b981' },
            { label: 'Primary Geographies', value: Array.from(new Set(customers.map(c => c.address?.split(',').pop()?.trim()).filter(Boolean))).length || 1, icon: '📍', color: '#a78bfa' }
          ].map((kpi, idx) => (
            <div
              key={idx}
              style={{
                background: 'rgba(30,41,59,0.4)', backdropFilter: 'blur(12px)', borderRadius: 16,
                padding: '20px 24px', border: '1px solid rgba(255,255,255,0.05)', display: 'flex',
                alignItems: 'center', gap: 16
              }}
            >
              <div style={{ fontSize: 22, width: 44, height: 44, borderRadius: 10, background: `${kpi.color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: kpi.color }}>
                {kpi.icon}
              </div>
              <div>
                <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{kpi.label}</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: '#f1f5f9', marginTop: 2 }}>{kpi.value}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Search Input Bar */}
        <div style={{ position: 'relative', marginBottom: 24 }}>
          <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }}>🔍</span>
          <input
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search by full name, phone number, email address..."
            style={{
              width: '100%', padding: '12px 14px 12px 40px', borderRadius: 10,
              background: '#0f172a', border: '1px solid #334155', color: 'white',
              fontSize: 14, outline: 'none', boxSizing: 'border-box', transition: 'all 0.2s'
            }}
          />
        </div>

        {/* Directory list tables */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '60px 0', color: '#64748b' }}>⏳ Loading customer directory...</div>
        ) : (
          <div style={{ background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(16px)', borderRadius: 16, border: '1px solid rgba(255,255,255,0.05)', overflow: 'hidden', boxShadow: '0 8px 32px rgba(0,0,0,0.3)' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: 'rgba(30,41,59,0.7)', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <th style={{ padding: '16px 24px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Client Info</th>
                  <th style={{ padding: '16px 24px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Contact Phone</th>
                  <th style={{ padding: '16px 24px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Billing Address</th>
                </tr>
              </thead>
              <tbody style={{ color: '#cbd5e1', fontSize: 14 }}>
                {filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={3} style={{ padding: '60px 24px', textAlign: 'center', color: '#475569' }}>
                      <div style={{ fontSize: 36, marginBottom: 12 }}>👤</div>
                      No clients found in the directory.
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.map((customer) => (
                    <tr key={customer.id} className="row-hover" style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', transition: 'background 0.15s' }}>
                      <td style={{ padding: '18px 24px' }}>
                        <div style={{ fontWeight: 700, color: '#f1f5f9', fontSize: 15 }}>{customer.name}</div>
                        <div style={{ fontSize: 12, color: '#818cf8', marginTop: 3 }}>{customer.email || 'No Email Registered'}</div>
                      </td>
                      <td style={{ padding: '18px 24px', fontWeight: 600 }}>
                        {customer.phone || (
                          <span style={{ fontStyle: 'italic', color: '#475569', fontSize: 12 }}>— No phone —</span>
                        )}
                      </td>
                      <td style={{ padding: '18px 24px', color: '#94a3b8', fontSize: 13, lineHeight: 1.5, maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {customer.address || (
                          <span style={{ fontStyle: 'italic', color: '#334155' }}>N/A</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Premium Modal Dialog: Add Customer */}
        {showModal && (
          <div
            className="fixed inset-0 z-[999] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
            onClick={e => { if (e.target === e.currentTarget) setShowModal(false); }}
          >
            <div
              style={{
                background: '#1e293b', padding: '32px 36px', borderRadius: 20, width: '100%',
                maxWidth: 480, border: '1px solid rgba(99,102,241,0.25)', boxShadow: '0 24px 64px rgba(0,0,0,0.5)',
                animation: 'fadeIn 0.25s ease'
              }}
            >
              <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 6, color: '#f8fafc' }}>Enrol Customer</h2>
              <p style={{ color: '#64748b', fontSize: 13, marginBottom: 24 }}>Add a client profile to facilitate orders and invoice details.</p>
              
              <form onSubmit={handleCreate}>
                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: 'block', marginBottom: 8, fontSize: 12, color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase' }}>Full Name *</label>
                  <input
                    required
                    value={newCustomer.name}
                    onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
                    style={{
                      width: '100%', padding: '10px 12px', borderRadius: 8, background: '#0f172a',
                      border: '1px solid #334155', color: 'white', fontSize: 14, outline: 'none', boxSizing: 'border-box'
                    }}
                  />
                </div>
                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: 'block', marginBottom: 8, fontSize: 12, color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase' }}>Email Address</label>
                  <input
                    type="email"
                    value={newCustomer.email}
                    onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })}
                    style={{
                      width: '100%', padding: '10px 12px', borderRadius: 8, background: '#0f172a',
                      border: '1px solid #334155', color: 'white', fontSize: 14, outline: 'none', boxSizing: 'border-box'
                    }}
                  />
                </div>
                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: 'block', marginBottom: 8, fontSize: 12, color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase' }}>Phone Number</label>
                  <input
                    value={newCustomer.phone}
                    onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
                    style={{
                      width: '100%', padding: '10px 12px', borderRadius: 8, background: '#0f172a',
                      border: '1px solid #334155', color: 'white', fontSize: 14, outline: 'none', boxSizing: 'border-box'
                    }}
                  />
                </div>
                <div style={{ marginBottom: 28 }}>
                  <label style={{ display: 'block', marginBottom: 8, fontSize: 12, color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase' }}>Billing Address</label>
                  <textarea
                    value={newCustomer.address}
                    onChange={(e) => setNewCustomer({ ...newCustomer, address: e.target.value })}
                    style={{
                      width: '100%', padding: '10px 12px', borderRadius: 8, background: '#0f172a',
                      border: '1px solid #334155', color: 'white', fontSize: 14, outline: 'none',
                      minHeight: 80, boxSizing: 'border-box', resize: 'vertical'
                    }}
                  />
                </div>
                <div style={{ display: 'flex', gap: 12 }}>
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    style={{
                      flex: 1, padding: '12px', borderRadius: 10, background: 'transparent',
                      border: '1px solid #334155', color: '#94a3b8', fontWeight: 600, cursor: 'pointer', fontSize: 13
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    style={{
                      flex: 1, padding: '12px', borderRadius: 10, background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
                      border: 'none', color: 'white', fontWeight: 700, cursor: 'pointer', fontSize: 13,
                      boxShadow: '0 4px 14px rgba(99,102,241,0.3)'
                    }}
                  >
                    Save Customer
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
