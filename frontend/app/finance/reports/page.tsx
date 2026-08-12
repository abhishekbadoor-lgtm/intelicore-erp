"use client";

import { useEffect, useState, useRef } from 'react';
import { financeApi } from '@/lib/financeApi';
import { FileText, Download, BarChart2, TrendingDown, DollarSign, Calendar, Eye, Printer, RefreshCw, AlertCircle } from 'lucide-react';

interface TooltipState {
  show: boolean;
  x: number;
  y: number;
  title: string;
  content: string;
}

export default function FinanceReportsPage() {
  const [activeTab, setActiveTab] = useState<"analytics" | "odoo">("analytics");
  const [reportData, setReportData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [tooltip, setTooltip] = useState<TooltipState>({ show: false, x: 0, y: 0, title: '', content: '' });
  const containerRef = useRef<HTMLDivElement>(null);

  // Odoo Sync State
  const [odooStatus, setOdooStatus] = useState<any>({
    expenses_pending: 0,
    invoices_pending: 0,
    vendor_payments_pending: 0,
    last_synced_at: null,
    odoo_connected: false,
    odoo_url: ""
  });
  const [syncing, setSyncing] = useState<Record<string, boolean>>({
    expenses: false,
    invoices: false,
    payments: false,
    pull: false
  });

  useEffect(() => {
    loadReports();
  }, []);

  useEffect(() => {
    if (activeTab === "odoo") {
      loadOdooStatus();
    }
  }, [activeTab]);

  const loadOdooStatus = async () => {
    try {
      const data = await financeApi.getOdooSyncStatus();
      setOdooStatus(data);
    } catch (e) {
      console.error(e);
    }
  };

  const loadReports = async () => {
    setLoading(true);
    try {
      const data = await financeApi.getFinanceReports();
      setReportData(data);
    } catch (error) {
      console.error("Failed to fetch reports", error);
    } finally {
      setLoading(false);
    }
  };

  // Sync actions
  const handleSyncExpenses = async () => {
    setSyncing(prev => ({ ...prev, expenses: true }));
    try {
      const res = await financeApi.syncExpensesToOdoo();
      alert(`Synced ${res.synced} expenses successfully! Failed: ${res.failed}.`);
      loadOdooStatus();
    } catch (e: any) {
      alert(e.message || "Failed to sync expenses.");
    } finally {
      setSyncing(prev => ({ ...prev, expenses: false }));
    }
  };

  const handleSyncInvoices = async () => {
    setSyncing(prev => ({ ...prev, invoices: true }));
    try {
      const res = await financeApi.syncInvoicesToOdoo();
      alert(`Synced ${res.synced} invoices successfully! Failed: ${res.failed}.`);
      loadOdooStatus();
    } catch (e: any) {
      alert(e.message || "Failed to sync invoices.");
    } finally {
      setSyncing(prev => ({ ...prev, invoices: false }));
    }
  };

  const handleSyncPayments = async () => {
    setSyncing(prev => ({ ...prev, payments: true }));
    try {
      const res = await financeApi.syncVendorPaymentsToOdoo();
      alert(`Synced ${res.synced} payments successfully! Failed: ${res.failed}.`);
      loadOdooStatus();
    } catch (e: any) {
      alert(e.message || "Failed to sync vendor payments.");
    } finally {
      setSyncing(prev => ({ ...prev, payments: false }));
    }
  };

  const handlePullVendors = async () => {
    setSyncing(prev => ({ ...prev, pull: true }));
    try {
      const res = await financeApi.pullOdooVendors();
      alert(`Pulled ${res.pulled} and updated ${res.updated} vendors successfully!`);
      loadOdooStatus();
    } catch (e: any) {
      alert(e.message || "Failed to pull vendors from Odoo.");
    } finally {
      setSyncing(prev => ({ ...prev, pull: false }));
    }
  };

  const formatCurrency = (paise: number) => {
    return (paise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  };

  const handleExportCSV = () => {
    if (!reportData) return;
    const headers = "Month,Total Payroll Outflow (INR),Total Expenses Outflow (INR),Net Cash Flow (INR)\n";
    const rows = reportData.summary_table.map((row: any) => {
      const payroll = (row.payroll / 100).toFixed(2);
      const expenses = (row.expenses / 100).toFixed(2);
      const net = (row.net / 100).toFixed(2);
      return `"${row.month}",${payroll},${expenses},${net}`;
    }).join("\n");

    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `financial_report_${new Date().getFullYear()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading || !reportData) {
    return (
      <div style={{ height: '80vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#0f1117', color: '#64748b' }}>
        <div style={{ width: 40, height: 40, border: '4px solid #6366f1', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite', marginBottom: 16 }}></div>
        <div style={{ fontSize: 14 }}>Aggregating multi-month ledger matrices...</div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  // Calculate high values to scale SVG columns
  const maxPayroll = Math.max(...reportData.payroll_data, 100000);
  
  // Calculate maximum stacked expense sum per month
  const categoryKeys = Object.keys(reportData.expenses_by_category);
  const stackedTotals = Array.from({ length: 6 }, (_, idx) => 
    categoryKeys.reduce((acc, cat) => acc + reportData.expenses_by_category[cat][idx], 0)
  );
  const maxStackedExpense = Math.max(...stackedTotals, 100000);

  // Styling category color mappings
  const categoryColors: Record<string, string> = {
    Salary: '#818cf8',      // Indigo
    Travel: '#fb7185',      // Rose
    Office: '#38bdf8',      // Light Cyan
    Marketing: '#34d399',   // Emerald
    Other: '#f59e0b'        // Amber
  };

  return (
    <div ref={containerRef} style={{ padding: 40, maxWidth: 1200, margin: '0 auto', fontFamily: 'Inter, sans-serif' }}>
      
      {/* Exporter Style blocks */}
      <style>{`
        @media print {
          body { background: white !important; color: black !important; }
          aside, nav, .no-print, button { display: none !important; }
          main, div { box-shadow: none !important; background: transparent !important; color: black !important; padding: 0 !important; }
          h1, h2, h3, p, span, td, th { color: #1e293b !important; }
          svg rect { filter: none !important; opacity: 1 !important; }
          svg text { fill: #475569 !important; }
          .print-border { border: 1px solid #cbd5e1 !important; background: white !important; }
        }
      `}</style>

      {/* Floating Interactive Tooltip */}
      {tooltip.show && (
        <div style={{
          position: 'fixed', left: tooltip.x, top: tooltip.y, transform: 'translate(-50%, -100%)',
          zIndex: 1000, pointerEvents: 'none', background: '#1e293b', border: '1px solid #334155',
          borderRadius: 8, padding: '10px 14px', boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
          display: 'flex', flexDirection: 'column', gap: 4, transition: 'all 0.1s ease'
        }}>
          <div style={{ fontSize: 11, color: '#94a3b8', fontWeight: 600 }}>{tooltip.title}</div>
          <div style={{ fontSize: 14, color: '#fff', fontWeight: 800 }}>{tooltip.content}</div>
        </div>
      )}

      {/* Header Panel */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 40 }} className="no-print">
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 800, color: '#fff', letterSpacing: '-0.5px' }}>Financial Reports & Analytics</h1>
          <p style={{ color: '#94a3b8', marginTop: 4, fontSize: 14 }}>6-Month historical analysis of payroll payout trends and categorized operations spending</p>
        </div>
        
        {activeTab === "analytics" && (
          <div style={{ display: 'flex', gap: 12 }}>
            <button
              onClick={handleExportCSV}
              style={{
                padding: '10px 18px', borderRadius: 8, background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.08)', color: '#fff', fontSize: 13,
                fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
                transition: 'all 0.2s'
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
              onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
            >
              <Download size={16} />
              Export CSV
            </button>
            
            <button
              onClick={handlePrint}
              style={{
                padding: '10px 18px', borderRadius: 8, background: '#6366f1',
                border: 'none', color: '#fff', fontSize: 13, fontWeight: 700,
                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
                boxShadow: '0 4px 14px rgba(99,102,241,0.3)', transition: 'all 0.2s'
              }}
              onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-1px)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
            >
              <Printer size={16} />
              Print / PDF Report
            </button>
          </div>
        )}
      </div>

      {/* Tab Selectors */}
      <div style={{ display: "flex", gap: 12, borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: 16, marginBottom: 32 }} className="no-print">
        <button
          onClick={() => setActiveTab("analytics")}
          style={{
            padding: "8px 16px", borderRadius: 8, border: "none",
            background: activeTab === "analytics" ? "rgba(99,102,241,0.15)" : "transparent",
            color: activeTab === "analytics" ? "#818cf8" : "#94a3b8",
            fontWeight: activeTab === "analytics" ? 700 : 500,
            fontSize: 14, cursor: "pointer", transition: "all 0.15s"
          }}
        >
          Reports & Analytics
        </button>
        <button
          onClick={() => setActiveTab("odoo")}
          style={{
            padding: "8px 16px", borderRadius: 8, border: "none",
            background: activeTab === "odoo" ? "rgba(99,102,241,0.15)" : "transparent",
            color: activeTab === "odoo" ? "#818cf8" : "#94a3b8",
            fontWeight: activeTab === "odoo" ? 700 : 500,
            fontSize: 14, cursor: "pointer", transition: "all 0.15s"
          }}
        >
          Odoo Sync
        </button>
      </div>

      {/* Render based on Active Tab */}
      {activeTab === "analytics" ? (
        <>
          {/* KPI Sum Card Block */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24, marginBottom: 40 }}>
            <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 16, padding: 24 }} className="print-border">
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94a3b8', fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                <span>6-Month Payroll Outflow</span>
                <span>💰</span>
              </div>
              <div style={{ fontSize: 28, fontWeight: 900, color: '#818cf8', marginTop: 12 }}>
                {formatCurrency(reportData.payroll_data.reduce((a: number, b: number) => a + b, 0))}
              </div>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 16, padding: 24 }} className="print-border">
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94a3b8', fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                <span>6-Month Expense Outflow</span>
                <span>💸</span>
              </div>
              <div style={{ fontSize: 28, fontWeight: 900, color: '#fb7185', marginTop: 12 }}>
                {formatCurrency(reportData.expense_data.reduce((a: number, b: number) => a + b, 0))}
              </div>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 16, padding: 24 }} className="print-border">
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94a3b8', fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                <span>Net Financial Deficit</span>
                <span>📈</span>
              </div>
              <div style={{ fontSize: 28, fontWeight: 900, color: '#f43f5e', marginTop: 12 }}>
                {formatCurrency(reportData.summary_table.reduce((a: number, b: any) => a + b.net, 0))}
              </div>
            </div>
          </div>

          {/* SVG Analytical Charts Panel */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 32, marginBottom: 48 }}>
            
            {/* Chart 1: Payroll Trends */}
            <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: 28 }} className="print-border">
              <h3 style={{ fontSize: 16, fontWeight: 700, color: '#fff', marginBottom: 24, display: 'flex', alignItems: 'center', gap: 8 }}>
                <BarChart2 size={18} style={{ color: '#818cf8' }} />
                Monthly Payroll Totals
              </h3>
              
              <div style={{ height: 260, position: 'relative' }}>
                <svg width="100%" height="100%" viewBox="0 0 500 240" style={{ overflow: 'visible' }}>
                  {/* Grids */}
                  {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                    const y = 30 + 170 * (1 - ratio);
                    return (
                      <g key={idx}>
                        <line x1="50" y1={y} x2="480" y2={y} stroke="rgba(255,255,255,0.05)" strokeWidth="0.75" />
                        <text x="42" y={y + 4} fill="#64748b" fontSize="9" textAnchor="end" fontFamily="monospace">
                          {formatCurrency(maxPayroll * ratio)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Columns */}
                  {reportData.payroll_data.map((val: number, idx: number) => {
                    const barHeight = (val / maxPayroll) * 170;
                    const x = 70 + idx * 70;
                    const y = 200 - barHeight;
                    
                    return (
                      <g key={idx}>
                        <rect
                          x={x - 20}
                          y={30}
                          width="40"
                          height="170"
                          fill="transparent"
                          style={{ cursor: 'pointer' }}
                          onMouseEnter={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            setTooltip({
                              show: true,
                              x: rect.left + 20,
                              y: rect.top - 10,
                              title: `${reportData.months[idx]} (Payroll)`,
                              content: formatCurrency(val)
                            });
                          }}
                          onMouseLeave={() => setTooltip({ show: false, x:0, y:0, title:'', content:'' })}
                        />
                        <rect
                          x={x - 12}
                          y={y}
                          width="24"
                          height={Math.max(barHeight, 2)}
                          rx="4"
                          fill="url(#payrollGrad)"
                          opacity="0.85"
                          style={{ pointerEvents: 'none', transition: 'all 0.3s' }}
                        />
                        <text x={x} y="220" fill="#64748b" fontSize="10" textAnchor="middle">
                          {reportData.months[idx]}
                        </text>
                      </g>
                    );
                  })}

                  {/* Gradients */}
                  <defs>
                    <linearGradient id="payrollGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#818cf8" />
                      <stop offset="100%" stopColor="#4f46e5" />
                    </linearGradient>
                  </defs>
                </svg>
              </div>
            </div>

            {/* Chart 2: Stacked Expenses breakdown */}
            <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: 28 }} className="print-border">
              <h3 style={{ fontSize: 16, fontWeight: 700, color: '#fff', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                <TrendingDown size={18} style={{ color: '#fb7185' }} />
                Monthly Expenses by Category
              </h3>
              
              {/* Custom Legend */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
                {categoryKeys.map((cat) => (
                  <div key={cat} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: categoryColors[cat] }}></div>
                    <span style={{ fontSize: 10, color: '#94a3b8' }}>{cat}</span>
                  </div>
                ))}
              </div>

              <div style={{ height: 232, position: 'relative' }}>
                <svg width="100%" height="100%" viewBox="0 0 500 240" style={{ overflow: 'visible' }}>
                  {/* Grids */}
                  {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                    const y = 30 + 170 * (1 - ratio);
                    return (
                      <g key={idx}>
                        <line x1="50" y1={y} x2="480" y2={y} stroke="rgba(255,255,255,0.05)" strokeWidth="0.75" />
                        <text x="42" y={y + 4} fill="#64748b" fontSize="9" textAnchor="end" fontFamily="monospace">
                          {formatCurrency(maxStackedExpense * ratio)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Stacked Columns */}
                  {Array.from({ length: 6 }).map((_, idx) => {
                    const x = 70 + idx * 70;
                    let currentY = 200;

                    return (
                      <g key={idx}>
                        {/* Render stack bottom-to-top */}
                        {categoryKeys.map((cat) => {
                          const val = reportData.expenses_by_category[cat][idx];
                          if (val <= 0) return null;
                          const segmentHeight = (val / maxStackedExpense) * 170;
                          currentY -= segmentHeight;

                          return (
                            <g key={cat}>
                              <rect
                                x={x - 12}
                                y={currentY}
                                width="24"
                                height={segmentHeight}
                                fill={categoryColors[cat]}
                                opacity="0.85"
                                style={{ cursor: 'pointer' }}
                                onMouseEnter={(e) => {
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  setTooltip({
                                    show: true,
                                    x: rect.left + 12,
                                    y: rect.top - 10,
                                    title: `${reportData.months[idx]} (${cat})`,
                                    content: formatCurrency(val)
                                  });
                                }}
                                onMouseLeave={() => setTooltip({ show: false, x:0, y:0, title:'', content:'' })}
                              />
                            </g>
                          );
                        })}
                        <text x={x} y="220" fill="#64748b" fontSize="10" textAnchor="middle">
                          {reportData.months[idx]}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

          </div>

          {/* Aggregate summary table */}
          <div style={{ background: '#111827', borderRadius: 16, border: '1px solid #1f2937', overflow: 'hidden' }} className="print-border">
            <div style={{ padding: '20px 24px', borderBottom: '1px solid #1f2937' }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: '#fff' }}>6-Month Ledger Aggregation</h3>
            </div>
            
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead style={{ background: '#1f2937', color: '#94a3b8', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                <tr>
                  <th style={{ padding: '16px 24px' }}>Reporting Month</th>
                  <th style={{ padding: '16px 24px' }}>Total Payroll Outflow</th>
                  <th style={{ padding: '16px 24px' }}>Total Expenses Outflow</th>
                  <th style={{ padding: '16px 24px' }}>Net Cash Deficit (Outflow)</th>
                </tr>
              </thead>
              <tbody style={{ color: '#e2e8f0', fontSize: 14 }}>
                {reportData.summary_table.map((row: any, idx: number) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #1f2937' }}>
                    <td style={{ padding: '16px 24px', fontWeight: 600 }}>{row.month}</td>
                    <td style={{ padding: '16px 24px', color: '#818cf8', fontWeight: 500 }}>{formatCurrency(row.payroll)}</td>
                    <td style={{ padding: '16px 24px', color: '#fb7185', fontWeight: 500 }}>{formatCurrency(row.expenses)}</td>
                    <td style={{ padding: '16px 24px', color: '#f43f5e', fontWeight: 700 }}>{formatCurrency(row.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        /* Tab 2: Odoo Sync Panel */
        <div>
          {/* Connection Status Header */}
          <div style={{
            background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)",
            borderRadius: 24, padding: "24px 32px", marginBottom: 32, display: "flex",
            justifyContent: "space-between", alignItems: "center"
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div style={{
                width: 12, height: 12, borderRadius: "50%",
                background: odooStatus.odoo_connected ? "#10b981" : "#ef4444",
                boxShadow: `0 0 10px ${odooStatus.odoo_connected ? "#10b981" : "#ef4444"}`
              }}></div>
              <div>
                <div style={{ fontSize: 16, fontWeight: 800, color: "#fff" }}>
                  {odooStatus.odoo_connected ? "Odoo Connected" : "Odoo Not Connected"}
                </div>
                <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 4 }}>
                  {odooStatus.odoo_connected 
                    ? `Instance URL: ${odooStatus.odoo_url}` 
                    : "No Odoo XML-RPC configurations found in the environment."}
                </div>
              </div>
            </div>
            
            <button
              onClick={loadOdooStatus}
              style={{
                padding: "8px 16px", borderRadius: 8, background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.08)", color: "#fff", fontSize: 12,
                fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6
              }}
            >
              <RefreshCw size={12} /> Refresh
            </button>
          </div>

          {!odooStatus.odoo_connected && (
            <div style={{
              background: "rgba(239,68,68,0.05)", border: "1px solid rgba(239,68,68,0.15)",
              borderRadius: 16, padding: "16px 24px", color: "#f87171", fontSize: 13,
              marginBottom: 32, display: "flex", gap: 12, alignItems: "center"
            }}>
              <AlertCircle size={18} />
              <span>Odoo integration is not configured. Contact your system administrator to set up the connection.</span>
            </div>
          )}

          {/* Sync Status Cards */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 24, marginBottom: 40 }}>
            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, padding: 24 }}>
              <div style={{ color: "#94a3b8", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px" }}>Expenses Pending Sync</div>
              <div style={{ fontSize: 24, fontWeight: 900, color: "#fff", marginTop: 12 }}>{odooStatus.expenses_pending}</div>
            </div>
            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, padding: 24 }}>
              <div style={{ color: "#94a3b8", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px" }}>Invoices Pending Sync</div>
              <div style={{ fontSize: 24, fontWeight: 900, color: "#fff", marginTop: 12 }}>{odooStatus.invoices_pending}</div>
            </div>
            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, padding: 24 }}>
              <div style={{ color: "#94a3b8", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px" }}>Vendor Payments Pending</div>
              <div style={{ fontSize: 24, fontWeight: 900, color: "#fff", marginTop: 12 }}>{odooStatus.vendor_payments_pending}</div>
            </div>
            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, padding: 24 }}>
              <div style={{ color: "#94a3b8", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px" }}>Last Synced At</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#e2e8f0", marginTop: 16 }}>
                {odooStatus.last_synced_at ? new Date(odooStatus.last_synced_at).toLocaleString() : "Never"}
              </div>
            </div>
          </div>

          {/* Action Buttons Grid */}
          <div style={{ background: "#111827", borderRadius: 20, border: "1px solid #1f2937", padding: 32 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: "#fff", marginBottom: 24, marginTop: 0 }}>Sync Command Console</h3>
            
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
              {/* Sync Expenses */}
              <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 16, padding: 20, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "#fff" }}>Sync Expenses</div>
                  <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 4 }}>Sync all pending approved expenses to Odoo hr.expense records.</div>
                </div>
                <button
                  disabled={!odooStatus.odoo_connected || odooStatus.expenses_pending === 0 || syncing.expenses}
                  onClick={handleSyncExpenses}
                  style={{
                    padding: "10px 16px", borderRadius: 8, background: "#6366f1", color: "white", border: "none",
                    fontSize: 12, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 8,
                    opacity: (!odooStatus.odoo_connected || odooStatus.expenses_pending === 0 || syncing.expenses) ? 0.4 : 1
                  }}
                >
                  {syncing.expenses ? "Syncing..." : "Sync Expenses"}
                </button>
              </div>

              {/* Sync Invoices */}
              <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 16, padding: 20, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "#fff" }}>Sync Invoices / Orders</div>
                  <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 4 }}>Sync all pending client orders to Odoo account.move invoices.</div>
                </div>
                <button
                  disabled={!odooStatus.odoo_connected || odooStatus.invoices_pending === 0 || syncing.invoices}
                  onClick={handleSyncInvoices}
                  style={{
                    padding: "10px 16px", borderRadius: 8, background: "#6366f1", color: "white", border: "none",
                    fontSize: 12, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 8,
                    opacity: (!odooStatus.odoo_connected || odooStatus.invoices_pending === 0 || syncing.invoices) ? 0.4 : 1
                  }}
                >
                  {syncing.invoices ? "Syncing..." : "Sync Invoices"}
                </button>
              </div>

              {/* Sync Vendor Payments */}
              <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 16, padding: 20, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "#fff" }}>Sync Vendor Payments</div>
                  <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 4 }}>Sync completed vendor payments to Odoo account.payment records.</div>
                </div>
                <button
                  disabled={!odooStatus.odoo_connected || odooStatus.vendor_payments_pending === 0 || syncing.payments}
                  onClick={handleSyncPayments}
                  style={{
                    padding: "10px 16px", borderRadius: 8, background: "#6366f1", color: "white", border: "none",
                    fontSize: 12, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 8,
                    opacity: (!odooStatus.odoo_connected || odooStatus.vendor_payments_pending === 0 || syncing.payments) ? 0.4 : 1
                  }}
                >
                  {syncing.payments ? "Syncing..." : "Sync Payments"}
                </button>
              </div>

              {/* Pull Vendors */}
              <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 16, padding: 20, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "#fff" }}>Pull Odoo Vendors</div>
                  <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 4 }}>Pull and sync supplier partner lists from Odoo to local ERP cache.</div>
                </div>
                <button
                  disabled={!odooStatus.odoo_connected || syncing.pull}
                  onClick={handlePullVendors}
                  style={{
                    padding: "10px 16px", borderRadius: 8, background: "#10b981", color: "white", border: "none",
                    fontSize: 12, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 8,
                    opacity: (!odooStatus.odoo_connected || syncing.pull) ? 0.4 : 1
                  }}
                >
                  {syncing.pull ? "Pulling..." : "Pull Vendors"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
