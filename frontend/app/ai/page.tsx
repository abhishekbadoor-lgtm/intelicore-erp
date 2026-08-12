"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useModuleAccess } from "@/lib/useModuleAccess";
import AccessRestrictedOverlay from "@/components/AccessRestrictedOverlay";
import {
  RefreshCw,
  Search,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Minus,
  ChevronDown,
  ChevronUp,
  Cpu,
  Users,
  Package,
  DollarSign,
  LineChart,
  AlertCircle,
  ShoppingCart,
  UserCheck,
  ChevronLeft,
  ChevronRight,
  Info,
  ArrowUpRight,
  X,
  Calendar,
  CheckSquare,
  FileText,
  Briefcase,
  Mail,
  Phone,
  MapPin,
  Award
} from "lucide-react";
import {
  aiApi,
  EmployeePerformance,
  EmployeePerformanceDetails,
  InventoryForecast,
  ExpenseAnomalyResponse,
  ExpenseAnomaly,
  SalesForecast
} from "@/lib/aiApi";
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
  CartesianGrid
} from "recharts";

// ── Info Tooltip Component ──
function InfoTooltip({ content }: { content: string }) {
  const [show, setShow] = useState(false);
  return (
    <div
      style={{ position: "relative", display: "inline-block", cursor: "pointer", marginLeft: 8 }}
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
    >
      <Info size={14} style={{ color: "#64748b", verticalAlign: "middle" }} />
      {show && (
        <div style={{
          position: "absolute", bottom: "125%", left: "50%", transform: "translateX(-50%)",
          background: "#1e293b", color: "#fff", border: "1px solid #334155", borderRadius: 8,
          padding: "10px 14px", width: 220, fontSize: 11, fontWeight: 500, lineHeight: 1.4,
          boxShadow: "0 10px 25px rgba(0,0,0,0.5)", zIndex: 100, textAlign: "left",
          animation: "fadeIn 0.15s ease-out"
        }}>
          {content}
        </div>
      )}
    </div>
  );
}

// ── Animated Counter Component ──
function AnimatedCounter({ value, duration = 800, isCurrency = false, isPercent = false }: { value: number; duration?: number; isCurrency?: boolean; isPercent?: boolean }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let start = 0;
    const end = value;
    if (start === end) {
      setCount(end);
      return;
    }

    const totalSteps = 30;
    const stepTime = Math.floor(duration / totalSteps);
    let step = 0;

    const timer = setInterval(() => {
      step++;
      const current = start + (end - start) * (step / totalSteps);
      setCount(current);

      if (step >= totalSteps) {
        setCount(end);
        clearInterval(timer);
      }
    }, stepTime);

    return () => clearInterval(timer);
  }, [value, duration]);

  if (isCurrency) {
    return <span>{count.toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 })}</span>;
  }
  if (isPercent) {
    return <span>{count.toFixed(1)}%</span>;
  }
  return <span>{Math.round(count).toLocaleString("en-IN")}</span>;
}

// ── Circular Progress Ring Component ──
function CircularProgress({ score, color }: { score: number; color: string }) {
  const [offset, setOffset] = useState(100);
  const radius = 15;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    const progressOffset = circumference - (score / 100) * circumference;
    const timer = setTimeout(() => {
      setOffset(progressOffset);
    }, 100);
    return () => clearTimeout(timer);
  }, [score, circumference]);

  return (
    <div style={{ position: "relative", width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <svg width="44" height="44" style={{ transform: "rotate(-90deg)" }}>
        <circle
          cx="22"
          cy="22"
          r={radius}
          fill="transparent"
          stroke="rgba(255,255,255,0.05)"
          strokeWidth="3"
        />
        <circle
          cx="22"
          cy="22"
          r={radius}
          fill="transparent"
          stroke={color}
          strokeWidth="3"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 0.6s ease-out" }}
        />
      </svg>
      <div style={{ position: "absolute", fontSize: 11, fontWeight: 800, color: "#fff" }}>
        {score.toFixed(0)}
      </div>
    </div>
  );
}

// ── Sparkline Component ──
function Sparkline({ history, current, average, isHigh }: { history: number[]; current: number; average: number; isHigh: boolean }) {
  const allValues = [...history, current];
  const maxVal = Math.max(...allValues, average, 1);
  const chartHeight = 36;
  const barWidth = 14;
  const gap = 5;

  const avgY = chartHeight - (average / maxVal) * chartHeight;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, width: "100%" }}>
      <div style={{ position: "relative", height: chartHeight, width: "140px" }}>
        <svg width="140" height={chartHeight} style={{ overflow: "visible" }}>
          {/* Average Line */}
          <line
            x1="0"
            y1={avgY}
            x2="128"
            y2={avgY}
            stroke="rgba(255,255,255,0.2)"
            strokeDasharray="2 2"
            strokeWidth="1"
          />
          {/* Bars */}
          {allValues.map((val, idx) => {
            const barHeight = (val / maxVal) * chartHeight;
            const x = idx * (barWidth + gap);
            const y = chartHeight - barHeight;
            const isCurrent = idx === 6;
            const fill = isCurrent ? (isHigh ? "#ef4444" : "#f59e0b") : "rgba(255,255,255,0.15)";
            
            return (
              <rect
                key={idx}
                x={x}
                y={y}
                width={barWidth}
                height={Math.max(barHeight, 2)}
                fill={fill}
                rx="2"
              />
            );
          })}
        </svg>
      </div>
      <div style={{ display: "flex", width: 128, justifyContent: "space-between", color: "#52525b", fontSize: 8, fontWeight: 700, textTransform: "uppercase" }}>
        <span>Past</span>
        <span>Current</span>
      </div>
    </div>
  );
}

// ── Table Skeleton Component ──
function TableSkeleton({ cols }: { cols: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: "20px 24px" }}>
      {Array.from({ length: 5 }).map((_, rIdx) => (
        <div key={rIdx} style={{ display: "flex", gap: 20, alignItems: "center" }}>
          {Array.from({ length: cols }).map((_, cIdx) => (
            <div
              key={cIdx}
              className="animate-pulse"
              style={{
                flex: cIdx === 1 ? 2 : 1,
                height: 16,
                background: "rgba(255,255,255,0.03)",
                borderRadius: 4
              }}
            ></div>
          ))}
        </div>
      ))}
    </div>
  );
}

// ── Card Skeleton Component ──
function CardSkeleton() {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(350px, 1fr))", gap: 24 }}>
      {Array.from({ length: 2 }).map((_, idx) => (
        <div key={idx} className="animate-pulse" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, height: 180, padding: 24 }}>
          <div style={{ height: 20, width: "40%", background: "rgba(255,255,255,0.03)", borderRadius: 4, marginBottom: 20 }}></div>
          <div style={{ display: "flex", gap: 20, marginBottom: 20 }}>
            <div style={{ height: 40, width: "30%", background: "rgba(255,255,255,0.03)", borderRadius: 4 }}></div>
            <div style={{ height: 40, width: "30%", background: "rgba(255,255,255,0.03)", borderRadius: 4 }}></div>
          </div>
          <div style={{ height: 30, width: "80%", background: "rgba(255,255,255,0.03)", borderRadius: 4 }}></div>
        </div>
      ))}
    </div>
  );
}

// ── Chart Skeleton Component ──
function ChartSkeleton() {
  return (
    <div className="animate-pulse" style={{ height: 260, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, display: "flex", alignItems: "flex-end", padding: 24, gap: 20 }}>
      {[30, 45, 60, 40, 75, 80, 50].map((h, i) => (
        <div key={i} style={{ flex: 1, height: `${h}%`, background: "rgba(255,255,255,0.03)", borderRadius: "4px 4px 0 0" }}></div>
      ))}
    </div>
  );
}

