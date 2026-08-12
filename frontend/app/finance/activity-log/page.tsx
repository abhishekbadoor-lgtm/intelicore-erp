'use client';

import { useState, useEffect, useCallback } from 'react';
import { financeApi } from '@/lib/financeApi';
import {
    Activity,
    Search,
    Filter,
    ChevronLeft,
    ChevronRight,
    Calendar,
    User,
    FileText,
    DollarSign,
    RefreshCw,
    Download,
    AlertCircle,
    CheckCircle2,
    Clock,
    Zap,
    TrendingUp,
    Package,
    CreditCard,
    Receipt,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface ActivityLog {
    id: number;
    user_id: number;
    user_name?: string;
    action_type: string;
    entity_name: string;
    entity_id?: number;
    description: string;
    amount?: number;
    created_at: string;
}

interface LogsResponse {
    logs: ActivityLog[];
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
}

// ─── Action Badge Config ──────────────────────────────────────────────────────

const ACTION_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ElementType }> = {
    create: { label: 'Created', color: '#22c55e', bg: 'rgba(34,197,94,0.12)', icon: CheckCircle2 },
    update: { label: 'Updated', color: '#3b82f6', bg: 'rgba(59,130,246,0.12)', icon: RefreshCw },
    delete: { label: 'Deleted', color: '#ef4444', bg: 'rgba(239,68,68,0.12)', icon: AlertCircle },
    payment: { label: 'Payment', color: '#8b5cf6', bg: 'rgba(139,92,246,0.12)', icon: CreditCard },
    calculate: { label: 'Calculated', color: '#f59e0b', bg: 'rgba(245,158,11,0.12)', icon: TrendingUp },
    sync: { label: 'Synced', color: '#06b6d4', bg: 'rgba(6,182,212,0.12)', icon: Zap },
    generate: { label: 'Generated', color: '#ec4899', bg: 'rgba(236,72,153,0.12)', icon: FileText },
    approve: { label: 'Approved', color: '#10b981', bg: 'rgba(16,185,129,0.12)', icon: CheckCircle2 },
    reject: { label: 'Rejected', color: '#f43f5e', bg: 'rgba(244,63,94,0.12)', icon: AlertCircle },
    import: { label: 'Imported', color: '#6366f1', bg: 'rgba(99,102,241,0.12)', icon: Package },
    export: { label: 'Exported', color: '#14b8a6', bg: 'rgba(20,184,166,0.12)', icon: Download },
};

const getActionConfig = (actionType: string) => {
    const key = actionType.toLowerCase().trim();
    if (ACTION_CONFIG[key]) return ACTION_CONFIG[key];
    
    // Substring fallback checks for database action types
    if (key.includes('update') || key.includes('edit') || key.includes('modify')) {
        return { label: 'Updated', color: '#3b82f6', bg: 'rgba(59,130,246,0.12)', icon: RefreshCw };
    }
    if (key.includes('create') || key.includes('add') || key.includes('new') || key.includes('submit')) {
        return { label: 'Created', color: '#22c55e', bg: 'rgba(34,197,94,0.12)', icon: CheckCircle2 };
    }
    if (key.includes('delete') || key.includes('remove') || key.includes('cancel')) {
        return { label: 'Deleted', color: '#ef4444', bg: 'rgba(239,68,68,0.12)', icon: AlertCircle };
    }
    if (key.includes('approve')) {
        return { label: 'Approved', color: '#10b981', bg: 'rgba(16,185,129,0.12)', icon: CheckCircle2 };
    }
    if (key.includes('reject')) {
        return { label: 'Rejected', color: '#f43f5e', bg: 'rgba(244,63,94,0.12)', icon: AlertCircle };
    }
    if (key.includes('pay') || key.includes('receivable')) {
        return { label: 'Payment', color: '#8b5cf6', bg: 'rgba(139,92,246,0.12)', icon: CreditCard };
    }
    if (key.includes('sync')) {
        return { label: 'Synced', color: '#06b6d4', bg: 'rgba(6,182,212,0.12)', icon: Zap };
    }
    
    // Human readable text from snake_case
    const prettyLabel = actionType
        .split('_')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
        
    return {
        label: prettyLabel,
        color: '#cbd5e1',
        bg: 'rgba(255,255,255,0.06)',
        icon: Clock,
    };
};

