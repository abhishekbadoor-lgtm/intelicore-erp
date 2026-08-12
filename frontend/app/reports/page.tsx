"use client";

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { analyticsApi, HRAnalytics, FinanceAnalytics, InventoryAnalytics, SalesAnalytics, CombinedSummary } from '@/lib/analyticsApi';
import LogoutButton from '@/components/LogoutButton';

// ── Types ───────────────────────────────────────────────────────────────────
type TabId = 'hr' | 'finance' | 'inventory' | 'sales';

interface ChartDataPoint {
    label: string;
    value: number;
}

interface MultiChartDataPoint {
    label: string;
    additions: number;
    deductions: number;
}

// ── Currency Formatter ───────────────────────────────────────────────────────
const formatCurrency = (paise: number) =>
    (paise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

// ── Date Formatter ───────────────────────────────────────────────────────────
const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleString('en-IN', { day: '2-digit', month: 'short' });

// ── Reusable Custom Tooltip ──────────────────────────────────────────────────
interface TooltipState {
    show: boolean;
    x: number;
    y: number;
    title: string;
    content: string;
}

// ── REUSABLE SVG BAR CHART ───────────────────────────────────────────────────
interface BarChartProps {
    data: ChartDataPoint[];
    color: string;
    formatter?: (val: number) => string;
    onHover: (state: TooltipState) => void;
}

function SVGBarChart({ data, color, formatter = (val) => String(val), onHover }: BarChartProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(600);
    const height = 240;
    const padding = { top: 20, right: 20, bottom: 45, left: 60 };

    useEffect(() => {
        if (!containerRef.current) return;
        const resizeObserver = new ResizeObserver((entries) => {
            for (let entry of entries) {
                setWidth(Math.max(entry.contentRect.width, 300));
            }
        });
        resizeObserver.observe(containerRef.current);
        return () => resizeObserver.disconnect();
    }, []);

    if (data.length === 0) {
        return (
            <div style={{ height: height, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: 14 }}>
                No comparison data available
            </div>
        );
    }

    const maxVal = Math.max(...data.map(d => d.value), 1);
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;
    const barSpacing = chartWidth / data.length;
    const barWidth = Math.max(barSpacing * 0.6, 12);

    return (
        <div ref={containerRef} style={{ width: '100%', position: 'relative' }}>
            <svg width={width} height={height} style={{ overflow: 'visible' }}>
                {/* Horizontal Gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                    const y = padding.top + chartHeight * (1 - ratio);
                    const gridVal = maxVal * ratio;
                    return (
                        <g key={idx}>
                            <line
                                x1={padding.left}
                                y1={y}
                                x2={width - padding.right}
                                y2={y}
                                stroke="rgba(255,255,255,0.05)"
                                strokeWidth="1"
                            />
                            <text
                                x={padding.left - 10}
                                y={y + 4}
                                fill="#64748b"
                                fontSize="10"
                                textAnchor="end"
                                fontFamily="monospace"
                            >
                                {formatter(gridVal)}
                            </text>
                        </g>
                    );
                })}

                {/* Bars */}
                {data.map((item, idx) => {
                    const barHeight = (item.value / maxVal) * chartHeight;
                    const x = padding.left + (idx * barSpacing) + (barSpacing - barWidth) / 2;
                    const y = padding.top + chartHeight - barHeight;

                    return (
                        <g key={idx}>
                            {/* Interactive Hover Area */}
                            <rect
                                x={padding.left + idx * barSpacing}
                                y={padding.top}
                                width={barSpacing}
                                height={chartHeight}
                                fill="transparent"
                                style={{ cursor: 'pointer' }}
                                onMouseEnter={(e) => {
                                    const rect = e.currentTarget.getBoundingClientRect();
                                    const parentRect = containerRef.current?.getBoundingClientRect();
                                    const tooltipX = rect.left - (parentRect?.left || 0) + barSpacing / 2;
                                    const tooltipY = rect.top - (parentRect?.top || 0) - 10;
                                    onHover({
                                        show: true,
                                        x: tooltipX,
                                        y: tooltipY,
                                        title: item.label,
                                        content: formatter(item.value)
                                    });
                                }}
                                onMouseLeave={() => {
                                    onHover({ show: false, x: 0, y: 0, title: '', content: '' });
                                }}
                            />
                            {/* Visible Bar */}
                            <rect
                                x={x}
                                y={y}
                                width={barWidth}
                                height={Math.max(barHeight, 3)}
                                rx={4}
                                fill={color}
                                style={{ pointerEvents: 'none', transition: 'all 0.3s ease' }}
                                opacity="0.85"
                            />
                            {/* Label */}
                            <text
                                x={padding.left + idx * barSpacing + barSpacing / 2}
                                y={height - padding.bottom + 20}
                                fill="#64748b"
                                fontSize="10"
                                textAnchor="middle"
                                transform={`rotate(0, ${padding.left + idx * barSpacing + barSpacing / 2}, ${height - padding.bottom + 20})`}
                                style={{ pointerEvents: 'none' }}
                            >
                                {item.label.length > 10 ? item.label.substring(0, 9) + '..' : item.label}
                            </text>
                        </g>
                    );
                })}
            </svg>
        </div>
    );
}

// ── REUSABLE SVG LINE CHART ──────────────────────────────────────────────────
interface LineChartProps {
    data: ChartDataPoint[];
    color: string;
    formatter?: (val: number) => string;
    onHover: (state: TooltipState) => void;
}

function SVGLineChart({ data, color, formatter = (val) => String(val), onHover }: LineChartProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(600);
    const height = 240;
    const padding = { top: 20, right: 20, bottom: 45, left: 60 };

    useEffect(() => {
        if (!containerRef.current) return;
        const resizeObserver = new ResizeObserver((entries) => {
            for (let entry of entries) {
                setWidth(Math.max(entry.contentRect.width, 300));
            }
        });
        resizeObserver.observe(containerRef.current);
        return () => resizeObserver.disconnect();
    }, []);

    if (data.length === 0) {
        return (
            <div style={{ height: height, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: 14 }}>
                No trend data available this month
            </div>
        );
    }

    const maxVal = Math.max(...data.map(d => d.value), 1);
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;
    const stepX = chartWidth / Math.max(data.length - 1, 1);

    // Build SVG Path
    const points = data.map((d, idx) => {
        const x = padding.left + idx * stepX;
        const y = padding.top + chartHeight - (d.value / maxVal) * chartHeight;
        return { x, y, label: d.label, val: d.value };
    });

    const pathData = points.reduce((path, pt, idx) => {
        return path + `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y} `;
    }, '');

    // Area path closed under the line
    const areaPathData = points.length > 0
        ? `${pathData} L ${points[points.length - 1].x} ${padding.top + chartHeight} L ${points[0].x} ${padding.top + chartHeight} Z`
        : '';

    return (
        <div ref={containerRef} style={{ width: '100%', position: 'relative' }}>
            <svg width={width} height={height} style={{ overflow: 'visible' }}>
                <defs>
                    <linearGradient id={`grad-${color}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={color} stopOpacity="0.25" />
                        <stop offset="100%" stopColor={color} stopOpacity="0.0" />
                    </linearGradient>
                </defs>

                {/* Horizontal Gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                    const y = padding.top + chartHeight * (1 - ratio);
                    const gridVal = maxVal * ratio;
                    return (
                        <g key={idx}>
                            <line
                                x1={padding.left}
                                y1={y}
                                x2={width - padding.right}
                                y2={y}
                                stroke="rgba(255,255,255,0.05)"
                                strokeWidth="1"
                            />
                            <text
                                x={padding.left - 10}
                                y={y + 4}
                                fill="#64748b"
                                fontSize="10"
                                textAnchor="end"
                                fontFamily="monospace"
                            >
                                {formatter(gridVal)}
                            </text>
                        </g>
                    );
                })}

                {/* Area under the line */}
                {areaPathData && (
                    <path
                        d={areaPathData}
                        fill={`url(#grad-${color})`}
                        style={{ pointerEvents: 'none' }}
                    />
                )}

                {/* Main line path */}
                {pathData && (
                    <path
                        d={pathData}
                        fill="none"
                        stroke={color}
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        style={{ pointerEvents: 'none' }}
                    />
                )}

                {/* Interactive Points */}
                {points.map((pt, idx) => {
                    // Show dates for every 3rd/5th element to avoid clutter
                    const showLabel = points.length < 10 || idx % Math.ceil(points.length / 8) === 0 || idx === points.length - 1;

                    return (
                        <g key={idx}>
                            {/* Hover zone */}
                            <circle
                                cx={pt.x}
                                cy={pt.y}
                                r={12}
                                fill="transparent"
                                style={{ cursor: 'pointer' }}
                                onMouseEnter={(e) => {
                                    const rect = e.currentTarget.getBoundingClientRect();
                                    const parentRect = containerRef.current?.getBoundingClientRect();
                                    const tooltipX = rect.left - (parentRect?.left || 0) + 6;
                                    const tooltipY = rect.top - (parentRect?.top || 0) - 10;
                                    onHover({
                                        show: true,
                                        x: tooltipX,
                                        y: tooltipY,
                                        title: pt.label,
                                        content: formatter(pt.val)
                                    });
                                }}
                                onMouseLeave={() => {
                                    onHover({ show: false, x: 0, y: 0, title: '', content: '' });
                                }}
                            />
                            {/* Visible dot */}
                            <circle
                                cx={pt.x}
                                cy={pt.y}
                                r={4}
                                fill="#1e293b"
                                stroke={color}
                                strokeWidth={2}
                                style={{ pointerEvents: 'none' }}
                            />
                            {/* Date Label */}
                            {showLabel && (
                                <text
                                    x={pt.x}
                                    y={height - padding.bottom + 20}
                                    fill="#64748b"
                                    fontSize="10"
                                    textAnchor="middle"
                                    style={{ pointerEvents: 'none' }}
                                >
                                    {pt.label}
                                </text>
                            )}
                        </g>
                    );
                })}
            </svg>
        </div>
    );
}

// ── REUSABLE SVG DUAL LINE CHART (For stock additions vs deductions) ────────
interface DualLineChartProps {
    data: MultiChartDataPoint[];
    onHover: (state: TooltipState) => void;
}

function SVGDualLineChart({ data, onHover }: DualLineChartProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(600);
    const height = 240;
    const padding = { top: 20, right: 20, bottom: 45, left: 60 };

    useEffect(() => {
        if (!containerRef.current) return;
        const resizeObserver = new ResizeObserver((entries) => {
            for (let entry of entries) {
                setWidth(Math.max(entry.contentRect.width, 300));
            }
        });
        resizeObserver.observe(containerRef.current);
        return () => resizeObserver.disconnect();
    }, []);

    if (data.length === 0) {
        return (
            <div style={{ height: height, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: 14 }}>
                No movement history this month
            </div>
        );
    }

    const maxVal = Math.max(...data.map(d => Math.max(d.additions, d.deductions)), 1);
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;
    const stepX = chartWidth / Math.max(data.length - 1, 1);

    const addPoints = data.map((d, idx) => ({
        x: padding.left + idx * stepX,
        y: padding.top + chartHeight - (d.additions / maxVal) * chartHeight,
        label: d.label,
        val: d.additions
    }));

    const dedPoints = data.map((d, idx) => ({
        x: padding.left + idx * stepX,
        y: padding.top + chartHeight - (d.deductions / maxVal) * chartHeight,
        label: d.label,
        val: d.deductions
    }));

    const buildPath = (pts: { x: number; y: number }[]) =>
        pts.reduce((path, pt, idx) => path + `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y} `, '');

    const addPath = buildPath(addPoints);
    const dedPath = buildPath(dedPoints);

    return (
        <div ref={containerRef} style={{ width: '100%', position: 'relative' }}>
            <svg width={width} height={height} style={{ overflow: 'visible' }}>
                {/* Gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                    const y = padding.top + chartHeight * (1 - ratio);
                    const gridVal = maxVal * ratio;
                    return (
                        <g key={idx}>
                            <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
                            <text x={padding.left - 10} y={y + 4} fill="#64748b" fontSize="10" textAnchor="end" fontFamily="monospace">{gridVal}</text>
                        </g>
                    );
                })}

                {/* Additions Line */}
                {addPath && <path d={addPath} fill="none" stroke="#10b981" strokeWidth="2" strokeLinecap="round" style={{ pointerEvents: 'none' }} />}
                {/* Deductions Line */}
                {dedPath && <path d={dedPath} fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" style={{ pointerEvents: 'none' }} />}

                {/* Interactive points */}
                {data.map((item, idx) => {
                    const showLabel = data.length < 10 || idx % Math.ceil(data.length / 8) === 0 || idx === data.length - 1;
                    const addPt = addPoints[idx];
                    const dedPt = dedPoints[idx];

                    return (
                        <g key={idx}>
                            {/* Add Point hover trigger */}
                            <circle
                                cx={addPt.x}
                                cy={addPt.y}
                                r={10}
                                fill="transparent"
                                style={{ cursor: 'pointer' }}
                                onMouseEnter={(e) => {
                                    const rect = e.currentTarget.getBoundingClientRect();
                                    const parentRect = containerRef.current?.getBoundingClientRect();
                                    onHover({
                                        show: true,
                                        x: rect.left - (parentRect?.left || 0) + 5,
                                        y: rect.top - (parentRect?.top || 0) - 10,
                                        title: `${item.label} (Additions)`,
                                        content: `${item.additions} units`
                                    });
                                }}
                                onMouseLeave={() => onHover({ show: false, x: 0, y: 0, title: '', content: '' })}
                            />
                            <circle cx={addPt.x} cy={addPt.y} r={3} fill="#1e293b" stroke="#10b981" strokeWidth={2} style={{ pointerEvents: 'none' }} />

                            {/* Ded Point hover trigger */}
                            <circle
                                cx={dedPt.x}
                                cy={dedPt.y}
                                r={10}
                                fill="transparent"
                                style={{ cursor: 'pointer' }}
                                onMouseEnter={(e) => {
                                    const rect = e.currentTarget.getBoundingClientRect();
                                    const parentRect = containerRef.current?.getBoundingClientRect();
                                    onHover({
                                        show: true,
                                        x: rect.left - (parentRect?.left || 0) + 5,
                                        y: rect.top - (parentRect?.top || 0) - 10,
                                        title: `${item.label} (Deductions)`,
                                        content: `${item.deductions} units`
                                    });
                                }}
                                onMouseLeave={() => onHover({ show: false, x: 0, y: 0, title: '', content: '' })}
                            />
                            <circle cx={dedPt.x} cy={dedPt.y} r={3} fill="#1e293b" stroke="#ef4444" strokeWidth={2} style={{ pointerEvents: 'none' }} />

                            {showLabel && (
                                <text x={addPt.x} y={height - padding.bottom + 20} fill="#64748b" fontSize="10" textAnchor="middle" style={{ pointerEvents: 'none' }}>
                                    {item.label}
                                </text>
                            )}
                        </g>
                    );
                })}
            </svg>
        </div>
    );
}

// ── MAIN COMPONENT ───────────────────────────────────────────────────────────
export default function ReportsDashboard() {
    const [activeTab, setActiveTab] = useState<TabId>('hr');
    const [loading, setLoading] = useState(true);
    const [summary, setSummary] = useState<CombinedSummary | null>(null);
    const [user, setUser] = useState<{ name: string; role: string } | null>(null);
    const router = useRouter();

    // Floating Tooltip State
    const [tooltip, setTooltip] = useState<TooltipState>({ show: false, x: 0, y: 0, title: '', content: '' });

    // ── Load Profile & Analytics Data ─────────────────────────────────────────
    const loadDashboardData = useCallback(async () => {
        setLoading(true);
        try {
            // Check auth token
            const token = localStorage.getItem('token');
            const role = localStorage.getItem('role');
            const name = localStorage.getItem('name');
            if (!token) {
                router.push('/login');
                return;
            }
            setUser({ name: name || 'User', role: role || 'Employee' });

            const data = await analyticsApi.getCombinedSummary();
            setSummary(data);
        } catch (err: any) {
            console.error("Failed to load analytics dashboard summary", err);
            // Handle error or redirect
        } finally {
            setLoading(false);
        }
    }, [router]);

    useEffect(() => {
        loadDashboardData();
    }, [loadDashboardData]);

    const handlePrint = () => {
        window.print();
    };

    // ── Loader State ──────────────────────────────────────────────────────────
    if (loading || !summary) {
        return (
            <div className="min-h-screen bg-[#050505] flex flex-col items-center justify-center">
                <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4"></div>
                <div style={{ color: '#94a3b8', fontSize: 15, fontFamily: 'Inter, sans-serif' }}>Aggregating analytics data model...</div>
            </div>
        );
    }

    const tabStyle = (tab: TabId): React.CSSProperties => ({
        padding: '12px 24px',
        borderRadius: 12,
        fontSize: 14,
        fontWeight: 700,
        cursor: 'pointer',
        border: 'none',
        transition: 'all 0.25s',
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        background: activeTab === tab ? 'rgba(99,102,241,0.15)' : 'transparent',
        color: activeTab === tab ? '#818cf8' : '#71717a',
        borderBottom: activeTab === tab ? '2px solid #6366f1' : '2px solid transparent',
    });

    const activeTabLabel = {
        hr: 'Human Capital Analytics',
        finance: 'Finance & Payout Reports',
        inventory: 'Stock & Inventory Analytics',
        sales: 'Sales & Revenue Performance'
    }[activeTab];

    return (
        <>
            <style>{`
                @keyframes fadeIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
                .fade-in { animation: fadeIn 0.3s ease forwards; }
                .metric-card:hover { transform: translateY(-3px); border-color: rgba(99,102,241,0.2) !important; box-shadow: 0 8px 30px rgba(99,102,241,0.08) !important; }
                @media print {
                    aside, .no-print, header, .back-btn-class { display: none !important; }
                    main { width: 100% !important; background: white !important; color: black !important; padding: 0 !important; }
                    .print-container { background: white !important; color: black !important; border: none !important; padding: 0 !important; box-shadow: none !important; }
                    .metric-card { background: white !important; border: 1px solid #e2e8f0 !important; color: black !important; box-shadow: none !important; }
                    .print-title { color: #1e293b !important; }
                    .print-text { color: #475569 !important; }
                    .print-metric { color: #1e293b !important; }
                    svg text { fill: #475569 !important; }
                    svg line { stroke: #e2e8f0 !important; }
                }
            `}</style>

            <div style={{ display: 'flex', minHeight: '100vh', background: '#050505', color: '#e2e8f0', fontFamily: "'Outfit', 'Inter', sans-serif" }}>

                {/* ── Sidebar Layout (Hidden on Print) ── */}
                <aside style={{ width: 260, background: '#09090b', borderRight: '1px solid rgba(255,255,255,0.05)', display: 'flex', flexDirection: 'column', padding: 0, flexShrink: 0 }} className="no-print">
                    <div style={{ padding: '32px 24px 24px', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                        <div style={{ fontSize: 22, fontWeight: 900, color: '#fff', letterSpacing: '-1px', display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div style={{ width: 32, height: 32, background: 'linear-gradient(to tr, #2563eb, #6366f1)', borderRadius: 8 }}></div>
                            InteliCore
                        </div>
                        <div style={{ fontSize: 10, color: '#52525b', marginTop: 4, letterSpacing: '2px', textTransform: 'uppercase', fontWeight: 700 }}>Reports Module</div>
                    </div>

                    <nav style={{ flex: 1, padding: '24px 16px', overflowY: 'auto' }}>
                        <div style={{ padding: '12px 16px', borderRadius: 12, marginBottom: 24, fontSize: 14, fontWeight: 700, color: '#fff', background: 'rgba(99,102,241,0.15)', border: '1px solid rgba(99,102,241,0.2)' }}>
                            📊 Reports Dashboard
                        </div>

                        <div style={{ fontSize: 10, color: '#3f3f46', fontWeight: 800, letterSpacing: '1.5px', textTransform: 'uppercase', padding: '0 16px', marginBottom: 12 }}>Analytics Tabs</div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <button style={tabStyle('hr')} onClick={() => setActiveTab('hr')}>👥 HR Analytics</button>
                            <button style={tabStyle('finance')} onClick={() => setActiveTab('finance')}>💰 Finance</button>
                            <button style={tabStyle('inventory')} onClick={() => setActiveTab('inventory')}>📦 Inventory</button>
                            <button style={tabStyle('sales')} onClick={() => setActiveTab('sales')}>🛒 Sales</button>
                        </div>
                    </nav>

                    <div style={{ padding: '24px', borderTop: '1px solid rgba(255,255,255,0.03)' }}>
                        {user && (
                            <div style={{ marginBottom: 16, padding: '12px', background: 'rgba(255,255,255,0.02)', borderRadius: 16, border: '1px solid rgba(255,255,255,0.05)' }}>
                                <div style={{ fontSize: 14, fontWeight: 700, color: '#fff' }}>{user.name}</div>
                                <div style={{ fontSize: 11, color: '#52525b', marginTop: 2 }}>{user.role}</div>
                            </div>
                        )}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            <Link href={`/dashboard/${user?.role?.toLowerCase()}`} style={{
                                display: 'block', textAlign: 'center', padding: '10px', borderRadius: 10,
                                background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)',
                                color: '#a1a1aa', fontSize: 13, textDecoration: 'none', fontWeight: 600, transition: 'all 0.2s'
                            }} onMouseEnter={e => e.currentTarget.style.color = '#fff'} onMouseLeave={e => e.currentTarget.style.color = '#a1a1aa'}>
                                ← Main Dashboard
                            </Link>
                            <LogoutButton />
                        </div>
                    </div>
                </aside>

                {/* ── Main View Panel ── */}
                <main style={{ flex: 1, height: '100vh', overflow: 'auto', background: '#050505', padding: '48px 64px' }} className="print-container">

                    {/* Page Header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 40 }} className="no-print">
                        <div>
                            <h1 style={{ fontSize: 32, fontWeight: 900, color: '#fff', letterSpacing: '-1.5px', margin: 0 }}>Reports & Insights</h1>
                            <p style={{ fontSize: 14, color: '#52525b', marginTop: 4 }}>Company comprehensive operational analytics overview</p>
                        </div>
                        <button
                            onClick={handlePrint}
                            style={{
                                padding: '12px 24px', borderRadius: 12, background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
                                color: 'white', border: 'none', fontWeight: 700, cursor: 'pointer', fontSize: 14,
                                boxShadow: '0 4px 14px rgba(99,102,241,0.3)', display: 'flex', alignItems: 'center', gap: 8, transition: 'all 0.2s'
                            }}
                            onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.02)'}
                            onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
                        >
                            🖨️ Export PDF (Active Tab)
                        </button>
                    </div>

                    {/* Printable Header (Visible only on print layout) */}
                    <div style={{ display: 'none', borderBottom: '2px solid #e2e8f0', paddingBottom: 16, marginBottom: 32 }} className="visible-print-header">
                        <div style={{ fontSize: 24, fontWeight: 900, color: '#1e293b' }}>InteliCore ERP Enterprise OS</div>
                        <div style={{ fontSize: 16, color: '#475569', marginTop: 4 }}>Report Category: {activeTabLabel}</div>
                        <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>Generated: {new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })}</div>
                    </div>

                    {/* ════════════════════ TAB CONTROLLER CONTENT ════════════════════ */}
                    <div className="fade-in">
                        <h2 className="print-title" style={{ fontSize: 22, fontWeight: 800, color: '#fff', marginBottom: 24 }}>{activeTabLabel}</h2>

                        {/* 👥 1. HR TAB */}
                        {activeTab === 'hr' && (
                            <div>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20, marginBottom: 36 }}>
                                    <div className="metric-card" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: 24, transition: 'all 0.25s' }}>
                                        <div style={{ fontSize: 12, color: '#71717a', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Active Headcount</div>
                                        <div className="print-metric" style={{ fontSize: 32, fontWeight: 900, color: '#38bdf8', marginTop: 10 }}>{summary.hr.total_employees}</div>
                                        <div style={{ fontSize: 12, color: '#475569', marginTop: 6 }}>Full-time workers listed</div>
                                    </div>
                                    <div className="metric-card" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: 24, transition: 'all 0.25s' }}>
                                        <div style={{ fontSize: 12, color: '#71717a', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Attendance Rate (MTD)</div>
                                        <div className="print-metric" style={{ fontSize: 32, fontWeight: 900, color: '#34d399', marginTop: 10 }}>{summary.hr.attendance_rate}%</div>
                                        <div style={{ fontSize: 12, color: '#475569', marginTop: 6 }}>Presence logs vs expected</div>
                                    </div>
                                    <div className="metric-card" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: 24, transition: 'all 0.25s' }}>
                                        <div style={{ fontSize: 12, color: '#71717a', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Leaves: Approved / Pending</div>
                                        <div className="print-metric" style={{ fontSize: 32, fontWeight: 900, color: '#fca5a5', marginTop: 10 }}>
                                            {summary.hr.leaves_summary.approved} <span style={{ fontSize: 18, color: '#52525b', fontWeight: 400 }}>/</span> {summary.hr.leaves_summary.pending}
                                        </div>
                                        <div style={{ fontSize: 12, color: '#475569', marginTop: 6 }}>Leave ledger balance sheets</div>
                                    </div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: 24 }}>
                                    <div className="print-card" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 24, padding: 32 }}>
                                        <h3 className="print-title" style={{ fontSize: 16, fontWeight: 700, color: '#fff', marginBottom: 20 }}>Department-wise Staffing Levels</h3>
                                        <SVGBarChart
                                            data={summary.hr.department_headcount.map(d => ({ label: d.department, value: d.count }))}
                                            color="#38bdf8"
                                            formatter={(val) => `${val} staff`}
                                            onHover={setTooltip}
                                        />
                                    </div>

                                    <div className="print-card" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 24, padding: 32 }}>
                                        <h3 className="print-title" style={{ fontSize: 16, fontWeight: 700, color: '#fff', marginBottom: 20 }}>Leaves Request Comparison</h3>
                                        <SVGBarChart
                                            data={[
                                                { label: 'Approved Requests', value: summary.hr.leaves_summary.approved },
                                                { label: 'Pending Requests', value: summary.hr.leaves_summary.pending }
                                            ]}
                                            color="#f87171"
                                            formatter={(val) => `${val} requests`}
                                            onHover={setTooltip}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* 💰 2. FINANCE TAB */}
                        {activeTab === 'finance' && (
                            <div>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20, marginBottom: 36 }}>
                                    <div className="metric-card" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: 24, transition: 'all 0.25s' }}>
                                        <div style={{ fontSize: 12, color: '#71717a', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Payroll Spent (MTD)</div>
                                        <div className="print-metric" style={{ fontSize: 32, fontWeight: 900, color: '#a78bfa', marginTop: 10 }}>{formatCurrency(summary.finance.total_payroll)}</div>
                                        <div style={{ fontSize: 12, color: '#475569', marginTop: 6 }}>Net payouts generated</div>
                                    </div>
                                    <div className="metric-card" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: 24, transition: 'all 0.25s' }}>
                                        <div style={{ fontSize: 12, color: '#71717a', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Approved Expenses (MTD)</div>
                                        <div className="print-metric" style={{ fontSize: 32, fontWeight: 900, color: '#fb7185', marginTop: 10 }}>{formatCurrency(summary.finance.total_expenses)}</div>
                                        <div style={{ fontSize: 12, color: '#475569', marginTop: 6 }}>Out-of-pocket receipts approved</div>
                                    </div>
                                    <div className="metric-card" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: 24, transition: 'all 0.25s' }}>
                                        <div style={{ fontSize: 12, color: '#71717a', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Combined Spending</div>
                                        <div className="print-metric" style={{ fontSize: 32, fontWeight: 900, color: '#f43f5e', marginTop: 10 }}>
                                            {formatCurrency(summary.finance.total_payroll + summary.finance.total_expenses)}
                                        </div>
                                        <div style={{ fontSize: 12, color: '#475569', marginTop: 6 }}>Operational cost overhead</div>
                                    </div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 24 }}>
                                    <div className="print-card" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 24, padding: 32 }}>
                                        <h3 className="print-title" style={{ fontSize: 16, fontWeight: 700, color: '#fff', marginBottom: 20 }}>Expense Categories Distribution (All-Time Approved)</h3>
                                        <SVGBarChart
                                            data={summary.finance.expense_breakdown.map(e => ({ label: e.category, value: e.amount }))}
                                            color="#fb7185"
                                            formatter={formatCurrency}
                                            onHover={setTooltip}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* 📦 3. INVENTORY TAB */}
                        {activeTab === 'inventory' && (
                            <div>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20, marginBottom: 36 }}>
                                    <div className="metric-card" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: 24, transition: 'all 0.25s' }}>
                                        <div style={{ fontSize: 12, color: '#71717a', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Unique Products</div>
                                        <div className="print-metric" style={{ fontSize: 32, fontWeight: 900, color: '#6366f1', marginTop: 10 }}>{summary.inventory.total_products}</div>
                                        <div style={{ fontSize: 12, color: '#475569', marginTop: 6 }}>Unique SKUs active</div>
                                    </div>
                                    <div className="metric-card" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: 24, transition: 'all 0.25s' }}>
                                        <div style={{ fontSize: 12, color: '#71717a', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Low Stock Inventory Alert</div>
                                        <div className="print-metric" style={{ fontSize: 32, fontWeight: 900, color: summary.inventory.low_stock_count > 0 ? '#ef4444' : '#34d399', marginTop: 10 }}>
                                            {summary.inventory.low_stock_count}
                                        </div>
                                        <div style={{ fontSize: 12, color: '#475569', marginTop: 6 }}>Products under 10 stock unit limit</div>
                                    </div>
                                    <div className="metric-card" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: 24, transition: 'all 0.25s' }}>
                                        <div style={{ fontSize: 12, color: '#71717a', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Stock Ledger Adjustments</div>
                                        <div className="print-metric" style={{ fontSize: 32, fontWeight: 900, color: '#f59e0b', marginTop: 10 }}>
                                            {summary.inventory.movement_summary.reduce((acc, curr) => acc + Math.abs(curr.quantity), 0)}
                                        </div>
                                        <div style={{ fontSize: 12, color: '#475569', marginTop: 6 }}>Cumulative stock moves (30 days)</div>
                                    </div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: 24 }}>
                                    <div className="print-card" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 24, padding: 32 }}>
                                        <h3 className="print-title" style={{ fontSize: 16, fontWeight: 700, color: '#fff', marginBottom: 20 }}>Stock Inflows vs Outflows (30 days)</h3>
                                        <SVGDualLineChart
                                            data={summary.inventory.stock_movement_trend.map(t => ({
                                                label: t.date,
                                                additions: t.additions,
                                                deductions: t.deductions
                                            }))}
                                            onHover={setTooltip}
                                        />
                                        <div style={{ display: 'flex', gap: 16, justifyContent: 'center', marginTop: 12 }}>
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#64748b' }}>
                                                <span style={{ width: 10, height: 10, background: '#10b981', borderRadius: '50%' }}></span> Additions
                                            </span>
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#64748b' }}>
                                                <span style={{ width: 10, height: 10, background: '#ef4444', borderRadius: '50%' }}></span> Deductions
                                            </span>
                                        </div>
                                    </div>

                                    <div className="print-card" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 24, padding: 32 }}>
                                        <h3 className="print-title" style={{ fontSize: 16, fontWeight: 700, color: '#fff', marginBottom: 20 }}>Historical Stock Operations (30 days)</h3>
                                        <SVGBarChart
                                            data={summary.inventory.movement_summary.map(m => ({ label: m.type, value: Math.abs(m.quantity) }))}
                                            color="#f59e0b"
                                            formatter={(val) => `${val} units`}
                                            onHover={setTooltip}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* 🛒 4. SALES TAB */}
                        {activeTab === 'sales' && (
                            <div>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20, marginBottom: 36 }}>
                                    <div className="metric-card" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: 24, transition: 'all 0.25s' }}>
                                        <div style={{ fontSize: 12, color: '#71717a', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Sales (MTD)</div>
                                        <div className="print-metric" style={{ fontSize: 32, fontWeight: 900, color: '#22c55e', marginTop: 10 }}>{summary.sales.total_orders} orders</div>
                                        <div style={{ fontSize: 12, color: '#475569', marginTop: 6 }}>Volume of order processing</div>
                                    </div>
                                    <div className="metric-card" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: 24, transition: 'all 0.25s' }}>
                                        <div style={{ fontSize: 12, color: '#71717a', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Revenue Generated (MTD)</div>
                                        <div className="print-metric" style={{ fontSize: 32, fontWeight: 900, color: '#10b981', marginTop: 10 }}>{formatCurrency(summary.sales.total_revenue)}</div>
                                        <div style={{ fontSize: 12, color: '#475569', marginTop: 6 }}>Aggregate sales revenue ledger</div>
                                    </div>
                                    <div className="metric-card" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 20, padding: 24, transition: 'all 0.25s' }}>
                                        <div style={{ fontSize: 12, color: '#71717a', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Avg Order Value (AOV)</div>
                                        <div className="print-metric" style={{ fontSize: 32, fontWeight: 900, color: '#a3e635', marginTop: 10 }}>
                                            {formatCurrency(summary.sales.total_orders > 0 ? (summary.sales.total_revenue / summary.sales.total_orders) : 0)}
                                        </div>
                                        <div style={{ fontSize: 12, color: '#475569', marginTop: 6 }}>Average order cart size valuation</div>
                                    </div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: 24 }}>
                                    <div className="print-card" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 24, padding: 32 }}>
                                        <h3 className="print-title" style={{ fontSize: 16, fontWeight: 700, color: '#fff', marginBottom: 20 }}>Daily Revenue Trend MTD</h3>
                                        <SVGLineChart
                                            data={summary.sales.revenue_trend.map(t => ({ label: t.date, value: t.revenue }))}
                                            color="#10b981"
                                            formatter={formatCurrency}
                                            onHover={setTooltip}
                                        />
                                    </div>

                                    <div className="print-card" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 24, padding: 32 }}>
                                        <h3 className="print-title" style={{ fontSize: 16, fontWeight: 700, color: '#fff', marginBottom: 20 }}>Top 5 Enterprise Customers</h3>
                                        <SVGBarChart
                                            data={summary.sales.top_customers.map(c => ({ label: c.name, value: c.value }))}
                                            color="#a3e635"
                                            formatter={formatCurrency}
                                            onHover={setTooltip}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </main>
            </div>

            {/* ── Dynamic Tooltip Overlay ── */}
            {tooltip.show && (
                <div style={{
                    position: 'absolute',
                    left: tooltip.x,
                    top: tooltip.y,
                    transform: 'translate(-50%, -100%)',
                    background: '#1e293b',
                    border: '1px solid rgba(99,102,241,0.3)',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
                    padding: '8px 12px',
                    borderRadius: 8,
                    pointerEvents: 'none',
                    zIndex: 9999,
                    fontFamily: 'Inter, sans-serif',
                    transition: 'left 0.1s ease, top 0.1s ease',
                }}>
                    <div style={{ fontSize: 11, color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{tooltip.title}</div>
                    <div style={{ fontSize: 14, color: '#fff', fontWeight: 800, marginTop: 2 }}>{tooltip.content}</div>
                </div>
            )}
        </>
    );
}