export default function AIInsightsPage() {
  const router = useRouter();
  const [user, setUser] = useState<{ role: string; name: string } | null>(null);
  const { loading: subLoading, hasAccess, isPaused, moduleName } = useModuleAccess("ai_insights");

  // References for Smooth Scrolling
  const perfRef = useRef<HTMLDivElement>(null);
  const invRef = useRef<HTMLDivElement>(null);
  const finRef = useRef<HTMLDivElement>(null);
  const salesRef = useRef<HTMLDivElement>(null);
  const [activeScrollSection, setActiveScrollSection] = useState<"performance" | "inventory" | "finance" | "sales">("performance");

  // Data States
  const [perfData, setPerfData] = useState<EmployeePerformance[]>([]);
  const [invData, setInvData] = useState<InventoryForecast[]>([]);
  const [finData, setFinData] = useState<ExpenseAnomalyResponse | null>(null);
  const [salesData, setSalesData] = useState<SalesForecast | null>(null);

  // Employee Details Modal States
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<number | null>(null);
  const [employeeDetails, setEmployeeDetails] = useState<EmployeePerformanceDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [activeDetailsTab, setActiveDetailsTab] = useState<"leaves" | "tasks" | "attendance">("leaves");

  // Monthly performance filter states
  const [selectedMonth, setSelectedMonth] = useState<number>(6); // Default June
  const [selectedYear, setSelectedYear] = useState<number>(2026); // Default 2026

  const monthOptions = useMemo(() => {
    const options = [];
    const baseDate = new Date(2026, 5, 3); // June 2026 is month index 5
    let currentMonth = baseDate.getMonth();
    let currentYear = baseDate.getFullYear();
    
    for (let i = 0; i < 6; i++) {
      const d = new Date(currentYear, currentMonth - i, 1);
      options.push({
        month: d.getMonth() + 1,
        year: d.getFullYear(),
        label: d.toLocaleDateString("en-IN", { month: "long", year: "numeric" })
      });
    }
    return options;
  }, []);

  const selectedMonthName = useMemo(() => {
    const d = new Date(selectedYear, selectedMonth - 1, 1);
    return d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  }, [selectedMonth, selectedYear]);

  // Loading States
  const [perfLoading, setPerfLoading] = useState(true);
  const [invLoading, setInvLoading] = useState(true);
  const [finLoading, setFinLoading] = useState(true);
  const [salesLoading, setSalesLoading] = useState(true);

  // Error States
  const [perfError, setPerfError] = useState<string | null>(null);
  const [invError, setInvError] = useState<string | null>(null);
  const [finError, setFinError] = useState<string | null>(null);
  const [salesError, setSalesError] = useState<string | null>(null);

  // Refresh updated timestamp
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  // Filters, Sort, and Search
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [performanceFilter, setPerformanceFilter] = useState("All");
  const [employeeSortField, setEmployeeSortField] = useState<"total_score" | "employee_name" | "department_name">("total_score");
  const [employeeSortOrder, setEmployeeSortOrder] = useState<"asc" | "desc">("desc");
  const [inventoryFilter, setInventoryFilter] = useState<"All" | "Critical" | "Warning" | "Monitor" | "Healthy" | "No Movement">("All");

  // Collapse lists
  const [financeNormalOpen, setFinanceNormalOpen] = useState(false);

  // Pagination for Employee table
  const [employeePage, setEmployeePage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role");
    const name = localStorage.getItem("name");

    if (!token) {
      router.push("/login");
      return;
    }

    setUser({ role: role ?? "Employee", name: name ?? "User" });
    if (!subLoading && hasAccess) {
      loadAllData();
    }
  }, [router, subLoading, hasAccess]);

  const loadAllData = () => {
    fetchPerformance(selectedMonth, selectedYear);
    fetchInventory();
    fetchFinance();
    fetchSales();
    setLastUpdated(new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
  };

  const fetchEmployeeDetails = async (employeeId: number, month: number = selectedMonth, year: number = selectedYear) => {
    setSelectedEmployeeId(employeeId);
    setDetailsLoading(true);
    setDetailsError(null);
    setEmployeeDetails(null);
    try {
      const res = await aiApi.getEmployeePerformanceDetails(employeeId, month, year);
      if (res.success) {
        setEmployeeDetails(res.data);
      } else {
        setDetailsError(res.message || "Failed to fetch employee details.");
      }
    } catch (err: any) {
      setDetailsError(err.response?.data?.detail || "Network error loading details.");
    } finally {
      setDetailsLoading(false);
    }
  };

  const fetchPerformance = async (month: number = selectedMonth, year: number = selectedYear) => {
    setPerfLoading(true);
    setPerfError(null);
    try {
      const res = await aiApi.getEmployeePerformance(month, year);
      if (res.success) {
        setPerfData(res.data);
      } else {
        setPerfError(res.message || "Failed to fetch performance scores.");
      }
    } catch (err: any) {
      setPerfError(err.response?.data?.detail || "Network error loading rankings.");
    } finally {
      setPerfLoading(false);
    }
  };

  const fetchInventory = async () => {
    setInvLoading(true);
    setInvError(null);
    try {
      const res = await aiApi.getInventoryForecast();
      if (res.success) {
        setInvData(res.data);
      } else {
        setInvError(res.message || "Failed to fetch inventory runways.");
      }
    } catch (err: any) {
      setInvError(err.response?.data?.detail || "Network error loading stock runways.");
    } finally {
      setInvLoading(false);
    }
  };

  const fetchFinance = async () => {
    setFinLoading(true);
    setFinError(null);
    try {
      const res = await aiApi.getExpenseAnomalies();
      if (res.success) {
        setFinData(res.data);
      } else {
        setFinError(res.message || "Failed to fetch anomalies list.");
      }
    } catch (err: any) {
      setFinError(err.response?.data?.detail || "Network error loading financial trends.");
    } finally {
      setFinLoading(false);
    }
  };

  const fetchSales = async () => {
    setSalesLoading(true);
    setSalesError(null);
    try {
      const res = await aiApi.getSalesForecast();
      if (res.success) {
        setSalesData(res.data);
      } else {
        setSalesError(res.message || "Failed to fetch projections.");
      }
    } catch (err: any) {
      setSalesError(err.response?.data?.detail || "Network error loading sales trends.");
    } finally {
      setSalesLoading(false);
    }
  };

  // Helper formatting functions
  const formatCurrency = (amount: number) => {
    return amount.toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
  };

  const getLabelColor = (label: string) => {
    switch (label) {
      case "Excellent": return "#10b981"; // Emerald
      case "Good": return "#3b82f6"; // Blue
      case "Needs Attention": return "#f59e0b"; // Amber
      case "At Risk": return "#ef4444"; // Red
      default: return "#94a3b8";
    }
  };

  const getInventoryStatusColor = (status: string) => {
    switch (status) {
      case "Critical": return "#ef4444";
      case "Warning": return "#f59e0b";
      case "Monitor": return "#3b82f6";
      case "Healthy": return "#10b981";
      default: return "#64748b";
    }
  };

  // Section 1 logic — Employee Listings Filtering, Sorting, Pagination
  const sortedAndFilteredEmployees = useMemo(() => {
    let result = [...perfData];

    // Filter search
    if (employeeSearch.trim()) {
      const q = employeeSearch.toLowerCase();
      result = result.filter(e =>
        e.employee_name.toLowerCase().includes(q) ||
        e.department_name.toLowerCase().includes(q)
      );
    }

    // Filter label
    if (performanceFilter !== "All") {
      result = result.filter(e => e.performance_label === performanceFilter);
    }

    // Sort
    result.sort((a, b) => {
      let valA: any = a[employeeSortField];
      let valB: any = b[employeeSortField];

      if (typeof valA === "string") {
        return employeeSortOrder === "asc"
          ? valA.localeCompare(valB)
          : valB.localeCompare(valA);
      } else {
        return employeeSortOrder === "asc" ? valA - valB : valB - valA;
      }
    });

    return result;
  }, [perfData, employeeSearch, performanceFilter, employeeSortField, employeeSortOrder]);

  const paginatedEmployees = useMemo(() => {
    const start = (employeePage - 1) * itemsPerPage;
    return sortedAndFilteredEmployees.slice(start, start + itemsPerPage);
  }, [sortedAndFilteredEmployees, employeePage]);

  const totalEmployeePages = Math.ceil(sortedAndFilteredEmployees.length / itemsPerPage) || 1;

  const employeeSummaryCounts = useMemo(() => {
    const counts = { Excellent: 0, Good: 0, "Needs Attention": 0, "At Risk": 0 };
    perfData.forEach(e => {
      if (e.performance_label in counts) {
        counts[e.performance_label]++;
      }
    });
    return counts;
  }, [perfData]);

  const handleEmployeeSort = (field: "total_score" | "employee_name" | "department_name") => {
    if (employeeSortField === field) {
      setEmployeeSortOrder(prev => prev === "asc" ? "desc" : "asc");
    } else {
      setEmployeeSortField(field);
      setEmployeeSortOrder("desc");
    }
  };

  // Section 2 logic — Inventory Listings Filtering
  const filteredInventory = useMemo(() => {
    let result = [...invData];
    if (inventoryFilter !== "All") {
      result = result.filter(p => p.forecast_status === inventoryFilter);
    }
    return result;
  }, [invData, inventoryFilter]);

  const inventorySummaryCounts = useMemo(() => {
    const counts = { Critical: 0, Warning: 0, Monitor: 0, Healthy: 0, "No Movement": 0 };
    invData.forEach(p => {
      if (p.forecast_status in counts) {
        counts[p.forecast_status]++;
      }
    });
    return counts;
  }, [invData]);

  // Section 3 logic — Finance spend aggregation
  const financeDeviationTotalPercent = useMemo(() => {
    if (!finData) return 0;
    const totalCurrent = [...finData.anomalies, ...finData.normal_categories].reduce((s, c) => s + c.current_month_spend, 0);
    const totalAvg = [...finData.anomalies, ...finData.normal_categories].reduce((s, c) => s + c.avg_monthly_spend, 0);
    return totalAvg > 0 ? Math.round(((totalCurrent - totalAvg) / totalAvg) * 100) : 0;
  }, [finData]);

  // Section 4 logic — Sales Chart Formatting
  const salesChartData = useMemo(() => {
    if (!salesData) return [];
    
    const data: any[] = salesData.monthly_revenue.map((h) => ({
      name: h.month_name.slice(0, 3),
      revenue: h.revenue,
      order_count: h.order_count,
      isProjected: false
    }));

    const N = data.length;
    if (N >= 2) {
      const xVals = data.map((_, i) => i + 1);
      const yVals = data.map(d => d.revenue);
      const sumX = xVals.reduce((a, b) => a + b, 0);
      const sumY = yVals.reduce((a, b) => a + b, 0);
      const sumXX = xVals.reduce((a, b) => a + b * b, 0);
      const sumXY = xVals.reduce((a, b) => a + b * yVals[b - 1], 0);

      const denominator = (N * sumXX) - (sumX * sumX);
      const m = denominator !== 0 ? ((N * sumXY) - (sumX * sumY)) / denominator : 0;
      const c = (sumY - (m * sumX)) / N;

      data.forEach((d, i) => {
        d.trend = Math.round(max(0, m * (i + 1) + c));
      });

      if (salesData.projected_next_month) {
        const proj = salesData.projected_next_month;
        data.push({
          name: `${proj.month_name.slice(0, 3)} (Proj)`,
          projected: proj.projected_revenue,
          trend: Math.round(max(0, m * 7 + c)),
          isProjected: true
        });
      }
    }

    return data;
  }, [salesData]);

  // Sales monthly breakdown data (with vs average and vs previous calculations)
  const salesTableData = useMemo(() => {
    if (!salesData) return [];
    const list = [...salesData.monthly_revenue];
    const avg = salesData.total_revenue_6_months / 6.0;

    return list.map((item, idx) => {
      // vs Previous Month
      let vsPrev = 0;
      if (idx > 0) {
        const prev = list[idx - 1].revenue;
        vsPrev = prev > 0 ? ((item.revenue - prev) / prev) * 100 : 0;
      }

      // vs Average
      const vsAvg = avg > 0 ? ((item.revenue - avg) / avg) * 100 : 0;

      return {
        ...item,
        vsPreviousPercent: vsPrev,
        vsAveragePercent: vsAvg
      };
    });
  }, [salesData]);

  function max(a: number, b: number) {
    return a > b ? a : b;
  }

  const handleSmoothScroll = (section: "performance" | "inventory" | "finance" | "sales", ref: React.RefObject<HTMLDivElement | null>) => {
    setActiveScrollSection(section);
    ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#020203", color: "#fafafa", fontFamily: "'Inter', sans-serif" }}>
      
      {/* ──────────────────────────────────────────────────────────── */}
      {/* SIDEBAR                                                      */}
      {/* ──────────────────────────────────────────────────────────── */}
      <aside style={{
        width: 250,
        background: "#09090b",
        borderRight: "1px solid rgba(255,255,255,0.05)",
        display: "flex",
        flexDirection: "column",
        padding: 0,
        flexShrink: 0
      }}>
        <div style={{ padding: "32px 24px 24px", borderBottom: "1px solid rgba(255,255,255,0.03)" }}>
          <div style={{ fontSize: 22, fontWeight: 900, color: "#fff", letterSpacing: "-1px", display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 32, height: 32, background: "linear-gradient(to tr, #2563eb, #6366f1)", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>⚡</div>
            InteliCore
          </div>
          <div style={{ fontSize: 10, color: "#52525b", marginTop: 4, letterSpacing: "2px", textTransform: "uppercase", fontWeight: 700 }}>Workspace</div>
        </div>

        <nav style={{ flex: 1, padding: "24px 16px", overflowY: "auto" }}>
          <Link href={`/dashboard/${user?.role?.toLowerCase()}`} style={{ textDecoration: "none" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", borderRadius: 12, marginBottom: 8, fontSize: 14, color: "#71717a", transition: "all 0.2s" }}
              onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.03)"; e.currentTarget.style.color = "#fff"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#71717a"; }}>
              🏠 Dashboard
            </div>
          </Link>

          <div style={{ fontSize: 10, color: "#3f3f46", fontWeight: 800, letterSpacing: "1.5px", textTransform: "uppercase", padding: "0 16px", marginBottom: 12, marginTop: 24 }}>System Intelligence</div>
          
          <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", borderRadius: 12, marginBottom: 4, fontSize: 14, color: "#fff", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.05)" }}>
            <span>🧠</span> AI Insights
          </div>
        </nav>

        <div style={{ padding: "24px", borderTop: "1px solid rgba(255,255,255,0.03)" }}>
          {user && (
            <div style={{ marginBottom: 16, padding: "12px", background: "rgba(255,255,255,0.02)", borderRadius: 16, border: "1px solid rgba(255,255,255,0.05)" }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#fff" }}>{user.name}</div>
              <div style={{ fontSize: 11, color: "#52525b", marginTop: 2 }}>{user.role}</div>
            </div>
          )}
        </div>
      </aside>

      {/* ──────────────────────────────────────────────────────────── */}
      {/* MAIN CONTAINER                                               */}
      {/* ──────────────────────────────────────────────────────────── */}
      {(() => {
        const allowedRoles = ['Admin', 'SuperAdmin', 'HR'];
        const userRole = user?.role || (typeof window !== 'undefined' ? localStorage.getItem("role") : null) || 'Employee';
        const roleAllowed = allowedRoles.includes(userRole);

        return (
          <main style={{ flex: 1, height: "100vh", overflowY: "auto", background: "#020203", padding: "48px 64px", position: "relative" }}>
            {!hasAccess || !roleAllowed ? (
              <AccessRestrictedOverlay moduleName={moduleName || "AI Insights"} isPaused={isPaused} />
            ) : (
              <>
            {/* Page Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 32 }}>
          <div>
            <h1 style={{ fontSize: 32, fontWeight: 900, color: "#fff", letterSpacing: "-1.5px" }}>AI Insights</h1>
            <p style={{ fontSize: 14, color: "#94a3b8", marginTop: 4 }}>Live intelligence powered by your ERP data</p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {lastUpdated && (
              <span style={{ fontSize: 12, color: "#52525b" }}>Last updated: {lastUpdated}</span>
            )}
            <button
              onClick={loadAllData}
              style={{
                padding: "10px 18px", borderRadius: 8, background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.08)", color: "#fff", cursor: "pointer", fontWeight: 600,
                display: "flex", alignItems: "center", gap: 8, transition: "all 0.2s"
              }}
              onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.08)"}
              onMouseLeave={e => e.currentTarget.style.background = "rgba(255,255,255,0.03)"}
            >
              <RefreshCw size={14} />
              Refresh All
            </button>
          </div>
        </div>

        {/* Tab Navigation Row */}
        <div style={{ display: "flex", gap: 8, borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: 16, marginBottom: 32 }}>
          {[
            { id: "performance", label: "Employee Performance", ref: perfRef },
            { id: "inventory", label: "Inventory Forecast", ref: invRef },
            { id: "finance", label: "Expense Anomalies", ref: finRef },
            { id: "sales", label: "Sales Forecast", ref: salesRef }
          ].map((tab) => {
            const active = activeScrollSection === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleSmoothScroll(tab.id as any, tab.ref)}
                style={{
                  padding: "8px 16px",
                  borderRadius: 20,
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                  border: active ? "1px solid rgba(99,102,241,0.2)" : "1px solid transparent",
                  background: active ? "rgba(99,102,241,0.1)" : "transparent",
                  color: active ? "#818cf8" : "#94a3b8",
                  transition: "all 0.2s"
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Top Summary Strip */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 20, marginBottom: 40 }} className="summary-strip">
          
          {/* Card 1: Total Employees */}
          <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 12, padding: "16px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div>
              <div style={{ fontSize: 11, color: "#64748b", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px" }}>Employees Analysed</div>
              <div style={{ fontSize: 24, fontWeight: 900, color: "#fff", marginTop: 4 }}>
                {perfLoading ? "—" : <AnimatedCounter value={perfData.length} />}
              </div>
            </div>
            <Users size={24} style={{ color: "#3b82f6", opacity: 0.6 }} />
          </div>

          {/* Card 2: Critical Stock */}
          {(() => {
            const critCount = inventorySummaryCounts.Critical;
            return (
              <div style={{
                background: critCount > 0 ? "rgba(239,68,68,0.03)" : "rgba(255,255,255,0.01)",
                border: critCount > 0 ? "1px solid rgba(239,68,68,0.2)" : "1px solid rgba(255,255,255,0.05)",
                borderRadius: 12, padding: "16px 20px", display: "flex", alignItems: "center", justifyContent: "space-between"
              }}>
                <div>
                  <div style={{ fontSize: 11, color: "#64748b", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px" }}>Critical Stock Items</div>
                  <div style={{ fontSize: 24, fontWeight: 900, color: critCount > 0 ? "#ef4444" : "#fff", marginTop: 4 }}>
                    {invLoading ? "—" : <AnimatedCounter value={critCount} />}
                  </div>
                </div>
                <AlertTriangle size={24} style={{ color: critCount > 0 ? "#ef4444" : "#64748b", opacity: 0.7 }} />
              </div>
            );
          })()}

          {/* Card 3: Expense Anomalies */}
          {(() => {
            const anomCount = finData?.summary?.total_anomalies_found || 0;
            return (
              <div style={{
                background: anomCount > 0 ? "rgba(245,158,11,0.03)" : "rgba(255,255,255,0.01)",
                border: anomCount > 0 ? "1px solid rgba(245,158,11,0.2)" : "1px solid rgba(255,255,255,0.05)",
                borderRadius: 12, padding: "16px 20px", display: "flex", alignItems: "center", justifyContent: "space-between"
              }}>
                <div>
                  <div style={{ fontSize: 11, color: "#64748b", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px" }}>Expense Anomalies</div>
                  <div style={{ fontSize: 24, fontWeight: 900, color: anomCount > 0 ? "#f59e0b" : "#fff", marginTop: 4 }}>
                    {finLoading ? "—" : <AnimatedCounter value={anomCount} />}
                  </div>
                </div>
                <DollarSign size={24} style={{ color: anomCount > 0 ? "#f59e0b" : "#64748b", opacity: 0.7 }} />
              </div>
            );
          })()}

          {/* Card 4: Sales Trend */}
          {(() => {
            const trend = salesData?.revenue_trend || "Stable";
            const color = trend === "Growing" ? "#10b981" : trend === "Declining" ? "#ef4444" : "#3b82f6";
            return (
              <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 12, padding: "16px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div>
                  <div style={{ fontSize: 11, color: "#64748b", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px" }}>Sales Trend Status</div>
                  <div style={{ fontSize: 24, fontWeight: 900, color: color, marginTop: 4 }}>
                    {salesLoading ? "—" : trend}
                  </div>
                </div>
                {trend === "Growing" ? <TrendingUp size={24} style={{ color: color, opacity: 0.7 }} /> : trend === "Declining" ? <TrendingDown size={24} style={{ color: color, opacity: 0.7 }} /> : <Minus size={24} style={{ color: color, opacity: 0.7 }} />}
              </div>
            );
          })()}

        </div>

        {/* ──────────────────────────────────────────────────────────── */}
        {/* SECTION 1: EMPLOYEE PERFORMANCE                              */}
        {/* ──────────────────────────────────────────────────────────── */}
        <div ref={perfRef} style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.03)", borderRadius: 16, padding: 32, marginBottom: 40, scrollMarginTop: 32 }}>
          
          {/* Section Header */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 28, flexWrap: "wrap", gap: 16 }}>
            <div>
              <h2 style={{ fontSize: 20, fontWeight: 800, color: "#fff", display: "flex", alignItems: "center", gap: 8 }}>
                👥 Employee Performance Scorecard
                <InfoTooltip content="Performance index score computed from weekdays attendance logs, completed tasks ratio, and leave counts over the selected month or rolling last 30 days." />
              </h2>
              {!perfLoading && !perfError && (
                <p style={{ fontSize: 13, color: "#64748b", marginTop: 4 }}>
                  Showing {sortedAndFilteredEmployees.length} employees · {employeeSummaryCounts.Excellent} Excellent · {employeeSummaryCounts.Good} Good · {employeeSummaryCounts["Needs Attention"]} Needs Attention · {employeeSummaryCounts["At Risk"]} At Risk
                </p>
              )}
            </div>

            {!perfLoading && !perfError && (
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                {/* Search */}
                <div style={{ position: "relative", width: 220 }}>
                  <Search size={14} style={{ position: "absolute", left: 10, top: 10, color: "#52525b" }} />
                  <input
                    value={employeeSearch}
                    onChange={e => { setEmployeeSearch(e.target.value); setEmployeePage(1); }}
                    placeholder="Search by name..."
                    style={{
                      width: "100%", background: "#09090b", color: "#fff", border: "1px solid rgba(255,255,255,0.08)",
                      padding: "8px 10px 8px 30px", borderRadius: 8, fontSize: 12, outline: "none"
                    }}
                  />
                </div>
                {/* Month/Year selector dropdown */}
                <select
                  value={`${selectedMonth}-${selectedYear}`}
                  onChange={e => {
                    const [m, y] = e.target.value.split("-").map(Number);
                    setSelectedMonth(m);
                    setSelectedYear(y);
                    setEmployeePage(1);
                    fetchPerformance(m, y);
                    if (selectedEmployeeId !== null) {
                      fetchEmployeeDetails(selectedEmployeeId, m, y);
                    }
                  }}
                  style={{
                    width: 180, background: "#09090b", color: "#fff", border: "1px solid rgba(255,255,255,0.08)",
                    padding: 8, borderRadius: 8, fontSize: 12, cursor: "pointer", outline: "none"
                  }}
                >
                  {monthOptions.map((opt) => (
                    <option key={`${opt.month}-${opt.year}`} value={`${opt.month}-${opt.year}`}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {/* Dropdown filter */}
                <select
                  value={performanceFilter}
                  onChange={e => { setPerformanceFilter(e.target.value); setEmployeePage(1); }}
                  style={{
                    width: 180, background: "#09090b", color: "#fff", border: "1px solid rgba(255,255,255,0.08)",
                    padding: 8, borderRadius: 8, fontSize: 12, cursor: "pointer", outline: "none"
                  }}
                >
                  <option value="All">All Performance Levels</option>
                  <option value="Excellent">Excellent (85+)</option>
                  <option value="Good">Good (70-84)</option>
                  <option value="Needs Attention">Needs Attention (50-69)</option>
                  <option value="At Risk">At Risk (&lt;50)</option>
                </select>
              </div>
            )}
          </div>

          {perfLoading ? (
            <TableSkeleton cols={8} />
          ) : perfError ? (
            <div style={{ background: "rgba(239,68,68,0.03)", border: "1px solid rgba(239,68,68,0.15)", padding: 16, borderRadius: 12, display: "flex", alignItems: "center", gap: 10, color: "#f87171" }}>
              <AlertCircle size={18} />
              <span style={{ fontSize: 13 }}>{perfError}</span>
            </div>
          ) : perfData.length === 0 ? (
            <div style={{ padding: "40px", textAlign: "center", color: "#64748b" }}>
              <span style={{ fontSize: 40 }}>👥</span>
              <h4 style={{ color: "#fff", margin: "12px 0 4px" }}>No employee data yet</h4>
              <p style={{ fontSize: 13 }}>Performance scores will appear here once attendance and task data is recorded.</p>
            </div>
          ) : (
            <div>
              {/* Score Summary Cards */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, marginBottom: 24 }}>
                {[
                  { key: "Excellent", label: "Excellent (85+)", count: employeeSummaryCounts.Excellent, color: "#10b981", active: performanceFilter === "Excellent" },
                  { key: "Good", label: "Good (70-84)", count: employeeSummaryCounts.Good, color: "#3b82f6", active: performanceFilter === "Good" },
                  { key: "Needs Attention", label: "Needs Attention (50-69)", count: employeeSummaryCounts["Needs Attention"], color: "#f59e0b", active: performanceFilter === "Needs Attention" },
                  { key: "At Risk", label: "At Risk (<50)", count: employeeSummaryCounts["At Risk"], color: "#ef4444", active: performanceFilter === "At Risk" }
                ].map((c) => (
                  <div
                    key={c.key}
                    onClick={() => {
                      setPerformanceFilter(prev => prev === c.key ? "All" : c.key);
                      setEmployeePage(1);
                    }}
                    style={{
                      background: "rgba(255,255,255,0.01)",
                      border: c.active ? `1px solid ${c.color}` : "1px solid rgba(255,255,255,0.05)",
                      borderRadius: 12, padding: "16px 20px", cursor: "pointer", transition: "all 0.2s",
                      boxShadow: c.active ? `0 0 12px ${c.color}25` : "none"
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.03)"}
                    onMouseLeave={e => e.currentTarget.style.background = "rgba(255,255,255,0.01)"}
                  >
                    <div style={{ fontSize: 24, fontWeight: 900, color: c.color }}>{c.count}</div>
                    <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 4, fontWeight: 600 }}>{c.label}</div>
                  </div>
                ))}
              </div>

              {/* Employee Table */}
              <div style={{ background: "#09090b", borderRadius: 12, border: "1px solid rgba(255,255,255,0.03)", overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", minWidth: 800 }}>
                  <thead style={{ background: "rgba(255,255,255,0.02)", color: "#64748b", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.5px" }}>
                    <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                      <th style={{ padding: "14px 20px" }}>Rank</th>
                      <th style={{ padding: "14px 20px", cursor: "pointer" }} onClick={() => handleEmployeeSort("employee_name")}>
                        Employee {employeeSortField === "employee_name" && (employeeSortOrder === "asc" ? "▲" : "▼")}
                      </th>
                      <th style={{ padding: "14px 20px", cursor: "pointer" }} onClick={() => handleEmployeeSort("department_name")}>
                        Department {employeeSortField === "department_name" && (employeeSortOrder === "asc" ? "▲" : "▼")}
                      </th>
                      <th style={{ padding: "14px 20px" }}>Attendance</th>
                      <th style={{ padding: "14px 20px" }}>Tasks</th>
                      <th style={{ padding: "14px 20px" }}>Leave</th>
                      <th style={{ padding: "14px 20px", cursor: "pointer" }} onClick={() => handleEmployeeSort("total_score")}>
                        Score {employeeSortField === "total_score" && (employeeSortOrder === "asc" ? "▲" : "▼")}
                      </th>
                      <th style={{ padding: "14px 20px" }}>Status</th>
                    </tr>
                  </thead>
                  <tbody style={{ color: "#e2e8f0", fontSize: 13 }}>
                    {paginatedEmployees.length === 0 ? (
                      <tr><td colSpan={8} style={{ padding: 30, textAlign: "center", color: "#64748b" }}>No staff records match selected criteria.</td></tr>
                    ) : (
                      paginatedEmployees.map((emp, index) => {
                        const totalColor = getLabelColor(emp.performance_label);
                        const isAtRisk = emp.performance_label === "At Risk";
                        const globalRank = (employeePage - 1) * itemsPerPage + index + 1;
                        
                        // Top 3 ranks coloring
                        let rankStyle: React.CSSProperties = { fontWeight: 700 };
                        if (globalRank === 1) rankStyle.color = "#d4af37"; // Gold
                        else if (globalRank === 2) rankStyle.color = "#c0c0c0"; // Silver
                        else if (globalRank === 3) rankStyle.color = "#cd7f32"; // Bronze

                        return (
                          <tr
                            key={emp.employee_id}
                            style={{
                              borderBottom: "1px solid rgba(255,255,255,0.03)",
                              borderLeft: isAtRisk ? "3px solid #ef4444" : "3px solid transparent",
                              transition: "background 0.2s"
                            }}
                            className="table-row-hover"
                          >
                            <td style={{ padding: "14px 20px", ...rankStyle }}>#{globalRank}</td>
                            <td 
                              style={{ padding: "14px 20px", cursor: "pointer" }}
                              onClick={() => fetchEmployeeDetails(emp.employee_id)}
                            >
                              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                <div 
                                  style={{ 
                                    width: 28, height: 28, borderRadius: "50%", 
                                    background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.1)", 
                                    display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700,
                                    transition: "all 0.2s"
                                  }}
                                  onMouseEnter={(e) => {
                                    e.currentTarget.style.background = "rgba(99,102,241,0.15)";
                                    e.currentTarget.style.borderColor = "rgba(99,102,241,0.4)";
                                  }}
                                  onMouseLeave={(e) => {
                                    e.currentTarget.style.background = "rgba(255,255,255,0.03)";
                                    e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)";
                                  }}
                                >
                                  {emp.employee_name.charAt(0)}
                                </div>
                                <div>
                                  <div 
                                    style={{ fontWeight: 600, transition: "color 0.2s" }}
                                    onMouseEnter={(e) => e.currentTarget.style.color = "#818cf8"}
                                    onMouseLeave={(e) => e.currentTarget.style.color = ""}
                                  >
                                    {emp.employee_name}
                                  </div>
                                  <div style={{ fontSize: 10, color: "#64748b", marginTop: 2 }}>ID: EMP{emp.employee_id.toString().padStart(3, "0")}</div>
                                </div>
                              </div>
                            </td>
                            <td style={{ padding: "14px 20px", color: "#94a3b8" }}>{emp.department_name}</td>
                            {/* Attendance */}
                            <td style={{ padding: "14px 20px" }}>
                              <div style={{ display: "flex", flexDirection: "column", gap: 4, width: 80 }}>
                                <div style={{ width: "100%", height: 4, background: "#1f2937", borderRadius: 4, overflow: "hidden" }}>
                                  <div style={{ width: `${(emp.attendance_score / 33.3) * 100}%`, height: "100%", background: "#3b82f6" }}></div>
                                </div>
                                <span style={{ fontSize: 10, color: "#64748b" }}>{emp.attendance_rate_percent}%</span>
                              </div>
                            </td>
                            {/* Tasks */}
                            <td style={{ padding: "14px 20px" }}>
                              <div style={{ display: "flex", flexDirection: "column", gap: 4, width: 80 }}>
                                <div style={{ width: "100%", height: 4, background: "#1f2937", borderRadius: 4, overflow: "hidden" }}>
                                  <div style={{ width: `${(emp.task_score / 33.3) * 100}%`, height: "100%", background: "#6366f1" }}></div>
                                </div>
                                <span style={{ fontSize: 10, color: "#64748b" }}>{emp.task_completion_percent}%</span>
                              </div>
                            </td>
                            {/* Leave */}
                            <td style={{ padding: "14px 20px" }}>
                              <div style={{ display: "flex", flexDirection: "column", gap: 4, width: 80 }}>
                                <div style={{ width: "100%", height: 4, background: "#1f2937", borderRadius: 4, overflow: "hidden" }}>
                                  <div style={{ width: `${(emp.leave_score / 33.3) * 100}%`, height: "100%", background: "#a855f7" }}></div>
                                </div>
                                <span style={{ fontSize: 10, color: "#64748b" }}>{emp.leave_days_taken} days</span>
                              </div>
                            </td>
                            {/* Large circular score ring */}
                            <td style={{ padding: "14px 20px" }}>
                              <CircularProgress score={emp.total_score} color={totalColor} />
                            </td>
                            {/* Status */}
                            <td style={{ padding: "14px 20px" }}>
                              <span style={{ fontSize: 11, padding: "4px 10px", borderRadius: 20, background: `${totalColor}15`, color: totalColor, border: `1px solid ${totalColor}30`, fontWeight: 700 }}>
                                {emp.performance_label}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination controls */}
              {totalEmployeePages > 1 && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 20 }}>
                  <span style={{ fontSize: 12, color: "#64748b" }}>
                    Page {employeePage} of {totalEmployeePages}
                  </span>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      disabled={employeePage === 1}
                      onClick={() => setEmployeePage(prev => Math.max(1, prev - 1))}
                      style={{
                        padding: 8, borderRadius: 6, background: "rgba(255,255,255,0.02)",
                        border: "1px solid rgba(255,255,255,0.05)", color: "#fff", cursor: employeePage === 1 ? "not-allowed" : "pointer",
                        opacity: employeePage === 1 ? 0.4 : 1
                      }}
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      disabled={employeePage === totalEmployeePages}
                      onClick={() => setEmployeePage(prev => Math.min(totalEmployeePages, prev + 1))}
                      style={{
                        padding: 8, borderRadius: 6, background: "rgba(255,255,255,0.02)",
                        border: "1px solid rgba(255,255,255,0.05)", color: "#fff", cursor: employeePage === totalEmployeePages ? "not-allowed" : "pointer",
                        opacity: employeePage === totalEmployeePages ? 0.4 : 1
                      }}
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              )}

            </div>
          )}
        </div>

        {/* ──────────────────────────────────────────────────────────── */}
        {/* SECTION 2: INVENTORY FORECAST                                */}
        {/* ──────────────────────────────────────────────────────────── */}
        <div ref={invRef} style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.03)", borderRadius: 16, padding: 32, marginBottom: 40, scrollMarginTop: 32 }}>
          
          {/* Section Header */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 28, flexWrap: "wrap", gap: 16 }}>
            <div>
              <h2 style={{ fontSize: 20, fontWeight: 800, color: "#fff", display: "flex", alignItems: "center", gap: 8 }}>
                📦 Inventory Demand Forecasting
                <InfoTooltip content="Runs 90-day outbound stock transactions logic to estimate average daily run-rate and predict stock depletion runway in days." />
              </h2>
            </div>

            {!invLoading && !invError && (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {["All", "Critical", "Warning", "Monitor", "Healthy", "No Movement"].map((lvl) => {
                  const active = inventoryFilter === lvl;
                  const count = lvl === "All" ? invData.length : invData.filter(p => p.forecast_status === lvl).length;
                  return (
                    <button
                      key={lvl}
                      onClick={() => setInventoryFilter(lvl as any)}
                      style={{
                        padding: "6px 12px", borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: "pointer",
                        background: active ? "rgba(255,255,255,0.06)" : "transparent",
                        color: active ? "#fff" : "#71717a",
                        border: active ? "1px solid rgba(255,255,255,0.1)" : "1px solid transparent",
                        transition: "all 0.15s"
                      }}
                    >
                      {lvl} ({count})
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {invLoading ? (
            <TableSkeleton cols={8} />
          ) : invError ? (
            <div style={{ background: "rgba(239,68,68,0.03)", border: "1px solid rgba(239,68,68,0.15)", padding: 16, borderRadius: 12, display: "flex", alignItems: "center", gap: 10, color: "#f87171" }}>
              <AlertCircle size={18} />
              <span style={{ fontSize: 13 }}>{invError}</span>
            </div>
          ) : invData.length === 0 ? (
            <div style={{ padding: "40px", textAlign: "center", color: "#64748b" }}>
              <span style={{ fontSize: 40 }}>📦</span>
              <h4 style={{ color: "#fff", margin: "12px 0 4px" }}>No stock data yet</h4>
              <p style={{ fontSize: 13 }}>Demand forecasts will appear once product inventory and movements are logged.</p>
            </div>
          ) : (
            <div>
              {/* Alert Banner for Critical Stock */}
              {inventorySummaryCounts.Critical > 0 && (
                <div style={{
                  background: "rgba(239, 68, 68, 0.08)", border: "1px solid rgba(239, 68, 68, 0.3)",
                  borderRadius: 12, padding: "16px 20px", display: "flex", alignItems: "center", gap: 12, marginBottom: 24,
                  animation: "slideIn 0.3s ease-out"
                }}>
                  <AlertTriangle style={{ color: "#ef4444" }} size={20} />
                  <span style={{ fontSize: 14, color: "#fca5a5", fontWeight: 600 }}>
                    Action Required — {inventorySummaryCounts.Critical} {inventorySummaryCounts.Critical === 1 ? "product will" : "products will"} run out of stock within 7 days:{" "}
                    <span style={{ fontWeight: 800, color: "#fff" }}>
                      {invData.filter(p => p.forecast_status === "Critical").map(p => p.product_name).join(", ")}
                    </span>
                  </span>
                </div>
              )}

              {/* Status pills Count Strip */}
              <div style={{ display: "flex", gap: 12, marginBottom: 24, flexWrap: "wrap" }}>
                {[
                  { label: "Critical", count: inventorySummaryCounts.Critical, color: "#ef4444", icon: "🔴" },
                  { label: "Warning", count: inventorySummaryCounts.Warning, color: "#f59e0b", icon: "🟠" },
                  { label: "Monitor", count: inventorySummaryCounts.Monitor, color: "#3b82f6", icon: "🔵" },
                  { label: "Healthy", count: inventorySummaryCounts.Healthy, color: "#10b981", icon: "🟢" },
                  { label: "No Movement", count: inventorySummaryCounts["No Movement"], color: "#64748b", icon: "⚪" }
                ].map((s) => (
                  <div key={s.label} style={{
                    padding: "6px 12px", borderRadius: 20, background: "rgba(255,255,255,0.02)",
                    border: "1px solid rgba(255,255,255,0.05)", fontSize: 12, fontWeight: 600, color: "#e2e8f0"
                  }}>
                    <span style={{ marginRight: 6 }}>{s.icon}</span>
                    <span style={{ color: s.color }}>{s.label}: </span>
                    <span style={{ fontWeight: 800 }}>{s.count}</span>
                  </div>
                ))}
              </div>

              {/* Table */}
              <div style={{ background: "#09090b", borderRadius: 12, border: "1px solid rgba(255,255,255,0.03)", overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", minWidth: 800 }}>
                  <thead style={{ background: "rgba(255,255,255,0.02)", color: "#64748b", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.5px" }}>
                    <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                      <th style={{ padding: "14px 20px" }}>Product</th>
                      <th style={{ padding: "14px 20px" }}>SKU</th>
                      <th style={{ padding: "14px 20px" }}>In Stock</th>
                      <th style={{ padding: "14px 20px" }}>Daily Usage</th>
                      <th style={{ padding: "14px 20px" }}>Days Left</th>
                      <th style={{ padding: "14px 20px" }}>Stockout Date</th>
                      <th style={{ padding: "14px 20px" }}>Reorder Qty</th>
                      <th style={{ padding: "14px 20px" }}>Status</th>
                    </tr>
                  </thead>
                  <tbody style={{ color: "#e2e8f0", fontSize: 13 }}>
                    {filteredInventory.length === 0 ? (
                      <tr><td colSpan={8} style={{ padding: 30, textAlign: "center", color: "#64748b" }}>No products match selected inventory level.</td></tr>
                    ) : (
                      filteredInventory.map((p) => {
                        const isCrit = p.forecast_status === "Critical";
                        const isWarn = p.forecast_status === "Warning";
                        const statusColor = getInventoryStatusColor(p.forecast_status);
                        
                        // Parse stockout highlight
                        const daysLeft = p.days_remaining;
                        const stockoutNear = daysLeft !== null && daysLeft <= 14;

                        // Inline mini-bar calculations
                        const fillPercent = daysLeft === null || daysLeft > 30 ? 100 : Math.min(100, (daysLeft / 30) * 100);

                        return (
                          <tr
                            key={p.product_id}
                            style={{
                              borderBottom: "1px solid rgba(255,255,255,0.03)",
                              background: isCrit ? "rgba(239,68,68,0.02)" : isWarn ? "rgba(245,158,11,0.01)" : "transparent"
                            }}
                          >
                            <td style={{ padding: "14px 20px", fontWeight: 700 }}>{p.product_name}</td>
                            <td style={{ padding: "14px 20px", fontFamily: "monospace", color: "#818cf8" }}>{p.sku}</td>
                            <td style={{ padding: "14px 20px", fontWeight: 600 }}>{p.current_stock} {p.unit}</td>
                            <td style={{ padding: "14px 20px" }}>{p.avg_daily_consumption.toFixed(2)} {p.unit}/day</td>
                            <td style={{ padding: "14px 20px" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                <span style={{ fontWeight: 800, width: 50 }}>
                                  {daysLeft === null || daysLeft === 999 ? "∞" : `${daysLeft}d`}
                                </span>
                                <div style={{ width: 60, height: 4, background: "#1f2937", borderRadius: 4, overflow: "hidden" }}>
                                  <div style={{ width: `${fillPercent}%`, height: "100%", background: statusColor }}></div>
                                </div>
                              </div>
                            </td>
                            <td style={{ padding: "14px 20px", fontWeight: stockoutNear ? 800 : 500, color: stockoutNear ? "#ef4444" : "#94a3b8" }}>
                              {p.estimated_stockout_date}
                            </td>
                            <td style={{ padding: "14px 20px", fontWeight: 600, color: "#10b981" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                <ShoppingCart size={14} style={{ opacity: 0.6 }} />
                                {p.reorder_quantity_suggestion > 0 ? `${p.reorder_quantity_suggestion} ${p.unit}` : "—"}
                              </div>
                            </td>
                            <td style={{ padding: "14px 20px" }}>
                              <span style={{ fontSize: 11, padding: "4px 10px", borderRadius: 20, background: `${statusColor}15`, color: statusColor, border: `1px solid ${statusColor}30`, fontWeight: 700 }}>
                                {p.forecast_status}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* ──────────────────────────────────────────────────────────── */}
        {/* SECTION 3: EXPENSE ANOMALIES                                 */}
        {/* ──────────────────────────────────────────────────────────── */}
        <div ref={finRef} style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.03)", borderRadius: 16, padding: 32, marginBottom: 40, scrollMarginTop: 32 }}>
          
          <h2 style={{ fontSize: 20, fontWeight: 800, color: "#fff", display: "flex", alignItems: "center", gap: 8, marginBottom: 28 }}>
            💸 Finance Expense Anomalies
            <InfoTooltip content="Performs spend aggregates across 6 baseline calendar months. Flags categories where current expenditures exceed 1.5x of their historical monthly baseline." />
          </h2>

          {finLoading ? (
            <CardSkeleton />
          ) : finError ? (
            <div style={{ background: "rgba(239,68,68,0.03)", border: "1px solid rgba(239,68,68,0.15)", padding: 16, borderRadius: 12, display: "flex", alignItems: "center", gap: 10, color: "#f87171" }}>
              <AlertCircle size={18} />
              <span style={{ fontSize: 13 }}>{finError}</span>
            </div>
          ) : !finData || finData.anomalies.length === 0 ? (
            <div>
              {/* Green Success Banner */}
              <div style={{
                background: "rgba(16, 185, 129, 0.06)", border: "1px solid rgba(16, 185, 129, 0.25)",
                borderRadius: 12, padding: "20px 24px", color: "#a7f3d0", fontWeight: 500, fontSize: 14,
                display: "flex", alignItems: "center", gap: 12, marginBottom: 28
              }}>
                <span style={{ fontSize: 18 }}>✅</span>
                All Clear — No spending anomalies detected this month. Every category is within normal range.
              </div>

              {/* Compact table for normal categories */}
              {finData && finData.normal_categories.length > 0 && (
                <div style={{ background: "#09090b", borderRadius: 12, border: "1px solid rgba(255,255,255,0.03)", padding: 24 }}>
                  <h4 style={{ color: "#fff", marginBottom: 16, fontSize: 14, fontWeight: 700 }}>Categorized Operating Expenditures Overview</h4>
                  <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 13 }}>
                    <thead style={{ color: "#64748b", textTransform: "uppercase", fontSize: 11, letterSpacing: "0.5px" }}>
                      <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                        <th style={{ padding: "10px 0" }}>Category</th>
                        <th style={{ padding: "10px 0" }}>This Month Spend</th>
                        <th style={{ padding: "10px 0" }}>6-Month Baseline Average</th>
                        <th style={{ padding: "10px 0" }}>Deviation</th>
                      </tr>
                    </thead>
                    <tbody style={{ color: "#e2e8f0" }}>
                      {finData.normal_categories.map((c, idx) => (
                        <tr key={idx} style={{ borderBottom: "1px solid rgba(255,255,255,0.03)" }}>
                          <td style={{ padding: "12px 0", fontWeight: 700 }}>{c.category}</td>
                          <td style={{ padding: "12px 0" }}>{formatCurrency(c.current_month_spend)}</td>
                          <td style={{ padding: "12px 0", color: "#94a3b8" }}>{formatCurrency(c.avg_monthly_spend)}</td>
                          <td style={{ padding: "12px 0", color: "#10b981", fontWeight: 600 }}>
                            {c.deviation_percent > 0 ? `+${c.deviation_percent}%` : `${c.deviation_percent}%`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            <div>
              {/* Alert Summary Banner */}
              <div style={{
                background: "rgba(245, 158, 11, 0.08)", border: "1px solid rgba(245, 158, 11, 0.3)",
                borderRadius: 12, padding: "18px 24px", color: "#fef3c7", fontWeight: 600, fontSize: 14,
                display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 28
              }}>
                <span>⚠️ {finData.summary.total_anomalies_found} spending anomalies detected — {financeDeviationTotalPercent}% above normal total spend</span>
                <span style={{ color: "#f59e0b", fontWeight: 800 }}>Excess spend: {formatCurrency(finData.summary.total_extra_spend)}</span>
              </div>

              {/* Anomaly Cards Grid */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(450px, 1fr))", gap: 24, marginBottom: 28 }} className="anomaly-grid">
                {finData.anomalies.map((anom, idx) => {
                  const isHigh = anom.severity === "High";
                  const color = isHigh ? "#ef4444" : "#f59e0b";
                  
                  return (
                    <div
                      key={idx}
                      style={{
                        background: "rgba(255,255,255,0.01)", border: `1px solid rgba(255,255,255,0.04)`,
                        borderTop: `4px solid ${color}`, borderRadius: 12, padding: 28, display: "flex",
                        flexDirection: "column", gap: 20, boxShadow: "0 4px 20px rgba(0,0,0,0.3)",
                        animation: "slideIn 0.3s ease-out"
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ fontWeight: 800, fontSize: 18, color: "#fff" }}>{anom.category}</span>
                        <span style={{
                          fontSize: 10, padding: "3px 8px", borderRadius: 4, fontWeight: 800,
                          background: isHigh ? "rgba(239,68,68,0.15)" : "rgba(245,158,11,0.15)",
                          color: color
                        }}>
                          {anom.severity} Severity
                        </span>
                      </div>

                      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
                        <div>
                          <div style={{ fontSize: 11, color: "#64748b" }}>This Month</div>
                          <div style={{ fontSize: 18, fontWeight: 900, color: color, marginTop: 4 }}>
                            {formatCurrency(anom.current_month_spend)}
                          </div>
                        </div>
                        <div>
                          <div style={{ fontSize: 11, color: "#64748b" }}>6-Month Avg</div>
                          <div style={{ fontSize: 18, fontWeight: 700, color: "#fff", marginTop: 4 }}>
                            {formatCurrency(anom.avg_monthly_spend)}
                          </div>
                        </div>
                        <div>
                          <div style={{ fontSize: 11, color: "#64748b" }}>Deviation</div>
                          <div style={{ fontSize: 18, fontWeight: 800, color: color, marginTop: 4, display: "flex", alignItems: "center", gap: 2 }}>
                            <ArrowUpRight size={16} />
                            +{anom.deviation_percent}%
                          </div>
                        </div>
                      </div>

                      {/* Sparkline Visualizer */}
                      {anom.monthly_breakdown && (
                        <div style={{ borderTop: "1px solid rgba(255,255,255,0.03)", paddingTop: 16 }}>
                          <div style={{ fontSize: 11, color: "#64748b", marginBottom: 12 }}>Trend Sparkline (Baseline vs Current Month)</div>
                          <Sparkline
                            history={anom.monthly_breakdown.map(h => h.amount)}
                            current={anom.current_month_spend}
                            average={anom.avg_monthly_spend}
                            isHigh={isHigh}
                          />
                        </div>
                      )}

                    </div>
                  );
                })}
              </div>

              {/* Collapse Normal Categories */}
              {finData.normal_categories.length > 0 && (
                <div style={{ border: "1px solid rgba(255,255,255,0.04)", borderRadius: 12, overflow: "hidden" }}>
                  <button
                    onClick={() => setFinanceNormalOpen(prev => !prev)}
                    style={{
                      width: "100%", padding: "16px 20px", background: "rgba(255,255,255,0.01)",
                      border: "none", color: "#e2e8f0", fontSize: 13, fontWeight: 700, cursor: "pointer",
                      display: "flex", justifyContent: "space-between", alignItems: "center"
                    }}
                  >
                    <span>{financeNormalOpen ? "▼" : "▶"} View all normal categories ({finData.normal_categories.length})</span>
                  </button>

                  {financeNormalOpen && (
                    <div style={{ background: "#09090b", padding: "10px 24px 24px", borderTop: "1px solid rgba(255,255,255,0.03)" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 13 }}>
                        <thead style={{ color: "#64748b", textTransform: "uppercase", fontSize: 11, letterSpacing: "0.5px" }}>
                          <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                            <th style={{ padding: "10px 0" }}>Category</th>
                            <th style={{ padding: "10px 0" }}>This Month</th>
                            <th style={{ padding: "10px 0" }}>6-Month Average</th>
                            <th style={{ padding: "10px 0" }}>Deviation</th>
                          </tr>
                        </thead>
                        <tbody style={{ color: "#a1a1aa" }}>
                          {finData.normal_categories.map((c, idx) => (
                            <tr key={idx} style={{ borderBottom: "1px solid rgba(255,255,255,0.03)" }}>
                              <td style={{ padding: "12px 0", fontWeight: 700, color: "#fff" }}>{c.category}</td>
                              <td style={{ padding: "12px 0" }}>{formatCurrency(c.current_month_spend)}</td>
                              <td style={{ padding: "12px 0" }}>{formatCurrency(c.avg_monthly_spend)}</td>
                              <td style={{ padding: "12px 0", color: c.deviation_percent > 0 ? "#f59e0b" : "#10b981" }}>
                                {c.deviation_percent > 0 ? `+${c.deviation_percent}%` : `${c.deviation_percent}%`}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

            </div>
          )}
        </div>

        {/* ──────────────────────────────────────────────────────────── */}
        {/* SECTION 4: SALES REVENUE FORECAST                             */}
        {/* ──────────────────────────────────────────────────────────── */}
        <div ref={salesRef} style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.03)", borderRadius: 16, padding: 32, scrollMarginTop: 32 }}>
          
          {/* Header */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 28, flexWrap: "wrap", gap: 16 }}>
            <div>
              <h2 style={{ fontSize: 20, fontWeight: 800, color: "#fff", display: "flex", alignItems: "center", gap: 8 }}>
                📈 Sales Revenue Forecast
                <InfoTooltip content="Aggregates monthly order revenues over the previous 6 complete calendar months. Fits a linear trend line to project next-month returns." />
              </h2>
            </div>

            {!salesLoading && !salesError && salesData && (
              <div>
                {(() => {
                  const tr = salesData.revenue_trend;
                  const color = tr === "Growing" ? "#10b981" : tr === "Declining" ? "#ef4444" : "#3b82f6";
                  return (
                    <span style={{ fontSize: 11, padding: "6px 12px", borderRadius: 20, background: `${color}15`, color: color, border: `1px solid ${color}30`, fontWeight: 700 }}>
                      {tr === "Growing" ? "📈 Growing" : tr === "Declining" ? "📉 Declining" : "➡ Stable"}
                    </span>
                  );
                })()}
              </div>
            )}
          </div>

          {salesLoading ? (
            <ChartSkeleton />
          ) : salesError ? (
            <div style={{ background: "rgba(239,68,68,0.03)", border: "1px solid rgba(239,68,68,0.15)", padding: 16, borderRadius: 12, display: "flex", alignItems: "center", gap: 10, color: "#f87171" }}>
              <AlertCircle size={18} />
              <span style={{ fontSize: 13 }}>{salesError}</span>
            </div>
          ) : !salesData || salesData.monthly_revenue.length === 0 ? (
            <div style={{ padding: "40px", textAlign: "center", color: "#64748b" }}>
              <span style={{ fontSize: 40 }}>📈</span>
              <h4 style={{ color: "#fff", margin: "12px 0 4px" }}>No sales data yet</h4>
              <p style={{ fontSize: 13 }}>Expected revenues will project once order history is available.</p>
            </div>
          ) : (
            <div>
              {/* Stat Cards Row */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 20, marginBottom: 32 }} className="summary-strip">
                <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 12, padding: 20 }}>
                  <div style={{ fontSize: 11, color: "#64748b", fontWeight: 700 }}>Total Revenue (6m)</div>
                  <div style={{ fontSize: 22, fontWeight: 900, color: "#fff", marginTop: 8 }}>
                    <AnimatedCounter value={salesData.total_revenue_6_months} isCurrency />
                  </div>
                </div>

                <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 12, padding: 20 }}>
                  <div style={{ fontSize: 11, color: "#64748b", fontWeight: 700 }}>Avg Monthly Growth</div>
                  <div style={{ fontSize: 22, fontWeight: 900, color: salesData.avg_monthly_growth_rate_percent >= 0 ? "#10b981" : "#ef4444", marginTop: 8 }}>
                    <AnimatedCounter value={salesData.avg_monthly_growth_rate_percent} isPercent />
                  </div>
                </div>

                {salesData.best_month && (
                  <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 12, padding: 20 }}>
                    <div style={{ fontSize: 11, color: "#64748b", fontWeight: 700 }}>Best Month</div>
                    <div style={{ fontSize: 22, fontWeight: 900, color: "#fff", marginTop: 8 }}>
                      {salesData.best_month.month_name.slice(0, 3)}
                    </div>
                    <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>{formatCurrency(salesData.best_month.revenue)}</div>
                  </div>
                )}

                {salesData.projected_next_month && (
                  <div style={{ background: "linear-gradient(to tr, rgba(99,102,241,0.08) 0%, rgba(168,85,247,0.08) 100%)", border: "1px solid rgba(139,92,246,0.25)", borderRadius: 12, padding: 20 }}>
                    <div style={{ fontSize: 11, color: "#a5b4fc", fontWeight: 700 }}>Projected Next Month</div>
                    <div style={{ fontSize: 22, fontWeight: 900, color: "#fff", marginTop: 8 }}>
                      {formatCurrency(salesData.projected_next_month.projected_revenue)}
                    </div>
                    <div style={{ fontSize: 10, color: "#64748b", marginTop: 2 }}>Indicative estimate ({salesData.projected_next_month.month_name})</div>
                  </div>
                )}
              </div>

              {/* Composed Chart */}
              <div style={{ background: "#09090b", border: "1px solid rgba(255,255,255,0.03)", borderRadius: 16, padding: 28, marginBottom: 32 }}>
                <div style={{ height: 260, width: "100%" }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={salesChartData} margin={{ left: -10, right: 10, top: 10, bottom: 5 }}>
                      <CartesianGrid stroke="rgba(255,255,255,0.02)" vertical={false} />
                      <XAxis dataKey="name" stroke="#52525b" fontSize={11} tickLine={false} />
                      <YAxis stroke="#52525b" fontSize={11} tickLine={false} tickFormatter={(val) => `₹${(val / 1000).toFixed(0)}k`} />
                      <Tooltip
                        formatter={(value, name) => [formatCurrency(Number(value)), name === "revenue" ? "Actual Revenue" : name === "projected" ? "Projected Revenue" : "Trend"]}
                        contentStyle={{ background: "#09090b", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8 }}
                      />
                      {/* Past Months bars */}
                      <Bar dataKey="revenue" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={26} />
                      
                      {/* Projected Month bar */}
                      <Bar dataKey="projected" fill="rgba(168,85,247,0.15)" stroke="#a855f7" strokeWidth={1.5} strokeDasharray="3 3" radius={[4, 4, 0, 0]} barSize={26} />
                      
                      {/* Trend line */}
                      <Line type="monotone" dataKey="trend" stroke="#10b981" strokeWidth={2.5} dot={false} />

                      {/* Reference line for average */}
                      <ReferenceLine y={salesData.total_revenue_6_months / 6.0} stroke="rgba(255,255,255,0.2)" strokeDasharray="3 3" label={{ value: "6-month avg", fill: "#64748b", fontSize: 10, position: "top" }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
                <div style={{ fontSize: 11, color: "#52525b", fontStyle: "italic", marginTop: 12 }}>
                  Forecast is based on historical trend analysis and is indicative only.
                </div>
              </div>

              {/* Monthly Breakdown Table */}
              <div style={{ background: "#09090b", borderRadius: 12, border: "1px solid rgba(255,255,255,0.03)", overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", minWidth: 800 }}>
                  <thead style={{ background: "rgba(255,255,255,0.02)", color: "#64748b", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.5px" }}>
                    <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                      <th style={{ padding: "12px 20px" }}>Month</th>
                      <th style={{ padding: "12px 20px" }}>Revenue</th>
                      <th style={{ padding: "12px 20px" }}>Orders Count</th>
                      <th style={{ padding: "12px 20px" }}>vs Previous Month</th>
                      <th style={{ padding: "12px 20px" }}>vs Average</th>
                    </tr>
                  </thead>
                  <tbody style={{ color: "#e2e8f0", fontSize: 13 }}>
                    {salesTableData.map((row, idx) => {
                      const prevColor = row.vsPreviousPercent >= 0 ? "#10b981" : "#ef4444";
                      const avgColor = row.vsAveragePercent >= 0 ? "#10b981" : "#ef4444";

                      return (
                        <tr key={idx} style={{ borderBottom: "1px solid rgba(255,255,255,0.03)" }}>
                          <td style={{ padding: "12px 20px", fontWeight: 700 }}>{row.month_name}</td>
                          <td style={{ padding: "12px 20px", fontWeight: 600 }}>{formatCurrency(row.revenue)}</td>
                          <td style={{ padding: "12px 20px" }}>{row.order_count} orders</td>
                          <td style={{ padding: "12px 20px", color: prevColor, fontWeight: 600 }}>
                            {idx === 0 ? "—" : (row.vsPreviousPercent >= 0 ? `▲ +${row.vsPreviousPercent.toFixed(1)}%` : `▼ ${row.vsPreviousPercent.toFixed(1)}%`)}
                          </td>
                          <td style={{ padding: "12px 20px", color: avgColor, fontWeight: 600 }}>
                            {row.vsAveragePercent >= 0 ? `▲ +${row.vsAveragePercent.toFixed(1)}%` : `▼ ${row.vsAveragePercent.toFixed(1)}%`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </>
    )}
      </main>
        );
      })()}

      {/* ──────────────────────────────────────────────────────────── */}
      {/* EMPLOYEE PERFORMANCE DETAILS MODAL                           */}
      {/* ──────────────────────────────────────────────────────────── */}
      {selectedEmployeeId !== null && (
        <div style={{
          position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
          background: "rgba(2, 2, 3, 0.8)", backdropFilter: "blur(12px)",
          display: "flex", alignItems: "center", justifyContent: "center",
          zIndex: 1000, padding: 24, animation: "fadeIn 0.2s ease-out"
        }} onClick={() => setSelectedEmployeeId(null)}>
          <div style={{
            background: "#09090b", border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: 24, width: "100%", maxWidth: 1000, maxHeight: "90vh",
            display: "flex", flexDirection: "column", overflow: "hidden",
            boxShadow: "0 25px 50px -12px rgba(0,0,0,0.8)",
            animation: "slideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1)"
          }} onClick={(e) => e.stopPropagation()}>
            
            {/* Modal Header */}
            <div style={{
              padding: "24px 32px", borderBottom: "1px solid rgba(255,255,255,0.05)",
              display: "flex", justifyContent: "space-between", alignItems: "center",
              background: "rgba(255,255,255,0.01)"
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <div style={{
                  width: 54, height: 54, borderRadius: "50%",
                  background: "linear-gradient(135deg, #6366f1 0%, #a855f7 100%)",
                  color: "#fff", display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 20, fontWeight: 800, border: "2px solid rgba(255,255,255,0.1)"
                }}>
                  {employeeDetails ? employeeDetails.employee_name.charAt(0) : "E"}
                </div>
                <div>
                  <h3 style={{ fontSize: 22, fontWeight: 900, color: "#fff", margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                    {employeeDetails ? employeeDetails.employee_name : "Loading..."}
                    {employeeDetails && (
                      <span style={{
                        fontSize: 10, padding: "2px 8px", borderRadius: 12,
                        background: employeeDetails.is_active ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)",
                        color: employeeDetails.is_active ? "#10b981" : "#ef4444",
                        border: employeeDetails.is_active ? "1px solid rgba(16,185,129,0.2)" : "1px solid rgba(239,68,68,0.2)"
                      }}>
                        {employeeDetails.is_active ? "Active" : "Inactive"}
                      </span>
                    )}
                  </h3>
                  <p style={{ fontSize: 13, color: "#94a3b8", margin: "4px 0 0" }}>
                    {employeeDetails ? `${employeeDetails.designation} · ${employeeDetails.department_name}` : "Please wait"}
                  </p>
                </div>
              </div>
              
              <button 
                onClick={() => setSelectedEmployeeId(null)}
                style={{
                  background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)",
                  borderRadius: "50%", width: 36, height: 36, display: "flex", alignItems: "center",
                  justifyContent: "center", color: "#94a3b8", cursor: "pointer", transition: "all 0.2s"
                }}
                onMouseEnter={e => { e.currentTarget.style.background = "rgba(239,68,68,0.15)"; e.currentTarget.style.color = "#f87171"; }}
                onMouseLeave={e => { e.currentTarget.style.background = "rgba(255,255,255,0.03)"; e.currentTarget.style.color = "#94a3b8"; }}
              >
                <X size={18} />
              </button>
            </div>
            
            {/* Modal Body */}
            {detailsLoading ? (
              <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 80, gap: 16 }}>
                <RefreshCw className="animate-spin" size={32} style={{ color: "#6366f1" }} />
                <span style={{ fontSize: 14, color: "#64748b" }}>Fetching employee dossier and leave analysis...</span>
              </div>
            ) : detailsError ? (
              <div style={{ flex: 1, padding: 40, textAlign: "center" }}>
                <div style={{ background: "rgba(239,68,68,0.05)", border: "1px solid rgba(239,68,68,0.2)", borderRadius: 16, padding: "24px 32px", display: "inline-block" }}>
                  <AlertCircle size={28} style={{ color: "#ef4444", marginBottom: 12 }} />
                  <div style={{ fontSize: 15, fontWeight: 700, color: "#fca5a5" }}>{detailsError}</div>
                  <button 
                    onClick={() => fetchEmployeeDetails(selectedEmployeeId)}
                    style={{ marginTop: 16, padding: "8px 16px", borderRadius: 8, background: "#ef4444", color: "#fff", border: "none", cursor: "pointer", fontWeight: 600 }}
                  >
                    Retry
                  </button>
                </div>
              </div>
            ) : employeeDetails ? (
              <div style={{ flex: 1, overflowY: "auto", padding: "28px 32px" }}>
                
                {/* Upper Section: Core details grid & performance progress ring */}
                <div style={{ display: "grid", gridTemplateColumns: "1.2fr 0.8fr", gap: 32, marginBottom: 32 }}>
                  
                  {/* Left Column: Personal info cards */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
                    
                    <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 16, padding: 16, display: "flex", alignItems: "center", gap: 12 }}>
                      <Briefcase size={20} style={{ color: "#6366f1", opacity: 0.8 }} />
                      <div>
                        <div style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase", fontWeight: 700 }}>Employee ID</div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: "#fff", marginTop: 4 }}>EMP{employeeDetails.employee_id.toString().padStart(3, "0")}</div>
                      </div>
                    </div>

                    <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 16, padding: 16, display: "flex", alignItems: "center", gap: 12 }}>
                      <Calendar size={20} style={{ color: "#10b981", opacity: 0.8 }} />
                      <div>
                        <div style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase", fontWeight: 700 }}>Date of Joining</div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: "#fff", marginTop: 4 }}>
                          {employeeDetails.date_of_joining !== "N/A" ? new Date(employeeDetails.date_of_joining).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "N/A"}
                        </div>
                      </div>
                    </div>

                    <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 16, padding: 16, display: "flex", alignItems: "center", gap: 12 }}>
                      <Mail size={20} style={{ color: "#a855f7", opacity: 0.8 }} />
                      <div style={{ overflow: "hidden" }}>
                        <div style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase", fontWeight: 700 }}>Email Address</div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: "#fff", marginTop: 4, textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap" }} title={employeeDetails.email}>{employeeDetails.email}</div>
                      </div>
                    </div>

                    <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 16, padding: 16, display: "flex", alignItems: "center", gap: 12 }}>
                      <Phone size={20} style={{ color: "#f59e0b", opacity: 0.8 }} />
                      <div>
                        <div style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase", fontWeight: 700 }}>Phone Number</div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: "#fff", marginTop: 4 }}>{employeeDetails.phone}</div>
                      </div>
                    </div>

                    <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 16, padding: "16px 20px", gridColumn: "span 2", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <DollarSign size={20} style={{ color: "#2563eb", opacity: 0.8 }} />
                        <div>
                          <div style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase", fontWeight: 700 }}>CTC (Annualized)</div>
                          <div style={{ fontSize: 15, fontWeight: 900, color: "#fff", marginTop: 4 }}>{formatCurrency(employeeDetails.salary)}</div>
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <MapPin size={18} style={{ color: "#64748b" }} />
                        <div style={{ fontSize: 11, color: "#94a3b8", textAlign: "right" }}>{employeeDetails.address}</div>
                      </div>
                    </div>

                  </div>
                  
                  {/* Right Column: Performance scorecard metrics circular badge */}
                  <div style={{
                    background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)",
                    borderRadius: 20, padding: 24, display: "flex", alignItems: "center", gap: 24
                  }}>
                    <div style={{ transform: "scale(1.3)", transformOrigin: "center" }}>
                      <CircularProgress 
                        score={employeeDetails.scores.total_score} 
                        color={getLabelColor(employeeDetails.scores.performance_label)} 
                      />
                    </div>
                    <div>
                      <div style={{ fontSize: 11, color: "#64748b", textTransform: "uppercase", fontWeight: 700 }}>Performance Rating</div>
                      <h4 style={{ fontSize: 20, fontWeight: 900, color: getLabelColor(employeeDetails.scores.performance_label), margin: "4px 0 2px" }}>
                        {employeeDetails.scores.performance_label}
                      </h4>
                      <p style={{ fontSize: 11, color: "#94a3b8", margin: 0 }}>
                        Score calculated for {selectedMonthName}.
                      </p>
                    </div>
                  </div>

                </div>

                {/* Leaves Breakdown (Horizontal comparative bar) */}
                <div style={{ background: "rgba(255,255,255,0.01)", border: "1px solid rgba(255,255,255,0.03)", borderRadius: 20, padding: 24, marginBottom: 32 }}>
                  <h4 style={{ fontSize: 14, fontWeight: 800, color: "#fff", margin: "0 0 18px", display: "flex", alignItems: "center", gap: 8 }}>
                    📊 Leaves Summary Calendar Year {selectedYear}
                  </h4>
                  
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 20 }}>
                    {[
                      { key: "casual", label: "Casual Leaves", color: "#f59e0b", icon: "🟡" },
                      { key: "sick", label: "Sick Leaves", color: "#ef4444", icon: "🔴" },
                      { key: "annual", label: "Annual Leaves", color: "#10b981", icon: "🟢" }
                    ].map((leave) => {
                      const summary = (employeeDetails.leave_summary as any)[leave.key];
                      const percent = summary.allocated > 0 ? Math.min(100, (summary.taken / summary.allocated) * 100) : 0;
                      return (
                        <div key={leave.key} style={{ background: "rgba(255,255,255,0.02)", borderRadius: 16, padding: "16px 20px", border: "1px solid rgba(255,255,255,0.04)" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                            <span style={{ fontSize: 12, fontWeight: 700, color: "#94a3b8" }}>{leave.icon} {leave.label}</span>
                            <span style={{ fontSize: 11, fontWeight: 800, color: "#fff" }}>{summary.taken} / {summary.allocated} d</span>
                          </div>
                          <div style={{ width: "100%", height: 6, background: "#1f2937", borderRadius: 4, overflow: "hidden", marginBottom: 8 }}>
                            <div style={{ width: `${percent}%`, height: "100%", background: leave.color, borderRadius: 4 }}></div>
                          </div>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "#64748b" }}>
                            <span>Taken: {summary.taken} days</span>
                            <span style={{ color: "#fff", fontWeight: 700 }}>{summary.remaining} left</span>
                          </div>
                        </div>
                      );
                    })}

                    <div style={{ background: "rgba(255,255,255,0.02)", borderRadius: 16, padding: "16px 20px", border: "1px solid rgba(255,255,255,0.04)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: "#94a3b8" }}>⚪ Unpaid Leaves</span>
                        <span style={{ fontSize: 15, fontWeight: 900, color: "#a855f7" }}>{employeeDetails.leave_summary.unpaid.taken} days</span>
                      </div>
                      <div style={{ fontSize: 10, color: "#64748b", marginTop: 14 }}>
                        Approved leave periods beyond paid quotas.
                      </div>
                    </div>
                  </div>
                </div>

                {/* 30-Day Performance Visualizations Trend Graph */}
                <div style={{ background: "#09090b", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 20, padding: 24, marginBottom: 32 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                    <div>
                      <h4 style={{ fontSize: 14, fontWeight: 800, color: "#fff", margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                        📈 Attendance Status Timeline - {selectedMonthName}
                      </h4>
                      <p style={{ fontSize: 11, color: "#64748b", margin: "4px 0 0" }}>
                        Real-time visualization tracking weekdays attendance ratings and approved leaves.
                      </p>
                    </div>
                    
                    {/* Graph Legend */}
                    <div style={{ display: "flex", gap: 16, fontSize: 10, color: "#94a3b8" }}>
                      <span style={{ display: "flex", alignItems: "center", gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: "50%", background: "#3b82f6" }}></span> Present (100%)</span>
                      <span style={{ display: "flex", alignItems: "center", gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: "50%", background: "#f59e0b" }}></span> Late / Half-Day (50%)</span>
                      <span style={{ display: "flex", alignItems: "center", gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: "50%", background: "#a855f7" }}></span> Leave (80%)</span>
                      <span style={{ display: "flex", alignItems: "center", gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: "50%", background: "#ef4444" }}></span> Absent (0%)</span>
                    </div>
                  </div>

                  <div style={{ height: 180, width: "100%" }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={employeeDetails.attendance_summary.trend} margin={{ left: -30, right: 10, top: 10, bottom: 5 }}>
                        <defs>
                          <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#818cf8" stopOpacity={0.25}/>
                            <stop offset="95%" stopColor="#818cf8" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid stroke="rgba(255,255,255,0.02)" vertical={false} />
                        <XAxis dataKey="date" stroke="#52525b" fontSize={9} tickLine={false} />
                        <YAxis 
                          stroke="#52525b" 
                          fontSize={9} 
                          tickLine={false} 
                          domain={[0, 1.1]} 
                          ticks={[0, 0.5, 0.8, 1.0]} 
                          tickFormatter={(val) => {
                            if (val === 1.0) return "Present";
                            if (val === 0.8) return "Leave";
                            if (val === 0.5) return "Late/Half";
                            if (val === 0) return "Absent";
                            return "";
                          }}
                        />
                        <Tooltip
                          formatter={(value, name, props) => {
                            const status = props.payload.status;
                            return [status, "Daily Status"];
                          }}
                          contentStyle={{ background: "#09090b", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8, fontSize: 11 }}
                        />
                        {/* Area Fill */}
                        <Bar dataKey="value" fill="url(#colorValue)" barSize={40} opacity={0.3} />
                        {/* Status Dots */}
                        <Line 
                          type="monotone" 
                          dataKey="value" 
                          stroke="#818cf8" 
                          strokeWidth={2} 
                          dot={(props: any) => {
                            const { cx, cy, payload } = props;
                            if (payload.status === "Weekend" || payload.value === null) return null;
                            let color = "#ef4444";
                            if (payload.status === "Present") color = "#3b82f6";
                            else if (payload.status === "Half-Day" || payload.status === "Late") color = "#f59e0b";
                            else if (payload.status === "Leave") color = "#a855f7";
                            
                            return (
                              <circle key={cx} cx={cx} cy={cy} r={3.5} fill={color} stroke="#09090b" strokeWidth={1} />
                            );
                          }}
                          connectNulls={true}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Lower Tabs Interface: Leaves Request Log / Recent Tasks / Recent Attendance */}
                <div>
                  <div style={{ display: "flex", gap: 8, borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: 12, marginBottom: 18 }}>
                    {[
                      { id: "leaves", label: "Leave Requests History", icon: <FileText size={14} /> },
                      { id: "tasks", label: "Tasks Checklist", icon: <CheckSquare size={14} /> },
                      { id: "attendance", label: "Attendance Log", icon: <Calendar size={14} /> }
                    ].map((tab) => {
                      const active = activeDetailsTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          onClick={() => setActiveDetailsTab(tab.id as any)}
                          style={{
                            padding: "6px 12px",
                            borderRadius: 8,
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: "pointer",
                            border: "none",
                            background: active ? "rgba(255,255,255,0.04)" : "transparent",
                            color: active ? "#fff" : "#71717a",
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                            transition: "all 0.15s"
                          }}
                        >
                          {tab.icon}
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Tab Contents: Leave Requests History */}
                  {activeDetailsTab === "leaves" && (
                    <div style={{ overflowX: "auto" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 12 }}>
                        <thead style={{ color: "#64748b", textTransform: "uppercase", fontSize: 10, letterSpacing: "0.5px" }}>
                          <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                            <th style={{ padding: "10px 12px" }}>Leave Type</th>
                            <th style={{ padding: "10px 12px" }}>Duration</th>
                            <th style={{ padding: "10px 12px" }}>Applied On</th>
                            <th style={{ padding: "10px 12px" }}>Reason</th>
                            <th style={{ padding: "10px 12px", textAlign: "right" }}>Status</th>
                          </tr>
                        </thead>
                        <tbody style={{ color: "#e2e8f0" }}>
                          {employeeDetails.leave_history.length === 0 ? (
                            <tr><td colSpan={5} style={{ padding: 24, textAlign: "center", color: "#64748b" }}>No leave requests filed yet.</td></tr>
                          ) : (
                            employeeDetails.leave_history.map((l) => {
                              let statusColor = "#64748b";
                              if (l.status === "Approved") statusColor = "#10b981";
                              else if (l.status === "Rejected") statusColor = "#ef4444";
                              else if (l.status === "Pending") statusColor = "#f59e0b";

                              return (
                                <tr key={l.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.02)" }}>
                                  <td style={{ padding: "12px 12px", fontWeight: 700 }}>{l.leave_type}</td>
                                  <td style={{ padding: "12px 12px" }}>
                                    <div style={{ fontWeight: 600 }}>{l.days} {l.days === 1 ? "day" : "days"}</div>
                                    <div style={{ fontSize: 9, color: "#64748b", marginTop: 2 }}>
                                      {new Date(l.start_date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} to {new Date(l.end_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                                    </div>
                                  </td>
                                  <td style={{ padding: "12px 12px", color: "#94a3b8" }}>
                                    {l.applied_on ? new Date(l.applied_on).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "N/A"}
                                  </td>
                                  <td style={{ padding: "12px 12px", color: "#94a3b8", maxWidth: 200, textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap" }} title={l.reason || ""}>
                                    {l.reason || "—"}
                                  </td>
                                  <td style={{ padding: "12px 12px", textAlign: "right" }}>
                                    <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 10, background: `${statusColor}15`, color: statusColor, border: `1px solid ${statusColor}30`, fontWeight: 700 }}>
                                      {l.status}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Tab Contents: Tasks Checklist */}
                  {activeDetailsTab === "tasks" && (
                    <div style={{ overflowX: "auto" }}>
                      {/* Task Stats Strip */}
                      <div style={{ display: "flex", gap: 12, marginBottom: 16 }}>
                        {[
                          { label: "To Do", count: employeeDetails.task_summary.counts.to_do, color: "#94a3b8" },
                          { label: "In Progress", count: employeeDetails.task_summary.counts.in_progress, color: "#3b82f6" },
                          { label: "Review", count: employeeDetails.task_summary.counts.review, color: "#f59e0b" },
                          { label: "Completed", count: employeeDetails.task_summary.counts.done, color: "#10b981" }
                        ].map((s) => (
                          <div key={s.label} style={{ fontSize: 10, padding: "4px 10px", borderRadius: 6, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.04)" }}>
                            <span style={{ color: s.color }}>{s.label}: </span>
                            <span style={{ fontWeight: 800, color: "#fff" }}>{s.count}</span>
                          </div>
                        ))}
                      </div>

                      <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 12 }}>
                        <thead style={{ color: "#64748b", textTransform: "uppercase", fontSize: 10, letterSpacing: "0.5px" }}>
                          <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                            <th style={{ padding: "10px 12px" }}>Task Title</th>
                            <th style={{ padding: "10px 12px" }}>Project</th>
                            <th style={{ padding: "10px 12px" }}>Due Date</th>
                            <th style={{ padding: "10px 12px" }}>Priority</th>
                            <th style={{ padding: "10px 12px", textAlign: "right" }}>Status</th>
                          </tr>
                        </thead>
                        <tbody style={{ color: "#e2e8f0" }}>
                          {employeeDetails.task_summary.list.length === 0 ? (
                            <tr><td colSpan={5} style={{ padding: 24, textAlign: "center", color: "#64748b" }}>No tasks assigned.</td></tr>
                          ) : (
                            employeeDetails.task_summary.list.map((t) => {
                              let statusColor = "#64748b";
                              const statusLower = t.status.toLowerCase();
                              if (statusLower === "done" || statusLower === "completed") statusColor = "#10b981";
                              else if (statusLower === "in progress" || statusLower === "in_progress") statusColor = "#3b82f6";
                              else if (statusLower === "review") statusColor = "#f59e0b";
                              else if (statusLower === "to do" || statusLower === "to_do") statusColor = "#94a3b8";

                              let priorityColor = "#94a3b8";
                              if (t.priority === "Critical" || t.priority === "High") priorityColor = "#ef4444";
                              else if (t.priority === "Medium") priorityColor = "#f59e0b";

                              return (
                                <tr key={t.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.02)" }}>
                                  <td style={{ padding: "12px 12px", fontWeight: 600 }}>{t.title}</td>
                                  <td style={{ padding: "12px 12px", color: "#94a3b8" }}>{t.project_name}</td>
                                  <td style={{ padding: "12px 12px", color: "#94a3b8" }}>
                                    {t.due_date ? new Date(t.due_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—"}
                                  </td>
                                  <td style={{ padding: "12px 12px" }}>
                                    <span style={{ color: priorityColor, fontWeight: 600 }}>{t.priority}</span>
                                  </td>
                                  <td style={{ padding: "12px 12px", textAlign: "right" }}>
                                    <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 10, background: `${statusColor}15`, color: statusColor, border: `1px solid ${statusColor}30`, fontWeight: 700 }}>
                                      {t.status}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Tab Contents: Attendance Log */}
                  {activeDetailsTab === "attendance" && (
                    <div style={{ overflowX: "auto" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 12 }}>
                        <thead style={{ color: "#64748b", textTransform: "uppercase", fontSize: 10, letterSpacing: "0.5px" }}>
                          <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                            <th style={{ padding: "10px 12px" }}>Date</th>
                            <th style={{ padding: "10px 12px" }}>Check In</th>
                            <th style={{ padding: "10px 12px" }}>Check Out</th>
                            <th style={{ padding: "10px 12px", textAlign: "right" }}>Status</th>
                          </tr>
                        </thead>
                        <tbody style={{ color: "#e2e8f0" }}>
                          {employeeDetails.attendance_summary.list.length === 0 ? (
                            <tr><td colSpan={4} style={{ padding: 24, textAlign: "center", color: "#64748b" }}>No attendance logs found in the last 30 days.</td></tr>
                          ) : (
                            employeeDetails.attendance_summary.list.map((a) => {
                              let statusColor = "#64748b";
                              if (a.status === "Present") statusColor = "#10b981";
                              else if (a.status === "Absent") statusColor = "#ef4444";
                              else if (a.status === "Half-Day" || a.status === "Late") statusColor = "#f59e0b";

                              return (
                                <tr key={a.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.02)" }}>
                                  <td style={{ padding: "12px 12px", fontWeight: 700 }}>
                                    {new Date(a.date).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
                                  </td>
                                  <td style={{ padding: "12px 12px", color: "#94a3b8" }}>
                                    {a.check_in ? new Date(a.check_in).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "—"}
                                  </td>
                                  <td style={{ padding: "12px 12px", color: "#94a3b8" }}>
                                    {a.check_out ? new Date(a.check_out).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "—"}
                                  </td>
                                  <td style={{ padding: "12px 12px", textAlign: "right" }}>
                                    <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 10, background: `${statusColor}15`, color: statusColor, border: `1px solid ${statusColor}30`, fontWeight: 700 }}>
                                      {a.status}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}

                </div>

              </div>
            ) : null}

          </div>
        </div>
      )}

      {/* Global CSS Style Animations */}
      <style jsx global>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: scale(0.98); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes slideIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .table-row-hover:hover {
          background: rgba(255, 255, 255, 0.015) !important;
        }
        @media (max-width: 1024px) {
          .summary-strip {
            grid-template-columns: repeat(2, 1fr) !important;
          }
        }
        @media (max-width: 640px) {
          .summary-strip {
            grid-template-columns: 1fr !important;
          }
          .anomaly-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>

    </div>
  );
}
