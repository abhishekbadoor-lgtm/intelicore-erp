"use client";

import { useEffect, useState } from 'react';
import { financeApi } from '@/lib/financeApi';
import { Eye, Download } from 'lucide-react';

export default function PayrollPage() {
  const [payrollRecords, setPayrollRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    fetchPayroll();
  }, []);

  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [viewingId, setViewingId] = useState<number | null>(null);

  const handleViewPayslip = async (recordId: number, code: string) => {
    setViewingId(recordId);
    try {
      const blob = await financeApi.downloadPayslip(recordId);
      const url = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
      window.open(url, '_blank');
    } catch (error) {
      console.error('Failed to view payslip', error);
      alert('Error fetching payslip PDF.');
    } finally {
      setViewingId(null);
    }
  };

  const handleDownloadPayslip = async (recordId: number, code: string) => {
    setDownloadingId(recordId);
    try {
      const blob = await financeApi.downloadPayslip(recordId);
      const url = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `payslip_${code}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
    } catch (error) {
      console.error('Failed to download payslip', error);
      alert('Error fetching payslip PDF.');
    } finally {
      setDownloadingId(null);
    }
  };

  const fetchPayroll = async () => {
    try {
      const data = await financeApi.getPayroll();
      setPayrollRecords(data);
    } catch (error) {
      console.error('Failed to fetch payroll', error);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await financeApi.generatePayroll(month, year);
      alert('Payroll generated successfully!');
      fetchPayroll();
    } catch (error) {
      console.error('Failed to generate payroll', error);
      alert('Error generating payroll. Check if already generated.');
    } finally {
      setGenerating(false);
    }
  };

  const formatCurrency = (paise: number) => {
    return (paise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
  };

  return (
    <div style={{ padding: 40 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 700 }}>Payroll Management</h1>
          <p style={{ color: '#94a3b8' }}>Generate and manage employee salaries</p>
        </div>
        
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', background: '#1e293b', padding: 16, borderRadius: 12, border: '1px solid #334155' }}>
          <select value={month} onChange={(e) => setMonth(parseInt(e.target.value))} style={{ background: '#0f172a', color: 'white', border: '1px solid #475569', padding: '8px', borderRadius: 6 }}>
            {Array.from({ length: 12 }, (_, i) => <option key={i+1} value={i+1}>{new Date(0, i).toLocaleString('default', { month: 'long' })}</option>)}
          </select>
          <input type="number" value={year} onChange={(e) => setYear(parseInt(e.target.value))} style={{ width: 80, background: '#0f172a', color: 'white', border: '1px solid #475569', padding: '8px', borderRadius: 6 }} />
          <button 
            onClick={handleGenerate} 
            disabled={generating}
            style={{ padding: '8px 16px', borderRadius: 6, background: '#6366f1', color: 'white', border: 'none', fontWeight: 600, cursor: 'pointer', opacity: generating ? 0.5 : 1 }}
          >
            {generating ? 'Generating...' : 'Generate Payroll'}
          </button>
        </div>
      </div>

      <div style={{ background: '#111827', borderRadius: 12, border: '1px solid #1f2937', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead style={{ background: '#1f2937', color: '#94a3b8', fontSize: 12, textTransform: 'uppercase' }}>
            <tr>
              <th style={{ padding: '16px 20px' }}>Employee</th>
              <th style={{ padding: '16px 20px' }}>Period</th>
              <th style={{ padding: '16px 20px' }}>Base Salary</th>
              <th style={{ padding: '16px 20px' }}>Attendance</th>
              <th style={{ padding: '16px 20px' }}>Deductions</th>
              <th style={{ padding: '16px 20px' }}>Net Salary</th>
              <th style={{ padding: '16px 20px' }}>Status</th>
              <th style={{ padding: '16px 20px' }}>Actions</th>
            </tr>
          </thead>
          <tbody style={{ color: '#e2e8f0', fontSize: 14 }}>
            {payrollRecords.length === 0 ? (
              <tr><td colSpan={8} style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>No payroll records found.</td></tr>
            ) : (
              payrollRecords.map((record) => (
                <tr key={record.id} style={{ borderBottom: '1px solid #1f2937' }}>
                  <td style={{ padding: '16px 20px' }}>
                    <div style={{ fontWeight: 600 }}>{record.employee?.user?.name || `Emp #${record.employee_id}`}</div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>{record.employee?.employee_code}</div>
                  </td>
                  <td style={{ padding: '16px 20px' }}>{new Date(0, record.month-1).toLocaleString('default', { month: 'short' })} {record.year}</td>
                  <td style={{ padding: '16px 20px' }}>{formatCurrency(record.base_salary)}</td>
                  <td style={{ padding: '16px 20px' }}>
                    <span style={{ color: '#10b981' }}>{record.days_present}P</span> / 
                    <span style={{ color: '#ef4444' }}> {record.days_absent}A</span>
                  </td>
                  <td style={{ padding: '16px 20px', color: '#f87171' }}>-{formatCurrency(record.deductions)}</td>
                  <td style={{ padding: '16px 20px', fontWeight: 700, color: '#818cf8' }}>{formatCurrency(record.net_salary)}</td>
                  <td style={{ padding: '16px 20px' }}>
                    <span style={{ padding: '4px 8px', borderRadius: 4, background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', fontSize: 11, fontWeight: 700 }}>{record.status}</span>
                  </td>
                  <td style={{ padding: '16px 20px' }}>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button 
                        onClick={() => handleViewPayslip(record.id, record.employee?.employee_code || record.employee_id.toString())}
                        disabled={viewingId === record.id || downloadingId === record.id}
                        style={{ 
                          padding: '6px 12px', 
                          background: viewingId === record.id ? 'rgba(99, 102, 241, 0.05)' : 'rgba(99, 102, 241, 0.15)', 
                          color: viewingId === record.id ? '#64748b' : '#818cf8', 
                          border: '1px solid rgba(99,102,241,0.3)', 
                          borderRadius: 6, 
                          fontSize: 12, 
                          cursor: (viewingId === record.id || downloadingId === record.id) ? 'not-allowed' : 'pointer', 
                          display: 'flex', 
                          alignItems: 'center', 
                          gap: 6,
                          transition: 'all 0.2s' 
                        }}
                      >
                        <Eye size={14} />
                        {viewingId === record.id ? '⏳ Opening' : 'View'}
                      </button>
                      <button 
                        onClick={() => handleDownloadPayslip(record.id, record.employee?.employee_code || record.employee_id.toString())}
                        disabled={downloadingId === record.id || viewingId === record.id}
                        style={{ 
                          padding: '6px 12px', 
                          background: downloadingId === record.id ? 'rgba(16, 185, 129, 0.05)' : 'rgba(16, 185, 129, 0.15)', 
                          color: downloadingId === record.id ? '#64748b' : '#34d399', 
                          border: '1px solid rgba(16, 185, 129, 0.3)', 
                          borderRadius: 6, 
                          fontSize: 12, 
                          cursor: (downloadingId === record.id || viewingId === record.id) ? 'not-allowed' : 'pointer', 
                          display: 'flex', 
                          alignItems: 'center', 
                          gap: 6,
                          transition: 'all 0.2s' 
                        }}
                      >
                        <Download size={14} />
                        {downloadingId === record.id ? '⏳ Downloading' : 'Download'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
