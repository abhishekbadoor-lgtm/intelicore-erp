"use client";

import { useEffect, useState } from "react";
import { financeApi } from "@/lib/financeApi";
import { getDepartments, getEmployees, Department, Employee } from "@/lib/hrApi";
import { Plus, Settings, Calendar, DollarSign, ArrowUpRight, BarChart2, Check, X, Edit, Trash, Play, ChevronDown, ChevronRight, FileSpreadsheet, AlertTriangle } from "lucide-react";

export default function DeductionsPage() {
  const [activeTab, setActiveTab] = useState<"rules" | "calculations">("rules");
  const [rules, setRules] = useState<any[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Rule Modal State
  const [showRuleModal, setShowRuleModal] = useState(false);
  const [editingRule, setEditingRule] = useState<any | null>(null);
  const [ruleForm, setRuleForm] = useState({
    rule_name: "",
    deduction_type: "percentage",
    value: 0,
    applies_to: "all_employees",
    department_id: "",
    employee_id: "",
    description: ""
  });

  // Calculation Tab State
  const [calcMonth, setCalcMonth] = useState(new Date().getMonth() + 1);
  const [calcYear, setCalcYear] = useState(new Date().getFullYear());
  const [calculating, setCalculating] = useState(false);
  const [showConfirmCalc, setShowConfirmCalc] = useState(false);
  const [calcResults, setCalcResults] = useState<any[]>([]);
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  // Summary Metrics
  const [summary, setSummary] = useState({
    total_rules: 0,
    active_rules: 0,
    monthly_deductions: [] as any[]
  });

  // Custom Confirm Modal State
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: "",
    message: "",
    onConfirm: () => {},
  });

  // Specific Employee Filters
  const [filterDepartmentId, setFilterDepartmentId] = useState<string>("");
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState<string>("");

  useEffect(() => {
    initData();
  }, []);

  const initData = async () => {
    setLoading(true);
    try {
      const [rulesData, deptData, empData, sumData] = await Promise.all([
        financeApi.getDeductionRules(),
        getDepartments().catch(() => []),
        getEmployees().catch(() => []),
        financeApi.getDeductionsSummary().catch(() => ({ total_rules: 0, active_rules: 0, monthly_deductions: [] }))
      ]);
      setRules(rulesData);
      setDepartments(deptData);
      setEmployees(empData);
      setSummary(sumData);
    } catch (error) {
      console.error("Failed to load deductions data", error);
    } finally {
      setLoading(false);
    }
  };

  const reloadRulesAndSummary = async () => {
    try {
      const [rulesData, sumData] = await Promise.all([
        financeApi.getDeductionRules(),
        financeApi.getDeductionsSummary()
      ]);
      setRules(rulesData);
      setSummary(sumData);
    } catch (error) {
      console.error("Failed to reload data", error);
    }
  };

  // Rule Actions
  const handleOpenAddModal = () => {
    setEditingRule(null);
    setFilterDepartmentId("");
    setEmployeeSearchQuery("");
    setRuleForm({
      rule_name: "",
      deduction_type: "percentage",
      value: 0,
      applies_to: "all_employees",
      department_id: "",
      employee_id: "",
      description: ""
    });
    setShowRuleModal(true);
  };

  const handleOpenEditModal = (rule: any) => {
    setEditingRule(rule);
    
    // Find the edited employee's department to pre-select the department filter
    const empObj = rule.employee_id ? employees.find(e => e.id === rule.employee_id) : null;
    const preselectedDeptId = empObj?.department?.id ? empObj.department.id.toString() : "";
    
    setFilterDepartmentId(preselectedDeptId);
    setEmployeeSearchQuery("");
    
    setRuleForm({
      rule_name: rule.rule_name,
      deduction_type: rule.deduction_type,
      value: rule.value,
      applies_to: rule.applies_to,
      department_id: rule.department_id ? rule.department_id.toString() : "",
      employee_id: rule.employee_id ? rule.employee_id.toString() : "",
      description: rule.description || ""
    });
    setShowRuleModal(true);
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ruleForm.value <= 0) {
      alert("Value must be greater than zero");
      return;
    }
    if (ruleForm.deduction_type === "percentage" && ruleForm.value > 100) {
      alert("Percentage value cannot exceed 100%");
      return;
    }
    if (ruleForm.applies_to === "specific_employee" && !ruleForm.employee_id) {
      alert("Please select an employee");
      return;
    }

    const payload = {
      ...ruleForm,
      value: parseFloat(ruleForm.value as any),
      department_id: ruleForm.applies_to === "specific_department" && ruleForm.department_id ? parseInt(ruleForm.department_id) : null,
      employee_id: ruleForm.applies_to === "specific_employee" && ruleForm.employee_id ? parseInt(ruleForm.employee_id) : null
    };

    try {
      if (editingRule) {
        await financeApi.updateDeductionRule(editingRule.id, payload);
      } else {
        await financeApi.createDeductionRule(payload);
      }
      setShowRuleModal(false);
      reloadRulesAndSummary();
    } catch (error: any) {
      alert(error.message || "Failed to save deduction rule");
    }
  };

  const handleToggleActive = async (rule: any) => {
    try {
      await financeApi.updateDeductionRule(rule.id, { is_active: !rule.is_active });
      reloadRulesAndSummary();
    } catch (error: any) {
      alert(error.message || "Failed to update status");
    }
  };

  const handleDeleteRule = (ruleId: number) => {
    setConfirmModal({
      isOpen: true,
      title: "Confirm Delete",
      message: "Are you sure you want to permanently delete this rule?",
      onConfirm: async () => {
        try {
          await financeApi.deleteDeductionRule(ruleId);
          reloadRulesAndSummary();
        } catch (error: any) {
          alert(error.message || "Failed to delete rule");
        }
      }
    });
  };

  // Calculation Actions
  const handleCalculate = async () => {
    setShowConfirmCalc(false);
    setCalculating(true);
    try {
      const employeeIds = employees.map(e => e.id);
      if (employeeIds.length === 0) {
        alert("No active employees found to calculate deductions.");
        return;
      }
      const results = await financeApi.calculateDeductions({
        employee_ids: employeeIds,
        month: calcMonth,
        year: calcYear
      });
      setCalcResults(results);
      reloadRulesAndSummary();
      alert(`Successfully calculated deductions for ${results.length} employees.`);
    } catch (error: any) {
      alert(error.message || "Calculation failed");
    } finally {
      setCalculating(false);
    }
  };

  const handleExportCSV = () => {
    if (calcResults.length === 0) return;
    const monthName = new Date(calcYear, calcMonth - 1).toLocaleString("default", { month: "long" });
    const headers = "Employee,Gross Salary (INR),Deductions (INR),Net Salary (INR)\n";
    const rows = calcResults.map((r: any) => {
      return `"${r.employee_name}",${r.gross.toFixed(2)},${r.deductions.toFixed(2)},${r.net.toFixed(2)}`;
    }).join("\n");

    const blob = new Blob([headers + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `deductions_calculation_${monthName}_${calcYear}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const formatCurrency = (amount: number) => {
    return amount.toLocaleString("en-IN", { style: "currency", currency: "INR" });
  };

  if (loading) {
    return (
      <div style={{ height: "80vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#0f1117", color: "#64748b" }}>
        <div style={{ width: 40, height: 40, border: "4px solid #6366f1", borderTopColor: "transparent", borderRadius: "50%", animation: "spin 1s linear infinite", marginBottom: 16 }}></div>
        <div style={{ fontSize: 14 }}>Loading Deductions & Tax Management...</div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div style={{ padding: 40, maxWidth: 1200, margin: "0 auto", fontFamily: "Inter, sans-serif" }}>
      
      {/* Page Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 40 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 800, color: "#fff", letterSpacing: "-0.5px", margin: 0 }}>Deductions & Tax Management</h1>
          <p style={{ color: "#94a3b8", marginTop: 6, fontSize: 14 }}>Configure payroll deduction rules and calculate monthly salaries breakdown</p>
        </div>
        
        {activeTab === "rules" && (
          <button
            onClick={handleOpenAddModal}
            style={{
              padding: "10px 20px", borderRadius: 8, background: "#6366f1",
              border: "none", color: "#fff", fontSize: 13, fontWeight: 700,
              cursor: "pointer", display: "flex", alignItems: "center", gap: 8,
              boxShadow: "0 4px 14px rgba(99,102,241,0.3)", transition: "all 0.2s"
            }}
          >
            <Plus size={16} /> Add Rule
          </button>
        )}
      </div>

      {/* KPI Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 24, marginBottom: 40 }}>
        <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, padding: 24 }}>
          <div style={{ color: "#94a3b8", fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>Configured Rules</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: "#fff", marginTop: 12 }}>{summary.total_rules}</div>
        </div>
        <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, padding: 24 }}>
          <div style={{ color: "#94a3b8", fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>Active Rules</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: "#10b981", marginTop: 12 }}>{summary.active_rules}</div>
        </div>
        <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, padding: 24 }}>
          <div style={{ color: "#94a3b8", fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>This Month Outflow Deducted</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: "#fb7185", marginTop: 12 }}>
            {formatCurrency(summary.monthly_deductions.reduce((acc, curr) => acc + curr.total_deducted, 0))}
          </div>
        </div>
      </div>

      {/* Tab Selectors */}
      <div style={{ display: "flex", gap: 12, borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: 16, marginBottom: 32 }}>
        <button
          onClick={() => setActiveTab("rules")}
          style={{
            padding: "8px 16px", borderRadius: 8, border: "none",
            background: activeTab === "rules" ? "rgba(99,102,241,0.15)" : "transparent",
            color: activeTab === "rules" ? "#818cf8" : "#94a3b8",
            fontWeight: activeTab === "rules" ? 700 : 500,
            fontSize: 14, cursor: "pointer", transition: "all 0.15s"
          }}
        >
          Deduction Rules
        </button>
        <button
          onClick={() => setActiveTab("calculations")}
          style={{
            padding: "8px 16px", borderRadius: 8, border: "none",
            background: activeTab === "calculations" ? "rgba(99,102,241,0.15)" : "transparent",
            color: activeTab === "calculations" ? "#818cf8" : "#94a3b8",
            fontWeight: activeTab === "calculations" ? 700 : 500,
            fontSize: 14, cursor: "pointer", transition: "all 0.15s"
          }}
        >
          Monthly Calculations
        </button>
      </div>

      {/* Tab 1 Content - Deduction Rules */}
      {activeTab === "rules" && (
        <div style={{ background: "#111827", borderRadius: 16, border: "1px solid #1f2937", overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
            <thead style={{ background: "#1f2937", color: "#94a3b8", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.5px" }}>
              <tr>
                <th style={{ padding: "16px 24px" }}>Rule Name</th>
                <th style={{ padding: "16px 24px" }}>Type</th>
                <th style={{ padding: "16px 24px" }}>Value</th>
                <th style={{ padding: "16px 24px" }}>Applies To</th>
                <th style={{ padding: "16px 24px" }}>Status</th>
                <th style={{ padding: "16px 24px", textAlign: "center" }}>Actions</th>
              </tr>
            </thead>
            <tbody style={{ color: "#e2e8f0", fontSize: 14 }}>
              {rules.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: "64px 24px", textAlign: "center", color: "#52525b" }}>
                    <div style={{ fontSize: 40, marginBottom: 12 }}>✂️</div>
                    <div style={{ fontWeight: 600, fontSize: 15, color: "#fff", marginBottom: 6 }}>No deduction rules configured yet</div>
                    <button onClick={handleOpenAddModal} style={{ background: "none", border: "none", color: "#818cf8", fontWeight: 700, cursor: "pointer", fontSize: 13 }}>Add your first rule</button>
                  </td>
                </tr>
              ) : (
                rules.map((rule) => (
                  <tr key={rule.id} style={{ borderBottom: "1px solid #1f2937" }}>
                    <td style={{ padding: "16px 24px" }}>
                      <div style={{ fontWeight: 600, color: "#fff" }}>{rule.rule_name}</div>
                      <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>{rule.description || "No description."}</div>
                    </td>
                    <td style={{ padding: "16px 24px", textTransform: "capitalize" }}>
                      {rule.deduction_type === "percentage" ? "Percentage" : "Fixed Amount"}
                    </td>
                    <td style={{ padding: "16px 24px", fontWeight: 700 }}>
                      {rule.deduction_type === "percentage" ? `${rule.value}%` : formatCurrency(rule.value)}
                    </td>
                    <td style={{ padding: "16px 24px" }}>
                      {rule.applies_to === "all_employees" && (
                        <span style={{ fontSize: 11, padding: "4px 8px", background: "rgba(255,255,255,0.05)", borderRadius: 6, color: "#cbd5e1" }}>All Employees</span>
                      )}
                      {rule.applies_to === "specific_department" && (
                        <span style={{ fontSize: 11, padding: "4px 8px", background: "rgba(99,102,241,0.1)", borderRadius: 6, color: "#818cf8" }}>
                          Dept: {departments.find(d => d.id === rule.department_id)?.name || `Dept #${rule.department_id}`}
                        </span>
                      )}
                      {rule.applies_to === "specific_employee" && (
                        <span style={{ fontSize: 11, padding: "4px 8px", background: "rgba(16,185,129,0.1)", borderRadius: 6, color: "#10b981" }}>
                          Emp: {employees.find(e => e.id === rule.employee_id)?.name || `Emp #${rule.employee_id}`}
                        </span>
                      )}
                    </td>
                    <td style={{ padding: "16px 24px" }}>
                      <button
                        onClick={() => handleToggleActive(rule)}
                        style={{
                          padding: "4px 10px", borderRadius: 20, border: "none", fontSize: 11, fontWeight: 700, cursor: "pointer",
                          background: rule.is_active ? "rgba(16,185,129,0.15)" : "rgba(239,68,68,0.15)",
                          color: rule.is_active ? "#10b981" : "#ef4444",
                          transition: "all 0.15s"
                        }}
                      >
                        {rule.is_active ? "Active" : "Inactive"}
                      </button>
                    </td>
                    <td style={{ padding: "16px 24px", textAlign: "center" }}>
                      <div style={{ display: "flex", justifyContent: "center", gap: 12 }}>
                        <button onClick={() => handleOpenEditModal(rule)} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", display: "flex", alignItems: "center" }} title="Edit"><Edit size={16} /></button>
                        <button onClick={() => handleDeleteRule(rule.id)} style={{ background: "none", border: "none", color: "#f87171", cursor: "pointer", display: "flex", alignItems: "center" }} title="Delete Permanently"><Trash size={16} /></button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 2 Content - Monthly Calculations */}
      {activeTab === "calculations" && (
        <div>
          {/* Controls Bar */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24, background: "#111827", padding: "16px 24px", borderRadius: 16, border: "1px solid #1f2937" }}>
            <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <span style={{ fontSize: 13, color: "#94a3b8", fontWeight: 600 }}>Payroll Period:</span>
              <select value={calcMonth} onChange={(e) => setCalcMonth(parseInt(e.target.value))} style={{ background: "#0f172a", color: "white", border: "1px solid #475569", padding: "8px 12px", borderRadius: 8, fontSize: 13 }}>
                {Array.from({ length: 12 }, (_, i) => <option key={i+1} value={i+1}>{new Date(0, i).toLocaleString("default", { month: "long" })}</option>)}
              </select>
              <input type="number" value={calcYear} onChange={(e) => setCalcYear(parseInt(e.target.value))} style={{ width: 80, background: "#0f172a", color: "white", border: "1px solid #475569", padding: "8px 12px", borderRadius: 8, fontSize: 13 }} />
              
              <button
                onClick={() => setShowConfirmCalc(true)}
                disabled={calculating}
                style={{
                  padding: "8px 16px", borderRadius: 8, background: "#6366f1", color: "#fff",
                  border: "none", fontWeight: 700, fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", gap: 8,
                  opacity: calculating ? 0.5 : 1
                }}
              >
                <Play size={14} /> {calculating ? "Calculating..." : "Calculate Deductions"}
              </button>
            </div>
            
            {calcResults.length > 0 && (
              <button
                onClick={handleExportCSV}
                style={{
                  padding: "8px 16px", borderRadius: 8, background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.08)", color: "#fff", fontSize: 13,
                  fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 8
                }}
              >
                <FileSpreadsheet size={16} /> Export CSV
              </button>
            )}
          </div>

          {/* Results Table */}
          <div style={{ background: "#111827", borderRadius: 16, border: "1px solid #1f2937", overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
              <thead style={{ background: "#1f2937", color: "#94a3b8", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.5px" }}>
                <tr>
                  <th style={{ width: 40 }}></th>
                  <th style={{ padding: "16px 20px" }}>Employee</th>
                  <th style={{ padding: "16px 20px" }}>Department</th>
                  <th style={{ padding: "16px 20px" }}>Gross Salary</th>
                  <th style={{ padding: "16px 20px" }}>Total Deductions</th>
                  <th style={{ padding: "16px 20px" }}>Net Salary</th>
                </tr>
              </thead>
              <tbody style={{ color: "#e2e8f0", fontSize: 14 }}>
                {calcResults.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ padding: "64px 24px", textAlign: "center", color: "#52525b" }}>
                      No deductions calculated for this period yet.
                    </td>
                  </tr>
                ) : (
                  calcResults.map((row, idx) => {
                    const isExpanded = expandedRow === row.employee_name;
                    return (
                      <>
                        <tr
                          key={idx}
                          onClick={() => setExpandedRow(isExpanded ? null : row.employee_name)}
                          style={{ borderBottom: "1px solid #1f2937", cursor: "pointer", background: isExpanded ? "rgba(255,255,255,0.01)" : "transparent" }}
                        >
                          <td style={{ padding: "16px 8px 16px 16px", textAlign: "center" }}>
                            {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                          </td>
                          <td style={{ padding: "16px 20px", fontWeight: 600, color: "#fff" }}>{row.employee_name}</td>
                          <td style={{ padding: "16px 20px", color: "#94a3b8" }}>
                            {employees.find(e => e.name === row.employee_name)?.department?.name || "General"}
                          </td>
                          <td style={{ padding: "16px 20px" }}>{formatCurrency(row.gross)}</td>
                          <td style={{ padding: "16px 20px", color: "#fb7185", fontWeight: 600 }}>-{formatCurrency(row.deductions)}</td>
                          <td style={{ padding: "16px 20px", color: "#818cf8", fontWeight: 700 }}>{formatCurrency(row.net)}</td>
                        </tr>
                        {isExpanded && (
                          <tr style={{ background: "rgba(255,255,255,0.02)" }}>
                            <td></td>
                            <td colSpan={5} style={{ padding: "12px 24px 18px" }}>
                              <div style={{ fontSize: 12, color: "#94a3b8", fontWeight: 700, marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.5px" }}>Deduction Breakdown</div>
                              <div style={{ display: "grid", gap: 8 }}>
                                {rules.filter(r => r.is_active).map(rule => {
                                  let amount = 0;
                                  const empObj = employees.find(e => e.name === row.employee_name);
                                  const applies = rule.applies_to === "all_employees" 
                                    || (rule.applies_to === "specific_department" && empObj?.department?.id === rule.department_id)
                                    || (rule.applies_to === "specific_employee" && empObj?.id === rule.employee_id);
                                  
                                  if (applies) {
                                    amount = rule.deduction_type === "percentage" ? row.gross * (rule.value / 100) : rule.value;
                                  }
                                  
                                  if (amount === 0) return null;
                                  return (
                                    <div key={rule.id} style={{ display: "flex", justifyContent: "space-between", maxWidth: 400, fontSize: 13, borderBottom: "1px solid rgba(255,255,255,0.03)", paddingBottom: 4 }}>
                                      <span style={{ color: "#e2e8f0" }}>{rule.rule_name} ({rule.deduction_type === "percentage" ? `${rule.value}%` : "Fixed"})</span>
                                      <span style={{ color: "#fb7185", fontWeight: 600 }}>-{formatCurrency(amount)}</span>
                                    </div>
                                  );
                                })}
                              </div>
                            </td>
                          </tr>
                        )}
                      </>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Rule Modal */}
      {showRuleModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 24, padding: 32, width: 480, maxWidth: "90%" }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: "#fff", marginBottom: 24, margin: 0 }}>
              {editingRule ? "Edit Deduction Rule" : "Add Deduction Rule"}
            </h2>
            
            <form onSubmit={handleSaveRule} style={{ display: "grid", gap: 20 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Rule Name *</label>
                <input
                  required
                  type="text"
                  value={ruleForm.rule_name}
                  onChange={(e) => setRuleForm({ ...ruleForm, rule_name: e.target.value })}
                  style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff" }}
                  placeholder="e.g. Professional Tax, Provident Fund"
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Type *</label>
                  <select
                    value={ruleForm.deduction_type}
                    onChange={(e) => setRuleForm({ ...ruleForm, deduction_type: e.target.value })}
                    style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff" }}
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed_amount">Fixed Amount (INR)</option>
                  </select>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Value *</label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    value={ruleForm.value}
                    onChange={(e) => setRuleForm({ ...ruleForm, value: parseFloat(e.target.value) || 0 })}
                    style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff" }}
                  />
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Applies To *</label>
                <select
                  value={ruleForm.applies_to}
                  onChange={(e) => setRuleForm({ ...ruleForm, applies_to: e.target.value })}
                  style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff" }}
                >
                  <option value="all_employees">All Employees</option>
                  <option value="specific_department">Specific Department</option>
                  <option value="specific_employee">Specific Employee</option>
                </select>
              </div>

              {ruleForm.applies_to === "specific_department" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Department *</label>
                  <select
                    required
                    value={ruleForm.department_id}
                    onChange={(e) => setRuleForm({ ...ruleForm, department_id: e.target.value })}
                    style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff" }}
                  >
                    <option value="">Select a department</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {ruleForm.applies_to === "specific_employee" && (
                <>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Department *</label>
                    <select
                      required
                      value={filterDepartmentId}
                      onChange={(e) => {
                        setFilterDepartmentId(e.target.value);
                        setRuleForm({ ...ruleForm, employee_id: "" }); // Reset employee selection on filter change
                      }}
                      style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff" }}
                    >
                      <option value="">Select a department...</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </div>

                  {filterDepartmentId ? (
                    <>
                      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Search Employee</label>
                        <input
                          type="text"
                          placeholder="Search by name or code..."
                          value={employeeSearchQuery}
                          onChange={(e) => setEmployeeSearchQuery(e.target.value)}
                          style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff" }}
                        />
                      </div>

                      {(() => {
                        const filteredEmployees = employees.filter((e) => {
                          if (e.department?.id?.toString() !== filterDepartmentId) {
                            return false;
                          }
                          if (employeeSearchQuery) {
                            const query = employeeSearchQuery.toLowerCase();
                            const nameMatch = e.name?.toLowerCase().includes(query);
                            const codeMatch = e.employee_code?.toLowerCase().includes(query);
                            return nameMatch || codeMatch;
                          }
                          return true;
                        });

                        return (
                          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                            <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Employee *</label>
                            <select
                              required
                              value={ruleForm.employee_id}
                              onChange={(e) => setRuleForm({ ...ruleForm, employee_id: e.target.value })}
                              style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff" }}
                            >
                              <option value="">Select an employee...</option>
                              {filteredEmployees.map((e) => (
                                <option key={e.id} value={e.id}>{e.name || e.employee_code}</option>
                              ))}
                            </select>
                            {filteredEmployees.length === 0 && (
                              <div style={{ fontSize: 12, color: "#ef4444", marginTop: 2 }}>
                                No employees found matching the filters in this department.
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </>
                  ) : (
                    <div style={{ padding: "16px", borderRadius: 8, background: "rgba(255,255,255,0.02)", border: "1px dashed rgba(255,255,255,0.08)", textAlign: "center", color: "#64748b", fontSize: 13, marginTop: 4 }}>
                      Please select a department first to search and select an employee.
                    </div>
                  )}
                </>
              )}

              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>Description</label>
                <textarea
                  value={ruleForm.description}
                  onChange={(e) => setRuleForm({ ...ruleForm, description: e.target.value })}
                  style={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#fff", height: 80, resize: "none" }}
                  placeholder="Notes about this deduction rule..."
                />
              </div>

              <div style={{ display: "flex", gap: 12, marginTop: 12 }}>
                <button
                  type="button"
                  onClick={() => setShowRuleModal(false)}
                  style={{ flex: 1, padding: "12px", borderRadius: 8, background: "rgba(255,255,255,0.05)", border: "none", color: "#94a3b8", fontWeight: 600, cursor: "pointer" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{ flex: 1, padding: "12px", borderRadius: 8, background: "#6366f1", border: "none", color: "#fff", fontWeight: 700, cursor: "pointer" }}
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Calculation Confirmation Dialog */}
      {showConfirmCalc && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 24, padding: 32, width: 400 }}>
            <h3 style={{ fontSize: 18, fontWeight: 700, color: "#fff", margin: 0, marginBottom: 12 }}>Confirm Calculation</h3>
            <p style={{ color: "#94a3b8", fontSize: 14, margin: 0, marginBottom: 24, lineHeight: 1.5 }}>
              This will calculate deductions for all employees for <strong>{new Date(calcYear, calcMonth - 1).toLocaleString("default", { month: "long" })} {calcYear}</strong>. Continue?
            </p>
            <div style={{ display: "flex", gap: 12 }}>
              <button
                onClick={() => setShowConfirmCalc(false)}
                style={{ flex: 1, padding: "10px", borderRadius: 8, background: "rgba(255,255,255,0.05)", border: "none", color: "#94a3b8", fontWeight: 600, cursor: "pointer" }}
              >
                Cancel
              </button>
              <button
                onClick={handleCalculate}
                style={{ flex: 1, padding: "10px", borderRadius: 8, background: "#6366f1", border: "none", color: "#fff", fontWeight: 700, cursor: "pointer" }}
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Custom Confirm Modal */}
      {confirmModal.isOpen && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1100, padding: 16 }}>
          <div style={{ background: "#09090b", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 24, width: "100%", maxWidth: 400, padding: 32, position: "relative" }}>
            <button onClick={() => setConfirmModal(p => ({ ...p, isOpen: false }))} style={{ position: "absolute", top: 20, right: 20, background: "none", border: "none", cursor: "pointer", color: "#71717a" }}>
              <X size={18} />
            </button>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
              <div style={{ width: 36, height: 36, borderRadius: "50%", background: "rgba(239,68,68,0.1)", display: "flex", alignItems: "center", justifyContent: "center", color: "#ef4444" }}>
                <AlertTriangle size={18} />
              </div>
              <h3 style={{ fontSize: 18, fontWeight: 800, color: "#fff", margin: 0 }}>{confirmModal.title}</h3>
            </div>
            <p style={{ fontSize: 14, color: "#a1a1aa", margin: "0 0 24px", lineHeight: 1.5 }}>{confirmModal.message}</p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 12 }}>
              <button onClick={() => setConfirmModal(p => ({ ...p, isOpen: false }))} style={{ padding: "10px 18px", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 10, color: "#fff", cursor: "pointer", fontSize: 13, fontWeight: 600 }}>
                Cancel
              </button>
              <button 
                onClick={() => {
                  setConfirmModal(p => ({ ...p, isOpen: false }));
                  confirmModal.onConfirm();
                }} 
                style={{ padding: "10px 22px", background: "#ef4444", color: "#fff", border: "none", borderRadius: 10, cursor: "pointer", fontSize: 13, fontWeight: 700 }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
