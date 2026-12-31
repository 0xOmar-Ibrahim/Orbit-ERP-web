import React, { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../../../Services/api";
import { hrFetchAll, hrRequest } from "../shared/hrRequest";
import "./Payroll.css";

const AVATAR_COLORS = ["blue", "purple", "teal", "amber"];
const PAGE_SIZE = 10;

const PAYROLL_STATUS_LABELS = {
  draft: "Draft",
  approved: "Approved",
  paid: "Paid",
  cancelled: "Cancelled",
};

const APPRAISAL_STATUS_LABELS = {
  draft: "Draft",
  in_progress: "In progress",
  done: "Done",
  cancelled: "Cancelled",
};

async function fetchAllEmployees() {
  const employees = [];
  let page = 1;
  let hasNextPage = true;

  while (hasNextPage) {
    const response = await apiRequest(
      `/auth/employee/?page_size=100&page=${page}`
    );
    const rows = Array.isArray(response)
      ? response
      : response?.results ||
        response?.employees ||
        response?.Employees ||
        [];

    employees.push(...rows);

    if (Array.isArray(response)) {
      hasNextPage = false;
    } else if (response?.next) {
      page += 1;
    } else if (
      Number.isFinite(Number(response?.count)) &&
      employees.length < Number(response.count)
    ) {
      page += 1;
    } else {
      hasNextPage = false;
    }

    if (!rows.length) hasNextPage = false;
  }

  return employees;
}

function getEmployeeId(emp) {
  return emp?.employee_id ?? emp?.id ?? null;
}

function getEmployeeName(emp) {
  if (!emp) return "Unknown employee";
  return (
    `${emp.first_name || ""} ${emp.last_name || ""}`.trim() ||
    emp.name ||
    emp.username ||
    emp.email ||
    `Employee #${getEmployeeId(emp)}`
  );
}

function getEmployeeRole(emp) {
  if (!emp) return "";
  return (
    emp.job_title ||
    emp.position_title ||
    emp.position ||
    emp.role ||
    emp.department_name ||
    ""
  );
}

function getInitials(name) {
  return (
    String(name || "")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("") || "?"
  );
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString("en-US");
}

function formatMonthKey(dateStr) {
  if (!dateStr) return "";
  const match = String(dateStr).match(/^(\d{4})-(\d{2})/);
  return match ? `${match[1]}-${match[2]}` : "";
}

function formatMonthLabel(monthKey) {
  if (!monthKey || monthKey === "all") return "All periods";
  const [year, month] = monthKey.split("-").map(Number);
  if (!year || !month) return monthKey;
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

function monthKeyToRange(monthKey) {
  const [year, month] = String(monthKey || "").split("-").map(Number);
  if (!year || !month) {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    const lastDay = new Date(y, m, 0).getDate();
    const mm = String(m).padStart(2, "0");
    return {
      period_start: `${y}-${mm}-01`,
      period_end: `${y}-${mm}-${String(lastDay).padStart(2, "0")}`,
    };
  }
  const lastDay = new Date(year, month, 0).getDate();
  const mm = String(month).padStart(2, "0");
  return {
    period_start: `${year}-${mm}-01`,
    period_end: `${year}-${mm}-${String(lastDay).padStart(2, "0")}`,
  };
}

function formatAppraisalPeriod(start, end) {
  if (!start && !end) return "—";
  if (start && end) return `${start} → ${end}`;
  return start || end;
}

function currentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

const emptyForm = {
  employee_id: "",
  contract_id: "",
  period_start: "",
  period_end: "",
  base_salary: "",
  allowances: "0",
  deductions: "0",
  currency: "EGP",
  status: "draft",
  payment_date: "",
};

const Payroll = () => {
  const [payrolls, setPayrolls] = useState([]);
  const [appraisals, setAppraisals] = useState([]);
  const [employees, setEmployees] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [selectedPeriod, setSelectedPeriod] = useState("all");
  const [payrollSearch, setPayrollSearch] = useState("");
  const [payrollStatusFilter, setPayrollStatusFilter] = useState("all");
  const [appraisalSearch, setAppraisalSearch] = useState("");
  const [appraisalStatusFilter, setAppraisalStatusFilter] = useState("all");
  const [payrollPage, setPayrollPage] = useState(1);
  const [appraisalPage, setAppraisalPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");

  const [employeeSearch, setEmployeeSearch] = useState("");
  const [employeeDropdownOpen, setEmployeeDropdownOpen] = useState(false);
  const [contracts, setContracts] = useState([]);
  const [contractsLoading, setContractsLoading] = useState(false);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [payrollRows, appraisalRows, employeeRows] = await Promise.all([
        hrFetchAll("payrolls/"),
        hrFetchAll("appraisals/"),
        fetchAllEmployees().catch(() => []),
      ]);
      setPayrolls(payrollRows);
      setAppraisals(appraisalRows);
      setEmployees(employeeRows);

      if (payrollRows.length > 0) {
        const firstMonth = formatMonthKey(payrollRows[0].period_start);
        setSelectedPeriod((prev) =>
          prev === "all" && firstMonth ? firstMonth : prev
        );
      }
    } catch (err) {
      setError(err?.message || "Failed to load payroll and appraisal data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useEffect(() => {
    const handleOutsideClick = () => {
      setOpenMenuId(null);
      setEmployeeDropdownOpen(false);
    };
    if (openMenuId || employeeDropdownOpen) {
      window.addEventListener("click", handleOutsideClick);
      return () => window.removeEventListener("click", handleOutsideClick);
    }
  }, [openMenuId, employeeDropdownOpen]);

  useEffect(() => {
    setPayrollPage(1);
  }, [selectedPeriod, payrollSearch, payrollStatusFilter]);

  useEffect(() => {
    setAppraisalPage(1);
  }, [appraisalSearch, appraisalStatusFilter]);

  const employeeMap = useMemo(() => {
    const map = new Map();
    employees.forEach((emp, index) => {
      const id = getEmployeeId(emp);
      if (id != null) {
        map.set(String(id), {
          ...emp,
          _color: AVATAR_COLORS[index % AVATAR_COLORS.length],
        });
      }
    });
    return map;
  }, [employees]);

  const filteredEmployees = useMemo(() => {
    const q = employeeSearch.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter((emp) =>
      getEmployeeName(emp).toLowerCase().includes(q)
    );
  }, [employees, employeeSearch]);

  const periods = useMemo(() => {
    const set = new Set();
    payrolls.forEach((p) => {
      const key = formatMonthKey(p.period_start);
      if (key) set.add(key);
    });
    return Array.from(set).sort().reverse();
  }, [payrolls]);

  const visiblePayrolls = useMemo(() => {
    const q = payrollSearch.trim().toLowerCase();
    return payrolls.filter((item) => {
      if (
        selectedPeriod !== "all" &&
        formatMonthKey(item.period_start) !== selectedPeriod
      ) {
        return false;
      }

      const rawStatus = String(item.status || "draft").toLowerCase();
      if (payrollStatusFilter !== "all" && rawStatus !== payrollStatusFilter) {
        return false;
      }

      if (!q) return true;

      const emp = employeeMap.get(String(item.employee_id));
      const empName = getEmployeeName(emp || { employee_id: item.employee_id });
      const empRole = getEmployeeRole(emp);
      const statusLabel = PAYROLL_STATUS_LABELS[rawStatus] || rawStatus;

      return (
        empName.toLowerCase().includes(q) ||
        empRole.toLowerCase().includes(q) ||
        statusLabel.toLowerCase().includes(q)
      );
    });
  }, [
    payrolls,
    selectedPeriod,
    payrollStatusFilter,
    payrollSearch,
    employeeMap,
  ]);

  const visibleAppraisals = useMemo(() => {
    const q = appraisalSearch.trim().toLowerCase();
    return appraisals.filter((review) => {
      const rawStatus = String(review.status || "draft").toLowerCase();
      if (
        appraisalStatusFilter !== "all" &&
        rawStatus !== appraisalStatusFilter
      ) {
        return false;
      }

      if (!q) return true;

      const emp = employeeMap.get(String(review.employee_id));
      const rev = employeeMap.get(String(review.reviewer_id));
      const empName = getEmployeeName(
        emp || { employee_id: review.employee_id }
      );
      const revName = getEmployeeName(
        rev || { employee_id: review.reviewer_id }
      );
      const periodText = formatAppraisalPeriod(
        review.period_start,
        review.period_end
      );
      const statusLabel = APPRAISAL_STATUS_LABELS[rawStatus] || rawStatus;

      return (
        empName.toLowerCase().includes(q) ||
        revName.toLowerCase().includes(q) ||
        periodText.toLowerCase().includes(q) ||
        statusLabel.toLowerCase().includes(q)
      );
    });
  }, [appraisals, appraisalStatusFilter, appraisalSearch, employeeMap]);

  const totalPayrollPages = Math.max(
    1,
    Math.ceil(visiblePayrolls.length / PAGE_SIZE)
  );
  const currentPayrollPage = Math.min(payrollPage, totalPayrollPages);
  const payrollStartIndex = (currentPayrollPage - 1) * PAGE_SIZE;
  const paginatedPayrolls = useMemo(
    () =>
      visiblePayrolls.slice(payrollStartIndex, payrollStartIndex + PAGE_SIZE),
    [visiblePayrolls, payrollStartIndex]
  );

  const totalAppraisalPages = Math.max(
    1,
    Math.ceil(visibleAppraisals.length / PAGE_SIZE)
  );
  const currentAppraisalPage = Math.min(appraisalPage, totalAppraisalPages);
  const appraisalStartIndex = (currentAppraisalPage - 1) * PAGE_SIZE;
  const paginatedAppraisals = useMemo(
    () =>
      visibleAppraisals.slice(
        appraisalStartIndex,
        appraisalStartIndex + PAGE_SIZE
      ),
    [visibleAppraisals, appraisalStartIndex]
  );

  const totalNetPay = useMemo(
    () =>
      visiblePayrolls
        .filter((item) => String(item.status).toLowerCase() !== "cancelled")
        .reduce((sum, item) => {
          const net =
            item.net_pay != null
              ? Number(item.net_pay)
              : Number(item.base_salary || 0) +
                Number(item.allowances || 0) -
                Number(item.deductions || 0);
          return sum + net;
        }, 0),
    [visiblePayrolls]
  );

  const calculatedNetPay = useMemo(() => {
    const base = Number(form.base_salary || 0);
    const allow = Number(form.allowances || 0);
    const deduct = Number(form.deductions || 0);
    return (
      (Number.isFinite(base) ? base : 0) +
      (Number.isFinite(allow) ? allow : 0) -
      (Number.isFinite(deduct) ? deduct : 0)
    );
  }, [form.base_salary, form.allowances, form.deductions]);

  const loadContractsForEmployee = useCallback(
    async (employeeId, preserveContractId = "") => {
      if (!employeeId) {
        setContracts([]);
        return;
      }
      setContractsLoading(true);
      try {
        const rows = await hrFetchAll("contracts/", {
          employee_id: employeeId,
        });
        setContracts(rows);
        if (preserveContractId) {
          setForm((prev) => ({
            ...prev,
            contract_id: String(preserveContractId),
          }));
        } else if (rows.length > 0) {
          const preferred =
            rows.find((c) => String(c.status).toLowerCase() === "active") ||
            rows[0];
          setForm((prev) => ({
            ...prev,
            contract_id: String(preferred.contract_id),
            base_salary:
              prev.base_salary === "" && preferred.wage != null
                ? String(preferred.wage)
                : prev.base_salary,
            currency: preferred.currency || prev.currency || "EGP",
          }));
        } else {
          setForm((prev) => ({ ...prev, contract_id: "" }));
        }
      } catch {
        setContracts([]);
      } finally {
        setContractsLoading(false);
      }
    },
    []
  );

  const openAddModal = () => {
    const range = monthKeyToRange(
      selectedPeriod !== "all" ? selectedPeriod : currentMonthKey()
    );
    setEditingId(null);
    setForm({
      ...emptyForm,
      period_start: range.period_start,
      period_end: range.period_end,
    });
    setEmployeeSearch("");
    setEmployeeDropdownOpen(false);
    setContracts([]);
    setFormError("");
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    const emp = employeeMap.get(String(item.employee_id));
    setEditingId(item.payroll_id);
    setForm({
      employee_id: String(item.employee_id || ""),
      contract_id: item.contract_id ? String(item.contract_id) : "",
      period_start: item.period_start || "",
      period_end: item.period_end || "",
      base_salary: String(item.base_salary ?? ""),
      allowances: String(item.allowances ?? "0"),
      deductions: String(item.deductions ?? "0"),
      currency: item.currency || "EGP",
      status: String(item.status || "draft").toLowerCase(),
      payment_date: item.payment_date || "",
    });
    setEmployeeSearch(
      emp ? getEmployeeName(emp) : `Employee #${item.employee_id}`
    );
    setEmployeeDropdownOpen(false);
    setFormError("");
    setModalOpen(true);
    setOpenMenuId(null);
    loadContractsForEmployee(
      item.employee_id,
      item.contract_id ? String(item.contract_id) : ""
    );
  };

  const closeModal = () => {
    if (saving) return;
    setModalOpen(false);
    setEditingId(null);
    setEmployeeDropdownOpen(false);
    setFormError("");
  };

  const handleSelectEmployee = (emp) => {
    const id = String(getEmployeeId(emp) || "");
    setEmployeeSearch(getEmployeeName(emp));
    setEmployeeDropdownOpen(false);
    setForm((prev) => ({
      ...prev,
      employee_id: id,
      contract_id: "",
      base_salary: "",
    }));
    loadContractsForEmployee(id);
  };

  const handleContractChange = (contractId) => {
    const selected = contracts.find(
      (c) => String(c.contract_id) === String(contractId)
    );
    setForm((prev) => ({
      ...prev,
      contract_id: contractId,
      base_salary:
        selected?.wage != null ? String(selected.wage) : prev.base_salary,
      currency: selected?.currency || prev.currency,
    }));
  };

  const handleSavePayroll = async (e) => {
    e.preventDefault();
    const employeeId = Number(form.employee_id);
    const baseSalary = Number(form.base_salary);
    const allowances = Number(form.allowances || 0);
    const deductions = Number(form.deductions || 0);

    if (!employeeId) {
      setFormError("Please select an employee.");
      return;
    }
    if (!form.period_start || !form.period_end) {
      setFormError("Please select both Period start and Period end.");
      return;
    }
    if (form.period_end <= form.period_start) {
      setFormError("Period end must be after period start.");
      return;
    }
    if (
      form.base_salary === "" ||
      !Number.isFinite(baseSalary) ||
      baseSalary < 0 ||
      allowances < 0 ||
      deductions < 0
    ) {
      setFormError("Salary, allowances, and deductions cannot be negative.");
      return;
    }

    const payload = {
      employee_id: employeeId,
      contract_id: form.contract_id ? Number(form.contract_id) : null,
      period_start: form.period_start,
      period_end: form.period_end,
      base_salary: baseSalary.toFixed(2),
      allowances: allowances.toFixed(2),
      deductions: deductions.toFixed(2),
      currency: form.currency || "EGP",
      status: form.status || "draft",
      payment_date:
        form.status === "paid" && form.payment_date ? form.payment_date : null,
    };

    setSaving(true);
    setFormError("");
    try {
      if (editingId) {
        await hrRequest("payrolls/", {
          method: "PATCH",
          body: { payroll_id: editingId, ...payload },
        });
      } else {
        await hrRequest("payrolls/", {
          method: "POST",
          body: payload,
        });
      }
      const savedMonth = formatMonthKey(form.period_start);
      if (savedMonth) setSelectedPeriod(savedMonth);
      setModalOpen(false);
      setEditingId(null);
      await loadAllData();
    } catch (err) {
      setFormError(err?.message || "Failed to save payroll record.");
    } finally {
      setSaving(false);
    }
  };

  const handleCancelPayroll = async (payrollId) => {
    setOpenMenuId(null);
    setError("");
    try {
      await hrRequest("payrolls/", {
        method: "PATCH",
        body: { payroll_id: payrollId, status: "cancelled" },
      });
      await loadAllData();
    } catch (err) {
      setError(err?.message || "Failed to cancel payroll.");
    }
  };

  const headerPeriodText =
    selectedPeriod === "all"
      ? "All periods"
      : formatMonthLabel(selectedPeriod);

  const primaryCurrency =
    visiblePayrolls.find((p) => p.currency)?.currency || "EGP";

  return (
    <div className="hr-payroll-page">
      <header className="hr-payroll-heading">
        <div>
          <p className="hr-payroll-eyebrow">WORKSPACE MANAGEMENT</p>
          <h1>Pay and performance</h1>
          <p className="hr-payroll-description">
            Payroll runs and appraisals.
          </p>
        </div>

        <button
          type="button"
          className="hr-payroll-add-btn"
          onClick={openAddModal}
        >
          <span aria-hidden="true">+</span>
          <span>Add payroll</span>
        </button>
      </header>

      {error && (
        <div className="hr-payroll-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={loadAllData}>
            Retry
          </button>
        </div>
      )}

      <section className="hr-payroll-card" aria-label="Payroll">
        <div className="hr-payroll-card-header">
          <div className="hr-payroll-card-title-group">
            <div className="hr-payroll-icon-box" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <rect x="3" y="5" width="18" height="14" rx="2.5" />
                <path d="M16 12h5v3h-5a1.5 1.5 0 0 1 0-3z" />
                <path d="M3 9h18" />
              </svg>
            </div>
            <div>
              <h2>Payroll &middot; {headerPeriodText}</h2>
              <p>
                {visiblePayrolls.length}{" "}
                {visiblePayrolls.length === 1 ? "employee" : "employees"} in
                this payroll period
              </p>
            </div>
          </div>

          <div className="hr-payroll-period-select-wrap">
            <select
              className="hr-payroll-period-select"
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              aria-label="Select payroll period"
            >
              <option value="all">All periods</option>
              {periods.map((period) => (
                <option key={period} value={period}>
                  {formatMonthLabel(period)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="hr-payroll-toolbar">
          <input
            type="text"
            className="hr-payroll-search-input"
            placeholder="Search by employee, role, or status..."
            value={payrollSearch}
            onChange={(e) => setPayrollSearch(e.target.value)}
            aria-label="Search payroll records"
          />

          <select
            className="hr-payroll-filter-select"
            value={payrollStatusFilter}
            onChange={(e) => setPayrollStatusFilter(e.target.value)}
            aria-label="Filter payroll by status"
          >
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="approved">Approved</option>
            <option value="paid">Paid</option>
            <option value="cancelled">Cancelled</option>
          </select>

          {(payrollSearch || payrollStatusFilter !== "all") && (
            <button
              type="button"
              className="hr-payroll-clear-btn"
              onClick={() => {
                setPayrollSearch("");
                setPayrollStatusFilter("all");
              }}
            >
              Clear
            </button>
          )}
        </div>

        <div className="hr-payroll-table-wrap">
          <table className="hr-payroll-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th className="num">Base</th>
                <th className="num">Allowances</th>
                <th className="num">Deductions</th>
                <th className="num">Net pay</th>
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="hr-payroll-empty">
                    Loading payroll records...
                  </td>
                </tr>
              ) : paginatedPayrolls.length === 0 ? (
                <tr>
                  <td colSpan={7} className="hr-payroll-empty">
                    No payroll records found. Click &quot;+ Add payroll&quot;
                    to create one.
                  </td>
                </tr>
              ) : (
                paginatedPayrolls.map((item) => {
                  const emp = employeeMap.get(String(item.employee_id));
                  const empName = getEmployeeName(
                    emp || { employee_id: item.employee_id }
                  );
                  const empRole = getEmployeeRole(emp);
                  const avatarColor = emp?._color || "blue";

                  const netPay =
                    item.net_pay != null
                      ? Number(item.net_pay)
                      : Number(item.base_salary || 0) +
                        Number(item.allowances || 0) -
                        Number(item.deductions || 0);

                  const rawStatus = String(item.status || "draft").toLowerCase();
                  const statusLabel =
                    PAYROLL_STATUS_LABELS[rawStatus] || item.status;

                  return (
                    <tr key={item.payroll_id}>
                      <td>
                        <div className="hr-payroll-emp-cell">
                          <span className={`hr-payroll-avatar ${avatarColor}`}>
                            {getInitials(empName)}
                          </span>
                          <div>
                            <div className="hr-payroll-emp-name">{empName}</div>
                            {empRole && (
                              <div className="hr-payroll-emp-role">
                                {empRole}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="num">{formatNumber(item.base_salary)}</td>
                      <td className="num">{formatNumber(item.allowances)}</td>
                      <td className="num">{formatNumber(item.deductions)}</td>
                      <td className="num strong">{formatNumber(netPay)}</td>
                      <td>
                        <span className={`hr-payroll-status ${rawStatus}`}>
                          <span className="dot" aria-hidden="true" />
                          {statusLabel}
                        </span>
                      </td>
                      <td className="hr-payroll-row-actions">
                        <button
                          type="button"
                          className="hr-payroll-icon-action"
                          onClick={() => openEditModal(item)}
                          title="Edit payroll"
                          aria-label={`Edit ${empName}`}
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                          </svg>
                        </button>

                        <div
                          className="hr-payroll-menu-wrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            className="hr-payroll-icon-action"
                            onClick={() =>
                              setOpenMenuId(
                                openMenuId === item.payroll_id
                                  ? null
                                  : item.payroll_id
                              )
                            }
                            title="More actions"
                            aria-label={`More actions for ${empName}`}
                          >
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                              <circle cx="5" cy="12" r="1.5" />
                              <circle cx="12" cy="12" r="1.5" />
                              <circle cx="19" cy="12" r="1.5" />
                            </svg>
                          </button>

                          {openMenuId === item.payroll_id && (
                            <div className="hr-payroll-dropdown" role="menu">
                              <button
                                type="button"
                                onClick={() => openEditModal(item)}
                              >
                                Edit payroll
                              </button>
                              <button
                                type="button"
                                className="danger"
                                onClick={() =>
                                  handleCancelPayroll(item.payroll_id)
                                }
                              >
                                Cancel payroll
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {!loading && visiblePayrolls.length > 0 && (
          <div className="hr-payroll-pagination">
            <span className="hr-payroll-page-info">
              Showing {payrollStartIndex + 1}&ndash;
              {Math.min(payrollStartIndex + PAGE_SIZE, visiblePayrolls.length)}{" "}
              of {visiblePayrolls.length}
            </span>

            <div className="hr-payroll-page-controls">
              <button
                type="button"
                className="hr-payroll-page-btn"
                disabled={currentPayrollPage <= 1}
                onClick={() =>
                  setPayrollPage((prev) => Math.max(1, prev - 1))
                }
              >
                Previous
              </button>

              <span className="hr-payroll-page-num">
                Page {currentPayrollPage} of {totalPayrollPages}
              </span>

              <button
                type="button"
                className="hr-payroll-page-btn"
                disabled={currentPayrollPage >= totalPayrollPages}
                onClick={() =>
                  setPayrollPage((prev) =>
                    Math.min(totalPayrollPages, prev + 1)
                  )
                }
              >
                Next
              </button>
            </div>
          </div>
        )}

        <div className="hr-payroll-formula-note">
          Net pay = base + allowances &minus; deductions. Amounts in{" "}
          {primaryCurrency}.
        </div>

        <div className="hr-payroll-total-bar">
          <div className="hr-payroll-total-label">
            <strong>Total net pay</strong>
            <span>Excludes cancelled payroll</span>
          </div>
          <div className="hr-payroll-total-amount">
            <strong>{formatNumber(totalNetPay)}</strong>
            <span>{primaryCurrency}</span>
          </div>
        </div>
      </section>

      <section className="hr-payroll-card" aria-label="Appraisals">
        <div className="hr-payroll-card-header">
          <div className="hr-payroll-card-title-group">
            <div className="hr-payroll-icon-box" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <polygon points="12 3 14.9 8.9 21.4 9.8 16.7 14.4 17.8 20.9 12 17.8 6.2 20.9 7.3 14.4 2.6 9.8 9.1 8.9 12 3" />
              </svg>
            </div>
            <div>
              <h2>Appraisals</h2>
              <p>A little reflection. A lot of growth.</p>
            </div>
          </div>

          <span className="hr-payroll-count-pill">
            {visibleAppraisals.length}{" "}
            {visibleAppraisals.length === 1 ? "review" : "reviews"}
          </span>
        </div>

        <div className="hr-payroll-toolbar">
          <input
            type="text"
            className="hr-payroll-search-input"
            placeholder="Search by employee, reviewer, period, or status..."
            value={appraisalSearch}
            onChange={(e) => setAppraisalSearch(e.target.value)}
            aria-label="Search appraisals"
          />

          <select
            className="hr-payroll-filter-select"
            value={appraisalStatusFilter}
            onChange={(e) => setAppraisalStatusFilter(e.target.value)}
            aria-label="Filter appraisals by status"
          >
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="in_progress">In progress</option>
            <option value="done">Done</option>
            <option value="cancelled">Cancelled</option>
          </select>

          {(appraisalSearch || appraisalStatusFilter !== "all") && (
            <button
              type="button"
              className="hr-payroll-clear-btn"
              onClick={() => {
                setAppraisalSearch("");
                setAppraisalStatusFilter("all");
              }}
            >
              Clear
            </button>
          )}
        </div>

        <div className="hr-payroll-table-wrap">
          <table className="hr-payroll-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Reviewer</th>
                <th>Period</th>
                <th className="num">Rating</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="hr-payroll-empty">
                    Loading appraisals...
                  </td>
                </tr>
              ) : paginatedAppraisals.length === 0 ? (
                <tr>
                  <td colSpan={5} className="hr-payroll-empty">
                    No appraisals found.
                  </td>
                </tr>
              ) : (
                paginatedAppraisals.map((review) => {
                  const emp = employeeMap.get(String(review.employee_id));
                  const rev = employeeMap.get(String(review.reviewer_id));
                  const empName = getEmployeeName(
                    emp || { employee_id: review.employee_id }
                  );
                  const revName = getEmployeeName(
                    rev || { employee_id: review.reviewer_id }
                  );
                  const avatarColor = emp?._color || "blue";

                  const rawStatus = String(
                    review.status || "draft"
                  ).toLowerCase();
                  const statusLabel =
                    APPRAISAL_STATUS_LABELS[rawStatus] || review.status;
                  const statusClass = rawStatus.replace("_", "-");

                  return (
                    <tr key={review.appraisal_id}>
                      <td>
                        <div className="hr-payroll-emp-cell">
                          <span className={`hr-payroll-avatar ${avatarColor}`}>
                            {getInitials(empName)}
                          </span>
                          <div className="hr-payroll-emp-name">{empName}</div>
                        </div>
                      </td>
                      <td>{revName}</td>
                      <td>
                        {formatAppraisalPeriod(
                          review.period_start,
                          review.period_end
                        )}
                      </td>
                      <td className="num">
                        {review.rating !== null &&
                        review.rating !== undefined ? (
                          <span className="hr-payroll-rating">
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                              <polygon points="12 3 14.9 8.9 21.4 9.8 16.7 14.4 17.8 20.9 12 17.8 6.2 20.9 7.3 14.4 2.6 9.8 9.1 8.9 12 3" />
                            </svg>
                            <strong>{review.rating}</strong>
                            <span>/ 5</span>
                          </span>
                        ) : (
                          <span className="hr-payroll-muted-dash">&mdash;</span>
                        )}
                      </td>
                      <td>
                        <span className={`hr-payroll-status ${statusClass}`}>
                          <span className="dot" aria-hidden="true" />
                          {statusLabel}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {!loading && visibleAppraisals.length > 0 && (
          <div className="hr-payroll-pagination">
            <span className="hr-payroll-page-info">
              Showing {appraisalStartIndex + 1}&ndash;
              {Math.min(appraisalStartIndex + PAGE_SIZE, visibleAppraisals.length)}{" "}
              of {visibleAppraisals.length}
            </span>

            <div className="hr-payroll-page-controls">
              <button
                type="button"
                className="hr-payroll-page-btn"
                disabled={currentAppraisalPage <= 1}
                onClick={() =>
                  setAppraisalPage((prev) => Math.max(1, prev - 1))
                }
              >
                Previous
              </button>

              <span className="hr-payroll-page-num">
                Page {currentAppraisalPage} of {totalAppraisalPages}
              </span>

              <button
                type="button"
                className="hr-payroll-page-btn"
                disabled={currentAppraisalPage >= totalAppraisalPages}
                onClick={() =>
                  setAppraisalPage((prev) =>
                    Math.min(totalAppraisalPages, prev + 1)
                  )
                }
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>

      {modalOpen && (
        <div className="hr-payroll-modal-backdrop" onClick={closeModal}>
          <div
            className="hr-payroll-modal"
            onClick={(e) => {
              e.stopPropagation();
              setEmployeeDropdownOpen(false);
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="payroll-modal-title"
          >
            <div className="hr-payroll-modal-header">
              <div>
                <h3 id="payroll-modal-title">
                  {editingId ? "Edit payroll" : "Add payroll"}
                </h3>
                <p>Set up an employee&apos;s pay for the selected period.</p>
              </div>
              <button
                type="button"
                className="hr-payroll-modal-close"
                onClick={closeModal}
                aria-label="Close"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSavePayroll} className="hr-payroll-modal-form">
              {formError && (
                <div className="hr-payroll-form-error">{formError}</div>
              )}

              <div className="hr-payroll-form-grid">
                <div
                  className="hr-payroll-field hr-payroll-search-select"
                  onClick={(e) => e.stopPropagation()}
                >
                  <label>
                    Employee <span className="req">*</span>
                  </label>
                  <div className="hr-payroll-search-input-wrap">
                    <input
                      type="text"
                      value={employeeSearch}
                      onFocus={() => setEmployeeDropdownOpen(true)}
                      onChange={(e) => {
                        setEmployeeSearch(e.target.value);
                        setEmployeeDropdownOpen(true);
                        if (form.employee_id) {
                          setForm((prev) => ({
                            ...prev,
                            employee_id: "",
                            contract_id: "",
                          }));
                          setContracts([]);
                        }
                      }}
                      placeholder="Search employees"
                      disabled={saving}
                    />
                    <span className="chevron" aria-hidden="true">
                      &#9662;
                    </span>
                  </div>

                  {employeeDropdownOpen && (
                    <div className="hr-payroll-search-list">
                      {filteredEmployees.length === 0 ? (
                        <div className="hr-payroll-search-empty">
                          No employees found
                        </div>
                      ) : (
                        filteredEmployees.map((emp) => {
                          const id = String(getEmployeeId(emp));
                          const isSelected = id === form.employee_id;
                          return (
                            <button
                              key={id}
                              type="button"
                              className={isSelected ? "selected" : ""}
                              onClick={() => handleSelectEmployee(emp)}
                            >
                              {getEmployeeName(emp)}
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                <div className="hr-payroll-field">
                  <label>
                    Employee contract <span className="req">*</span>
                  </label>
                  <select
                    value={form.contract_id}
                    onChange={(e) => handleContractChange(e.target.value)}
                    disabled={!form.employee_id || contractsLoading || saving}
                  >
                    {!form.employee_id ? (
                      <option value="">Select an employee first</option>
                    ) : contractsLoading ? (
                      <option value="">Loading contracts...</option>
                    ) : contracts.length === 0 ? (
                      <option value="">No contract (optional)</option>
                    ) : (
                      <>
                        <option value="">Select contract</option>
                        {contracts.map((c) => (
                          <option
                            key={c.contract_id}
                            value={String(c.contract_id)}
                          >
                            {c.contract_number || c.contract_type || "Contract"}{" "}
                            {c.wage != null
                              ? `(${formatNumber(c.wage)} ${c.currency || "EGP"})`
                              : ""}
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                </div>

                <div className="hr-payroll-field">
                  <label>
                    Period start <span className="req">*</span>
                  </label>
                  <input
                    type="date"
                    value={form.period_start}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        period_start: e.target.value,
                      }))
                    }
                    disabled={saving}
                  />
                </div>

                <div className="hr-payroll-field">
                  <label>
                    Period end <span className="req">*</span>
                  </label>
                  <input
                    type="date"
                    value={form.period_end}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        period_end: e.target.value,
                      }))
                    }
                    disabled={saving}
                  />
                </div>

                <div className="hr-payroll-field">
                  <label>
                    Base salary <span className="req">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.base_salary}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        base_salary: e.target.value,
                      }))
                    }
                    placeholder="0"
                    disabled={saving}
                  />
                </div>

                <div className="hr-payroll-field">
                  <label>Allowances</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.allowances}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        allowances: e.target.value,
                      }))
                    }
                    placeholder="0"
                    disabled={saving}
                  />
                </div>

                <div className="hr-payroll-field">
                  <label>Deductions</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.deductions}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        deductions: e.target.value,
                      }))
                    }
                    placeholder="0"
                    disabled={saving}
                  />
                </div>

                <div className="hr-payroll-field">
                  <label>Net pay</label>
                  <div className="hr-payroll-net-box">
                    <strong>{formatNumber(calculatedNetPay)}</strong>
                    <span>Calculated</span>
                  </div>
                </div>

                <div className="hr-payroll-field">
                  <label>Currency</label>
                  <select
                    value={form.currency}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, currency: e.target.value }))
                    }
                    disabled={saving}
                  >
                    <option value="EGP">EGP</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="SAR">SAR</option>
                    <option value="AED">AED</option>
                  </select>
                </div>

                <div className="hr-payroll-field">
                  <label>Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        status: e.target.value,
                        payment_date:
                          e.target.value === "paid" ? prev.payment_date : "",
                      }))
                    }
                    disabled={saving}
                  >
                    <option value="draft">DRAFT</option>
                    <option value="approved">APPROVED</option>
                    <option value="paid">PAID</option>
                    <option value="cancelled">CANCELLED</option>
                  </select>
                </div>

                <div className="hr-payroll-field full">
                  <label>Payment date</label>
                  <input
                    type="date"
                    value={form.payment_date}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        payment_date: e.target.value,
                      }))
                    }
                    disabled={form.status !== "paid" || saving}
                  />
                  <span className="hr-payroll-field-hint">
                    Available when payroll status is Paid.
                  </span>
                </div>
              </div>

              <div className="hr-payroll-modal-footer">
                <span className="hr-payroll-required-note">
                  <span className="req">*</span> Required fields
                </span>

                <div className="hr-payroll-modal-actions">
                  <button
                    type="button"
                    className="hr-payroll-btn-secondary"
                    onClick={closeModal}
                    disabled={saving}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="hr-payroll-add-btn"
                    disabled={saving}
                  >
                    <span>{saving ? "Saving..." : "Save payroll"}</span>
                    <span aria-hidden="true">&#10003;</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Payroll;