// ─── Entity Icon ──────────────────────────────────────────────────────────────

const ENTITY_ICONS: Record<string, React.ElementType> = {
    expense: Receipt,
    payroll: DollarSign,
    invoice: FileText,
    vendor_payment: CreditCard,
    receivable: TrendingUp,
    deduction: Package,
    budget: Activity,
    user: User,
};

const getEntityIcon = (entityName: string): React.ElementType => {
    const key = entityName.toLowerCase().replace(' ', '_');
    return ENTITY_ICONS[key] ?? FileText;
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const formatDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: true,
    });
};

const formatAmount = (amount?: number) => {
    if (amount == null) return null;
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function ActivityLogPage() {
    const [logs, setLogs] = useState<ActivityLog[]>([]);
    const [total, setTotal] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Filters
    const [search, setSearch] = useState('');
    const [actionType, setActionType] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [page, setPage] = useState(1);
    const PAGE_SIZE = 15;

    const fetchLogs = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const params: any = { page, page_size: PAGE_SIZE };
            if (search) params.search = search;
            if (actionType) params.action_type = actionType;
            if (startDate) params.start_date = startDate;
            if (endDate) params.end_date = endDate;

            const data: LogsResponse = await financeApi.getActivityLogs(params);
            setLogs(data.logs ?? []);
            setTotal(data.total ?? 0);
            setTotalPages(data.total_pages ?? 1);
        } catch (err: any) {
            setError(err?.response?.data?.detail ?? 'Failed to load activity logs.');
            setLogs([]);
        } finally {
            setLoading(false);
        }
    }, [page, search, actionType, startDate, endDate]);

    useEffect(() => {
        fetchLogs();
    }, [fetchLogs]);

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        setPage(1);
        fetchLogs();
    };

    const handleExportCSV = () => {
        if (!logs.length) return;
        const headers = ['ID', 'Date', 'User', 'Action', 'Entity', 'Description', 'Amount'];
        const rows = logs.map(l => [
            l.id,
            formatDate(l.created_at),
            l.user_name ?? l.user_id,
            l.action_type,
            l.entity_name,
            `"${l.description.replace(/"/g, "'")}"`,
            l.amount ?? '',
        ]);
        const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `activity-log-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #0f172a 100%)', padding: '32px', fontFamily: "'Inter', sans-serif" }}>

            {/* ── Header ── */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '32px', flexWrap: 'wrap', gap: '16px' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                        <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Activity size={22} color="#fff" />
                        </div>
                        <div>
                            <h1 style={{ fontSize: '26px', fontWeight: 700, color: '#fff', margin: 0, letterSpacing: '-0.5px' }}>Activity Log</h1>
                            <p style={{ fontSize: '13px', color: '#94a3b8', margin: 0 }}>Full audit trail of all finance operations</p>
                        </div>
                    </div>
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                        id="refresh-logs-btn"
                        onClick={fetchLogs}
                        style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '10px 16px', borderRadius: '10px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#cbd5e1', cursor: 'pointer', fontSize: '13px', fontWeight: 500, transition: 'all 0.2s' }}
                        onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.1)')}
                        onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.06)')}
                    >
                        <RefreshCw size={14} />
                        Refresh
                    </button>
                    <button
                        id="export-csv-btn"
                        onClick={handleExportCSV}
                        style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '10px 16px', borderRadius: '10px', background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', border: 'none', color: '#fff', cursor: 'pointer', fontSize: '13px', fontWeight: 600, transition: 'all 0.2s' }}
                        onMouseEnter={e => (e.currentTarget.style.opacity = '0.88')}
                        onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
                    >
                        <Download size={14} />
                        Export CSV
                    </button>
                </div>
            </div>

            {/* ── Stats Strip ── */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '16px', marginBottom: '28px' }}>
                {[
                    { label: 'Total Events', value: total, icon: Activity, color: '#6366f1' },
                    { label: 'This Page', value: logs.length, icon: FileText, color: '#8b5cf6' },
                    { label: 'Current Page', value: `${page} / ${totalPages}`, icon: Clock, color: '#06b6d4' },
                ].map(stat => {
                    const Icon = stat.icon;
                    return (
                        <div key={stat.label} style={{ background: 'rgba(255,255,255,0.04)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '14px', padding: '18px 20px', display: 'flex', alignItems: 'center', gap: '14px' }}>
                            <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: `${stat.color}22`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                <Icon size={18} color={stat.color} />
                            </div>
                            <div>
                                <div style={{ fontSize: '20px', fontWeight: 700, color: '#fff' }}>{stat.value}</div>
                                <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 500 }}>{stat.label}</div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* ── Filters ── */}
            <div style={{ background: 'rgba(255,255,255,0.04)', backdropFilter: 'blur(16px)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '20px 24px', marginBottom: '20px' }}>
                <form onSubmit={handleSearch} style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'flex-end' }}>

                    {/* Search */}
                    <div style={{ flex: '1 1 220px' }}>
                        <label style={{ display: 'block', fontSize: '12px', color: '#64748b', fontWeight: 600, marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Search Description</label>
                        <div style={{ position: 'relative' }}>
                            <Search size={14} color="#64748b" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                            <input
                                id="log-search-input"
                                type="text"
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                placeholder="Search by description..."
                                style={{ width: '100%', paddingLeft: '36px', paddingRight: '12px', paddingTop: '10px', paddingBottom: '10px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#e2e8f0', fontSize: '13px', outline: 'none', boxSizing: 'border-box' }}
                            />
                        </div>
                    </div>

                    {/* Action Type */}
                    <div style={{ flex: '0 1 180px' }}>
                        <label style={{ display: 'block', fontSize: '12px', color: '#64748b', fontWeight: 600, marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Action Type</label>
                        <div style={{ position: 'relative' }}>
                            <Filter size={14} color="#64748b" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                            <select
                                id="log-action-filter"
                                value={actionType}
                                onChange={e => { setActionType(e.target.value); setPage(1); }}
                                style={{ width: '100%', paddingLeft: '36px', paddingRight: '12px', paddingTop: '10px', paddingBottom: '10px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#e2e8f0', fontSize: '13px', outline: 'none', cursor: 'pointer', appearance: 'none', boxSizing: 'border-box' }}
                            >
                                <option value="" style={{ background: '#1e1b4b' }}>All Actions</option>
                                {Object.keys(ACTION_CONFIG).map(k => (
                                    <option key={k} value={k} style={{ background: '#1e1b4b' }}>{ACTION_CONFIG[k].label}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Start Date */}
                    <div style={{ flex: '0 1 170px' }}>
                        <label style={{ display: 'block', fontSize: '12px', color: '#64748b', fontWeight: 600, marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>From Date</label>
                        <div style={{ position: 'relative' }}>
                            <Calendar size={14} color="#64748b" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                            <input
                                id="log-start-date"
                                type="date"
                                value={startDate}
                                onChange={e => { setStartDate(e.target.value); setPage(1); }}
                                style={{ width: '100%', paddingLeft: '36px', paddingRight: '12px', paddingTop: '10px', paddingBottom: '10px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#e2e8f0', fontSize: '13px', outline: 'none', colorScheme: 'dark', boxSizing: 'border-box' }}
                            />
                        </div>
                    </div>

                    {/* End Date */}
                    <div style={{ flex: '0 1 170px' }}>
                        <label style={{ display: 'block', fontSize: '12px', color: '#64748b', fontWeight: 600, marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>To Date</label>
                        <div style={{ position: 'relative' }}>
                            <Calendar size={14} color="#64748b" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                            <input
                                id="log-end-date"
                                type="date"
                                value={endDate}
                                onChange={e => { setEndDate(e.target.value); setPage(1); }}
                                style={{ width: '100%', paddingLeft: '36px', paddingRight: '12px', paddingTop: '10px', paddingBottom: '10px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#e2e8f0', fontSize: '13px', outline: 'none', colorScheme: 'dark', boxSizing: 'border-box' }}
                            />
                        </div>
                    </div>

                    {/* Search Button */}
                    <button
                        id="log-search-btn"
                        type="submit"
                        style={{ flex: '0 0 auto', padding: '10px 22px', borderRadius: '10px', background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', border: 'none', color: '#fff', cursor: 'pointer', fontSize: '13px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap', alignSelf: 'flex-end' }}
                    >
                        <Search size={13} />
                        Search
                    </button>

                    {/* Clear */}
                    {(search || actionType || startDate || endDate) && (
                        <button
                            id="log-clear-btn"
                            type="button"
                            onClick={() => { setSearch(''); setActionType(''); setStartDate(''); setEndDate(''); setPage(1); }}
                            style={{ flex: '0 0 auto', padding: '10px 16px', borderRadius: '10px', background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.25)', color: '#f87171', cursor: 'pointer', fontSize: '13px', fontWeight: 500, alignSelf: 'flex-end' }}
                        >
                            Clear
                        </button>
                    )}
                </form>
            </div>

            {/* ── Table ── */}
            <div style={{ background: 'rgba(255,255,255,0.04)', backdropFilter: 'blur(16px)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', overflow: 'hidden' }}>

                {/* Table Header */}
                <div style={{ display: 'grid', gridTemplateColumns: '60px 160px 120px 145px 125px 1fr 110px', padding: '14px 20px', borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.02)' }}>
                    {['ID', 'Date & Time', 'User', 'Action', 'Entity', 'Description', 'Amount'].map(h => (
                        <div key={h} style={{ fontSize: '11px', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.6px' }}>{h}</div>
                    ))}
                </div>

                {/* Loading */}
                {loading && (
                    <div style={{ padding: '60px', textAlign: 'center' }}>
                        <div style={{ width: '36px', height: '36px', border: '3px solid rgba(99,102,241,0.3)', borderTopColor: '#6366f1', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 14px' }} />
                        <p style={{ color: '#64748b', fontSize: '14px' }}>Loading activity logs...</p>
                    </div>
                )}

                {/* Error */}
                {!loading && error && (
                    <div style={{ padding: '48px', textAlign: 'center' }}>
                        <AlertCircle size={36} color="#f87171" style={{ margin: '0 auto 12px' }} />
                        <p style={{ color: '#f87171', fontSize: '14px', marginBottom: '12px' }}>{error}</p>
                        <button onClick={fetchLogs} style={{ padding: '8px 18px', borderRadius: '8px', background: 'rgba(99,102,241,0.15)', border: '1px solid rgba(99,102,241,0.3)', color: '#a5b4fc', cursor: 'pointer', fontSize: '13px' }}>Retry</button>
                    </div>
                )}

                {/* Empty */}
                {!loading && !error && logs.length === 0 && (
                    <div style={{ padding: '64px', textAlign: 'center' }}>
                        <Activity size={48} color="#334155" style={{ margin: '0 auto 16px' }} />
                        <p style={{ color: '#475569', fontSize: '15px', fontWeight: 600 }}>No activity logs found</p>
                        <p style={{ color: '#334155', fontSize: '13px', marginTop: '6px' }}>Adjust your filters or perform some finance actions to generate logs.</p>
                    </div>
                )}

                {/* Rows */}
                {!loading && !error && logs.map((log, idx) => {
                    const actionCfg = getActionConfig(log.action_type);
                    const ActionIcon = actionCfg.icon;
                    const EntityIcon = getEntityIcon(log.entity_name);
                    const isEven = idx % 2 === 0;

                    return (
                        <div
                            key={log.id}
                            id={`log-row-${log.id}`}
                            style={{
                                display: 'grid',
                                gridTemplateColumns: '60px 160px 120px 145px 125px 1fr 110px',
                                padding: '14px 20px',
                                borderBottom: '1px solid rgba(255,255,255,0.04)',
                                background: isEven ? 'transparent' : 'rgba(255,255,255,0.015)',
                                alignItems: 'center',
                                transition: 'background 0.15s',
                                cursor: 'default',
                            }}
                            onMouseEnter={e => (e.currentTarget.style.background = 'rgba(99,102,241,0.06)')}
                            onMouseLeave={e => (e.currentTarget.style.background = isEven ? 'transparent' : 'rgba(255,255,255,0.015)')}
                        >
                            {/* ID */}
                            <div style={{ fontSize: '12px', color: '#475569', fontFamily: 'monospace' }}>#{log.id}</div>

                            {/* Date */}
                            <div style={{ fontSize: '12px', color: '#94a3b8' }}>{formatDate(log.created_at)}</div>

                            {/* User */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                                <div style={{ width: '26px', height: '26px', borderRadius: '50%', background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                    <User size={12} color="#fff" />
                                </div>
                                <span style={{ fontSize: '12px', color: '#cbd5e1', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {log.user_name ?? `User ${log.user_id}`}
                                </span>
                            </div>

                            {/* Action Badge */}
                            <div>
                                <span style={{
                                    display: 'inline-flex', alignItems: 'center', gap: '5px',
                                    padding: '4px 10px', borderRadius: '20px',
                                    background: actionCfg.bg,
                                    color: actionCfg.color,
                                    fontSize: '11px', fontWeight: 600, whiteSpace: 'nowrap',
                                }}>
                                    <ActionIcon size={11} />
                                    {actionCfg.label}
                                </span>
                            </div>

                            {/* Entity */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <EntityIcon size={13} color="#64748b" />
                                <span style={{ fontSize: '12px', color: '#94a3b8', textTransform: 'capitalize' }}>{log.entity_name}</span>
                                {log.entity_id && <span style={{ fontSize: '11px', color: '#475569' }}>#{log.entity_id}</span>}
                            </div>

                            {/* Description */}
                            <div style={{ fontSize: '13px', color: '#cbd5e1', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={log.description}>
                                {log.description}
                            </div>

                            {/* Amount */}
                            <div style={{ fontSize: '13px', color: log.amount ? '#22c55e' : '#334155', fontWeight: log.amount ? 600 : 400, textAlign: 'right' }}>
                                {formatAmount(log.amount) ?? '—'}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* ── Pagination ── */}
            {!loading && !error && totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '20px', flexWrap: 'wrap', gap: '12px' }}>
                    <span style={{ fontSize: '13px', color: '#64748b' }}>
                        Showing <strong style={{ color: '#cbd5e1' }}>{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)}</strong> of <strong style={{ color: '#cbd5e1' }}>{total}</strong> entries
                    </span>

                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        <button
                            id="log-prev-btn"
                            onClick={() => setPage(p => Math.max(1, p - 1))}
                            disabled={page === 1}
                            style={{ padding: '8px 14px', borderRadius: '8px', background: page === 1 ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)', color: page === 1 ? '#334155' : '#cbd5e1', cursor: page === 1 ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '13px' }}
                        >
                            <ChevronLeft size={14} />
                            Prev
                        </button>

                        {/* Page pills */}
                        {Array.from({ length: Math.min(7, totalPages) }, (_, i) => {
                            let p: number;
                            if (totalPages <= 7) {
                                p = i + 1;
                            } else if (page <= 4) {
                                p = i + 1;
                            } else if (page >= totalPages - 3) {
                                p = totalPages - 6 + i;
                            } else {
                                p = page - 3 + i;
                            }
                            const isActive = p === page;
                            return (
                                <button
                                    key={p}
                                    id={`log-page-${p}-btn`}
                                    onClick={() => setPage(p)}
                                    style={{ width: '34px', height: '34px', borderRadius: '8px', background: isActive ? 'linear-gradient(135deg, #6366f1, #8b5cf6)' : 'rgba(255,255,255,0.04)', border: isActive ? 'none' : '1px solid rgba(255,255,255,0.08)', color: isActive ? '#fff' : '#94a3b8', cursor: 'pointer', fontSize: '13px', fontWeight: isActive ? 700 : 400, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                >
                                    {p}
                                </button>
                            );
                        })}

                        <button
                            id="log-next-btn"
                            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                            disabled={page === totalPages}
                            style={{ padding: '8px 14px', borderRadius: '8px', background: page === totalPages ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)', color: page === totalPages ? '#334155' : '#cbd5e1', cursor: page === totalPages ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '13px' }}
                        >
                            Next
                            <ChevronRight size={14} />
                        </button>
                    </div>
                </div>
            )}

            {/* Spinner keyframes */}
            <style>{`
                @keyframes spin { to { transform: rotate(360deg); } }
                input[type="date"]::-webkit-calendar-picker-indicator { filter: invert(0.6); }
                select option { background: #1e1b4b; color: #e2e8f0; }
            `}</style>
        </div>
    );
}
