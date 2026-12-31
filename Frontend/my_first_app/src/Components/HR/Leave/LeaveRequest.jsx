import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import SearchSelect from "../shared/SearchSelect";
import { employeeIdOf, fullName } from "../shared/hrRequest";
import {
  createLeaveRequest,
  deleteLeaveRequest,
  fetchEmployeesLookup,
  fetchLeaveBalances,
  fetchLeaveRequests,
  fetchLeaveTypes,
  previewLeaveRequest,
  updateLeaveRequest,
} from "./leaveApi";
import "./LeaveRequest.css";

/* ---- Inline icons matching Figma Make (19x19, stroke 1.7) ---- */
const CalendarIcon = ({ size = 19 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M16 2v4M8 2v4M3 10h18" />
  </svg>
);

const ChartIcon = ({ size = 19 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 3v18h18" />
    <path d="M8 16v-5M13 16V7M18 16v-3" />
  </svg>
);

const ListIcon = ({ size = 19 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 6h11M9 12h11M9 18h11" />
    <circle cx="4.5" cy="6" r="1" fill="currentColor" stroke="none" />
    <circle cx="4.5" cy="12" r="1" fill="currentColor" stroke="none" />
    <circle cx="4.5" cy="18" r="1" fill="currentColor" stroke="none" />
  </svg>
);

const InfoIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 16v-4M12 8h.01" />
  </svg>
);

/* ---- Helpers ---- */
const STATUS_LABELS = {
  draft: "Draft",
  submitted: "Submitted",
  approved: "Approved",
  refused: "Refused",
  cancelled: "Cancelled",
};

const norm = (val) => String(val || "").toLowerCase();

const fmtNum = (val) => {
  if (val === null || val === undefined || val === "") return "—";
  const n = Number(val);
  if (Number.isNaN(n)) return String(val);
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
};

const unitLabel = (unit, amount) => {
  const n = Number(amount);
  if (norm(unit) === "hours") return n === 1 ? "hour" : "hours";
  return n === 1 ? "day" : "days";
};

function formatDateRange(from, to) {
  if (!from) return "—";
  const fmt = (iso, opts) => {
    const d = new Date(`${iso}T00:00:00`);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("en-GB", opts);
  };
  if (!to || from === to) return fmt(from, { day: "numeric", month: "short", year: "numeric" });
  const a = new Date(`${from}T00:00:00`);
  const b = new Date(`${to}T00:00:00`);
  if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) {
    return `${a.getDate()}–${b.getDate()} ${fmt(to, { month: "short" })}`;
  }
  return `${fmt(from, { day: "numeric", month: "short" })} – ${fmt(to, { day: "numeric", month: "short" })}`;
}

const PAGE_SIZE = 10;

const todayISO = () => new Date().toISOString().slice(0, 10);

export default function LeaveRequest() {
  const { user } = useOutletContext() || {};
  const myEmployeeId = employeeIdOf(user);
  const isSuperuser = Boolean(user?.is_superuser);

  // Reference data
  const [employees, setEmployees] = useState([]);
  const [leaveTypes, setLeaveTypes] = useState([]);
  const [balances, setBalances] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingBalances, setLoadingBalances] = useState(false);

  // Form state
  const [employeeId, setEmployeeId] = useState(myEmployeeId ? String(myEmployeeId) : "");
  const [leaveTypeId, setLeaveTypeId] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [hoursAmount, setHoursAmount] = useState("");
  const [formStatus, setFormStatus] = useState("draft");
  const [approverId, setApproverId] = useState("");
  const [comment, setComment] = useState("");

  // Live preview from backend
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // Errors & feedback
  const [fieldErrors, setFieldErrors] = useState({});
  const [statusMsg, setStatusMsg] = useState({ text: "Changes are saved directly to your HR records.", tone: "" });
  const [saving, setSaving] = useState(false);

  // Table popover, edit mode & details modal
  const [editingReq, setEditingReq] = useState(null);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [actionBusyId, setActionBusyId] = useState(null);
  const [selectedReq, setSelectedReq] = useState(null);
  const [reviewComment, setReviewComment] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const dialogRef = useRef(null);
  const formCardRef = useRef(null);

  // Sync employeeId once user arrives from outlet context
  useEffect(() => {
    if (myEmployeeId && !employeeId) {
      setEmployeeId(String(myEmployeeId));
    }
  }, [myEmployeeId, employeeId]);

  const employeeOptions = useMemo(() => {
    const map = new Map();
    if (user && myEmployeeId) {
      map.set(String(myEmployeeId), {
        value: String(myEmployeeId),
        label: fullName(user),
        hint: user.code || user.employee_code || "You",
      });
    }
    employees.forEach((emp) => {
      const id = String(emp.employee_id ?? emp.id ?? "");
      if (!id) return;
      const name = `${emp.first_name || ""} ${emp.last_name || ""}`.trim() || emp.employee_code || `Employee #${id}`;
      if (!map.has(id)) {
        map.set(id, { value: id, label: name, hint: emp.employee_code || emp.code || "" });
      }
    });
    return Array.from(map.values());
  }, [employees, user, myEmployeeId]);

  const approverOptions = useMemo(
    () => employeeOptions.filter((opt) => opt.value !== String(employeeId)),
    [employeeOptions, employeeId]
  );

  const selectedLeaveType = useMemo(
    () => leaveTypes.find((lt) => String(lt.leave_type_id) === String(leaveTypeId)) || null,
    [leaveTypes, leaveTypeId]
  );
  const isHourBased = norm(selectedLeaveType?.unit) === "hours";

  const clearErrorBanner = () => {
    setStatusMsg((cur) =>
      cur.tone === "is-error"
        ? { text: "Changes are saved directly to your HR records.", tone: "" }
        : cur
    );
  };

  /* ---- Loaders ---- */
  const loadBalances = useCallback(async (empId, onDate) => {
    if (!empId) return;
    setLoadingBalances(true);
    try {
      const data = await fetchLeaveBalances({ employeeId: empId, date: onDate || todayISO() });
      setBalances(data);
    } catch {
      setBalances([]);
    } finally {
      setLoadingBalances(false);
    }
  }, []);

  const loadRequests = useCallback(async (empId) => {
    try {
      const query = empId ? { employee_id: empId } : { mine: 1 };
      const rows = await fetchLeaveRequests(query);
      setRequests(rows);
    } catch (err) {
      setStatusMsg({ text: err.message || "Failed to load leave requests.", tone: "is-error" });
    }
  }, []);

  // Initial load: leave types + employees lookup
  useEffect(() => {
    let alive = true;
    (async () => {
      setLoadingInit(true);
      try {
        const [types, emps] = await Promise.all([fetchLeaveTypes(false), fetchEmployeesLookup()]);
        if (!alive) return;
        setLeaveTypes(types);
        if (types.length && !leaveTypeId) setLeaveTypeId(String(types[0].leave_type_id));
        setEmployees(emps);
      } catch (err) {
        if (alive) setStatusMsg({ text: err.message || "Failed to load leave types.", tone: "is-error" });
      } finally {
        if (alive) setLoadingInit(false);
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Refresh balances & requests when selected employee or start date changes
  useEffect(() => {
    if (!employeeId) return;
    loadBalances(employeeId, dateFrom || todayISO());
  }, [employeeId, dateFrom, loadBalances]);

  useEffect(() => {
    if (!employeeId && !myEmployeeId) return;
    loadRequests(employeeId || myEmployeeId);
  }, [employeeId, myEmployeeId, loadRequests]);

  // Live preview from backend (/api/hr/leave-requests/preview/)
  useEffect(() => {
    if (!employeeId || !leaveTypeId || !dateFrom || !dateTo || dateTo < dateFrom) {
      setPreview(null);
      return;
    }
    if (isHourBased && (!hoursAmount || Number(hoursAmount) <= 0)) {
      setPreview(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setPreviewLoading(true);
      try {
        const data = await previewLeaveRequest({
          employeeId,
          leaveTypeId,
          dateFrom,
          dateTo,
          requestedAmount: isHourBased ? hoursAmount : undefined,
          leaveId: editingReq?.leave_id,
        });
        if (!cancelled) setPreview(data);
      } catch {
        if (!cancelled) setPreview(null);
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [employeeId, leaveTypeId, dateFrom, dateTo, isHourBased, hoursAmount, editingReq?.leave_id]);

  // Close row popover on outside click
  useEffect(() => {
    if (openMenuId === null) return undefined;
    const onDocClick = () => setOpenMenuId(null);
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, [openMenuId]);

  // Open/close native <dialog>
  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (selectedReq && !dlg.open) {
      dlg.showModal();
    } else if (!selectedReq && dlg.open) {
      dlg.close();
    }
  }, [selectedReq]);

  /* ---- Computed preview warnings ---- */
  const requestedPreviewNum = preview?.requested_amount !== null && preview?.requested_amount !== undefined
    ? Number(preview.requested_amount)
    : 0;
  const remainingPreviewNum = preview?.balance_remaining !== null && preview?.balance_remaining !== undefined
    ? Number(preview.balance_remaining)
    : null;
  const overBalance = preview && preview.enough_balance === false;
  const shortfall = overBalance && remainingPreviewNum !== null ? Math.max(0, requestedPreviewNum - remainingPreviewNum) : 0;
  const hasOverlap = Boolean(preview?.overlaps);

  /* ---- Reset / Edit helpers ---- */
  const resetFormFields = () => {
    setDateFrom("");
    setDateTo("");
    setHoursAmount("");
    setApproverId("");
    setComment("");
    setFormStatus("draft");
    setPreview(null);
    setFieldErrors({});
  };

  const startEdit = (req) => {
    setEditingReq(req);
    setOpenMenuId(null);
    setSelectedReq(null);
    setEmployeeId(String(req.employee_id));
    setLeaveTypeId(String(req.leave_type_id));
    setDateFrom(req.date_from || "");
    setDateTo(req.date_to || "");
    setHoursAmount(
      norm(req.leave_type__unit) === "hours" && req.requested_amount !== null && req.requested_amount !== undefined
        ? String(req.requested_amount)
        : ""
    );
    setFormStatus(norm(req.status) || "draft");
    setApproverId(req.approver_id ? String(req.approver_id) : "");
    setComment(req.employee_comment || "");
    setFieldErrors({});
    setStatusMsg({
      text: `Editing leave request #${req.leave_id}. Update fields and save your changes.`,
      tone: "",
    });
    formCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const cancelEdit = () => {
    setEditingReq(null);
    resetFormFields();
    setStatusMsg({ text: "Edit cancelled.", tone: "" });
  };

  /* ---- Submit / Save draft / Save edits ---- */
  const submitForm = async (targetStatus) => {
    const errors = {};
    if (!employeeId) errors.employee_id = "Select an employee.";
    if (!leaveTypeId) errors.leave_type_id = "Select a leave type.";
    if (!dateFrom) errors.date_from = "Enter a start date.";
    if (!dateTo) errors.date_to = "Enter an end date.";
    if (dateFrom && dateTo && dateTo < dateFrom) errors.date_to = "End date must be on or after the start date.";
    if (isHourBased) {
      const h = Number(hoursAmount);
      if (!hoursAmount || Number.isNaN(h) || h <= 0 || h > 24) {
        errors.requested_amount = "Enter hours between 0 and 24.";
      }
      if (dateFrom && dateTo && dateFrom !== dateTo) {
        errors.date_to = "Hour-based leave must start and end on the same day.";
      }
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      const firstError = Object.values(errors)[0];
      setStatusMsg({ text: firstError || "Please check the highlighted fields.", tone: "is-error" });
      return;
    }

    if (editingReq) {
      if (norm(editingReq.status) === "submitted" && overBalance) {
        setStatusMsg({ text: "Cannot save: this request exceeds your remaining balance.", tone: "is-error" });
        return;
      }

      const patchPayload = {
        leave_id: editingReq.leave_id,
        leave_type_id: Number(leaveTypeId),
        date_from: dateFrom,
        date_to: dateTo,
        approver_id: approverId ? Number(approverId) : null,
        employee_comment: comment.trim(),
      };
      if (isHourBased) patchPayload.requested_amount = Number(hoursAmount);

      setSaving(true);
      try {
        await updateLeaveRequest(patchPayload);
        setEditingReq(null);
        resetFormFields();
        setStatusMsg({ text: "Leave request updated successfully.", tone: "is-success" });

        await Promise.all([
          loadBalances(employeeId, todayISO()),
          loadRequests(employeeId),
        ]);
      } catch (err) {
        if (err.fields && Object.keys(err.fields).length) {
          setFieldErrors(err.fields);
          const firstFieldMsg = Object.values(err.fields)[0];
          setStatusMsg({ text: firstFieldMsg || err.message || "Failed to update leave request.", tone: "is-error" });
        } else {
          setStatusMsg({ text: err.message || "Failed to update leave request.", tone: "is-error" });
        }
      } finally {
        setSaving(false);
      }
      return;
    }

    if (targetStatus === "submitted" && overBalance) {
      setStatusMsg({ text: "Cannot submit: this request exceeds your remaining balance.", tone: "is-error" });
      return;
    }

    const payload = {
      employee_id: Number(employeeId),
      leave_type_id: Number(leaveTypeId),
      date_from: dateFrom,
      date_to: dateTo,
      status: targetStatus,
    };
    if (isHourBased) payload.requested_amount = Number(hoursAmount);
    if (approverId) payload.approver_id = Number(approverId);
    if (comment.trim()) payload.employee_comment = comment.trim();

    setSaving(true);
    try {
      const res = await createLeaveRequest(payload);
      const finalStatus = norm(res.status || targetStatus);
      resetFormFields();

      const msg =
        finalStatus === "draft"
          ? "Draft saved successfully."
          : finalStatus === "approved"
          ? "Leave request submitted and auto-approved."
          : "Request submitted successfully.";
      setStatusMsg({ text: msg, tone: "is-success" });

      await Promise.all([
        loadBalances(employeeId, todayISO()),
        loadRequests(employeeId),
      ]);
    } catch (err) {
      if (err.fields && Object.keys(err.fields).length) {
        setFieldErrors(err.fields);
        const firstFieldMsg = Object.values(err.fields)[0];
        setStatusMsg({ text: firstFieldMsg || err.message || "Failed to save leave request.", tone: "is-error" });
      } else {
        setStatusMsg({ text: err.message || "Failed to save leave request.", tone: "is-error" });
      }
    } finally {
      setSaving(false);
    }
  };

  /* ---- Row & Modal actions ---- */
  const handleStatusChange = async (req, newStatus, extra = {}) => {
    setActionBusyId(req.leave_id);
    setOpenMenuId(null);
    try {
      await updateLeaveRequest({
        leave_id: req.leave_id,
        status: newStatus,
        ...extra,
      });
      setStatusMsg({
        text: `Request ${STATUS_LABELS[newStatus]?.toLowerCase() || "updated"}.`,
        tone: "is-success",
      });
      if (selectedReq?.leave_id === req.leave_id) {
        setSelectedReq(null);
        setReviewComment("");
      }
      await Promise.all([
        loadBalances(employeeId || myEmployeeId, todayISO()),
        loadRequests(employeeId || myEmployeeId),
      ]);
    } catch (err) {
      setStatusMsg({ text: err.message || "Action failed.", tone: "is-error" });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDeleteDraft = async (req) => {
    setActionBusyId(req.leave_id);
    setOpenMenuId(null);
    try {
      await deleteLeaveRequest(req.leave_id);
      setStatusMsg({ text: "Draft deleted.", tone: "is-success" });
      if (selectedReq?.leave_id === req.leave_id) setSelectedReq(null);
      await loadRequests(employeeId || myEmployeeId);
    } catch (err) {
      setStatusMsg({ text: err.message || "Failed to delete draft.", tone: "is-error" });
    } finally {
      setActionBusyId(null);
    }
  };

  const canReview = (req) => {
    if (!req || norm(req.status) !== "submitted") return false;
    if (myEmployeeId && Number(myEmployeeId) === Number(req.employee_id)) return false;
    return isSuperuser || (myEmployeeId && Number(myEmployeeId) === Number(req.approver_id));
  };

  const canEdit = (req) => {
    if (!req) return false;
    const st = norm(req.status);
    if (!["draft", "submitted"].includes(st)) return false;
    const isReqOwner = myEmployeeId && Number(myEmployeeId) === Number(req.employee_id);
    return isSuperuser || isReqOwner;
  };

  const canCancel = (req) => {
    if (!req) return false;
    const st = norm(req.status);
    if (!["draft", "submitted", "approved"].includes(st)) return false;
    const isReqOwner = myEmployeeId && Number(myEmployeeId) === Number(req.employee_id);
    const isApprover = myEmployeeId && Number(myEmployeeId) === Number(req.approver_id);
    return isSuperuser || isReqOwner || (st === "approved" && isApprover);
  };

  const openDetails = (req) => {
    setReviewComment(req.reviewer_comment || "");
    setSelectedReq(req);
  };

  /* ---- Filtering & Pagination (10 records per page) ---- */
  const hasActiveFilters =
    Boolean(searchQuery.trim()) || statusFilter !== "all" || typeFilter !== "all";

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((req) => {
      const st = norm(req.status || "draft");
      if (statusFilter !== "all" && st !== statusFilter) return false;
      if (typeFilter !== "all" && String(req.leave_type_id) !== typeFilter) return false;
      if (!q) return true;
      const haystack = [
        req.leave_type__name,
        req.leave_type__code,
        req.employee__first_name,
        req.employee__last_name,
        req.employee__employee_code,
        req.employee_comment,
        req.reviewer_comment,
        STATUS_LABELS[st] || st,
        req.date_from,
        req.date_to,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [requests, searchQuery, statusFilter, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRequests.length / PAGE_SIZE));

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, typeFilter, employeeId]);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const paginatedRequests = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredRequests.slice(start, start + PAGE_SIZE);
  }, [filteredRequests, currentPage]);

  const rangeStart = filteredRequests.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(currentPage * PAGE_SIZE, filteredRequests.length);

  const clearFilters = () => {
    setSearchQuery("");
    setStatusFilter("all");
    setTypeFilter("all");
    setCurrentPage(1);
  };

  return (
    <div className="lv-page">
      {/* Page Header */}
      <header className="lv-header">
        <div className="lv-eyebrow">
          <CalendarIcon size={19} />
          <span>Time off</span>
        </div>
        <h1>New leave request</h1>
        <p className="lv-subtitle">Days are counted without weekends and public holidays.</p>
      </header>

      {/* Top 2-Column Grid */}
      <div className="lv-top-grid">
        {/* Left Card: Request details */}
        <section ref={formCardRef} className="lv-card" aria-labelledby="lv-form-title">
          <div className="lv-card-head">
            <div className="lv-card-title-row">
              <div className="lv-icon-badge">
                <CalendarIcon />
              </div>
              <div>
                <h2 id="lv-form-title">
                  {editingReq ? `Edit request #${editingReq.leave_id}` : "Request details"}
                </h2>
                <p>
                  {editingReq
                    ? "Update the details of this leave request and save your changes."
                    : "Enter the details of your time off."}
                </p>
              </div>
            </div>
            {editingReq && (
              <span className={`lv-pill lv-pill-${norm(editingReq.status || "draft")}`}>
                {STATUS_LABELS[norm(editingReq.status)] || editingReq.status}
              </span>
            )}
          </div>

          <form
            className="lv-form"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              submitForm(formStatus === "draft" ? "submitted" : formStatus);
            }}
          >
            <div className="lv-form-grid">
              {/* Employee */}
              <div className="lv-field">
                <label className="lv-label" htmlFor="lv-employee">
                  Employee <span className="lv-required">*</span>
                </label>
                <SearchSelect
                  id="lv-employee"
                  value={employeeId}
                  onChange={(val) => {
                    if (editingReq) return;
                    setEmployeeId(val);
                    setFieldErrors((f) => ({ ...f, employee_id: undefined }));
                    clearErrorBanner();
                  }}
                  options={employeeOptions}
                  placeholder="Search for an employee"
                  disabled={Boolean(editingReq)}
                />
                {fieldErrors.employee_id && <p className="lv-field-error">{fieldErrors.employee_id}</p>}
              </div>

              {/* Leave type */}
              <div className="lv-field">
                <label className="lv-label" htmlFor="lv-type">
                  Leave type <span className="lv-required">*</span>
                </label>
                <select
                  id="lv-type"
                  className="lv-select"
                  value={leaveTypeId}
                  aria-invalid={Boolean(fieldErrors.leave_type_id)}
                  onChange={(e) => {
                    setLeaveTypeId(e.target.value);
                    setHoursAmount("");
                    setFieldErrors((f) => ({ ...f, leave_type_id: undefined, requested_amount: undefined }));
                    clearErrorBanner();
                  }}
                  disabled={loadingInit}
                >
                  {loadingInit && <option value="">Loading leave types…</option>}
                  {!loadingInit && !leaveTypes.length && <option value="">No active leave types</option>}
                  {leaveTypes.map((lt) => (
                    <option key={lt.leave_type_id} value={lt.leave_type_id}>
                      {lt.name}
                      {lt.code ? ` (${lt.code})` : ""}
                    </option>
                  ))}
                </select>
                {fieldErrors.leave_type_id && <p className="lv-field-error">{fieldErrors.leave_type_id}</p>}
              </div>

              {/* Date from */}
              <div className="lv-field">
                <label className="lv-label" htmlFor="lv-from">
                  Date from <span className="lv-required">*</span>
                </label>
                <input
                  id="lv-from"
                  type="date"
                  className="lv-input"
                  value={dateFrom}
                  aria-invalid={Boolean(fieldErrors.date_from)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDateFrom(val);
                    if (isHourBased) setDateTo(val);
                    setFieldErrors((f) => ({ ...f, date_from: undefined }));
                    clearErrorBanner();
                  }}
                />
                {fieldErrors.date_from && <p className="lv-field-error">{fieldErrors.date_from}</p>}
              </div>

              {/* Date to */}
              <div className="lv-field">
                <label className="lv-label" htmlFor="lv-to">
                  Date to <span className="lv-required">*</span>
                </label>
                <input
                  id="lv-to"
                  type="date"
                  className="lv-input"
                  value={dateTo}
                  min={dateFrom || undefined}
                  aria-invalid={Boolean(fieldErrors.date_to)}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setFieldErrors((f) => ({ ...f, date_to: undefined }));
                    clearErrorBanner();
                  }}
                />
                {fieldErrors.date_to && <p className="lv-field-error">{fieldErrors.date_to}</p>}
              </div>

              {/* Extra hours input only for hour-based leave types */}
              {isHourBased && (
                <div className="lv-field lv-col-span-2">
                  <label className="lv-label" htmlFor="lv-hours">
                    Hours requested <span className="lv-required">*</span>
                  </label>
                  <input
                    id="lv-hours"
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="24"
                    className="lv-input"
                    placeholder="e.g. 4"
                    value={hoursAmount}
                    aria-invalid={Boolean(fieldErrors.requested_amount)}
                    onChange={(e) => {
                      setHoursAmount(e.target.value);
                      setFieldErrors((f) => ({ ...f, requested_amount: undefined }));
                      clearErrorBanner();
                    }}
                  />
                  {fieldErrors.requested_amount && <p className="lv-field-error">{fieldErrors.requested_amount}</p>}
                </div>
              )}

              {/* Counted days info strip */}
              <div
                className={`lv-info-strip lv-col-span-2${overBalance || hasOverlap ? " is-danger" : ""}`}
                aria-live="polite"
              >
                <InfoIcon />
                <div>
                  <div>
                    {previewLoading
                      ? "Calculating working days…"
                      : preview
                      ? isHourBased
                        ? `Requested: ${fmtNum(preview.requested_amount)} ${unitLabel("hours", preview.requested_amount)} (checked against your balance)`
                        : `Counted days: ${fmtNum(preview.counted_days)} (checked against your balance)`
                      : isHourBased
                      ? "Enter date and hours to preview against your balance."
                      : "Counted days: — (checked against your balance)"}
                  </div>
                  {preview && !previewLoading && preview.holiday_days > 0 && (
                    <p className="lv-info-sub">
                      Excluded {preview.holiday_days} public {preview.holiday_days === 1 ? "holiday" : "holidays"}
                      {Array.isArray(preview.holidays) && preview.holidays.length
                        ? ` (${preview.holidays.map((h) => h.name).join(", ")})`
                        : ""}
                      .
                    </p>
                  )}
                  {overBalance && (
                    <p className="lv-info-sub">
                      This request exceeds your remaining balance by {fmtNum(shortfall)}{" "}
                      {unitLabel(preview.unit, shortfall)}.
                    </p>
                  )}
                  {hasOverlap && (
                    <p className="lv-info-sub">
                      This period overlaps another draft, submitted, or approved leave request.
                    </p>
                  )}
                </div>
              </div>

              {/* Status */}
              <div className="lv-field">
                <label className="lv-label" htmlFor="lv-status">
                  Status
                </label>
                <select
                  id="lv-status"
                  className="lv-select"
                  value={formStatus}
                  disabled={Boolean(editingReq)}
                  aria-invalid={Boolean(fieldErrors.status)}
                  onChange={(e) => {
                    setFormStatus(e.target.value);
                    setFieldErrors((f) => ({ ...f, status: undefined }));
                    clearErrorBanner();
                  }}
                >
                  <option value="draft">Draft</option>
                  <option value="submitted">Submitted</option>
                </select>
                {fieldErrors.status && <p className="lv-field-error">{fieldErrors.status}</p>}
              </div>

              {/* Approval */}
              <div className="lv-field">
                <label className="lv-label" htmlFor="lv-approver">
                  Approval
                </label>
                <SearchSelect
                  id="lv-approver"
                  value={approverId}
                  onChange={(val) => {
                    setApproverId(val);
                    setFieldErrors((f) => ({ ...f, approver_id: undefined }));
                  }}
                  options={approverOptions}
                  placeholder="Search for an approver"
                />
                {fieldErrors.approver_id && <p className="lv-field-error">{fieldErrors.approver_id}</p>}
              </div>

              {/* Comment */}
              <div className="lv-field lv-col-span-2">
                <label className="lv-label" htmlFor="lv-comment">
                  Employee comment
                </label>
                <textarea
                  id="lv-comment"
                  rows={2}
                  className="lv-textarea"
                  placeholder="Add a note for the reviewer…"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
              </div>
            </div>

            {/* Footer */}
            <div className="lv-form-footer">
              <p role="status" className={`lv-status-msg${statusMsg.tone ? ` ${statusMsg.tone}` : ""}`}>
                {statusMsg.text}
              </p>

              {editingReq ? (
                <>
                  <button
                    type="button"
                    className="lv-btn lv-btn-secondary"
                    disabled={saving}
                    onClick={cancelEdit}
                  >
                    Cancel edit
                  </button>
                  <button
                    type="submit"
                    className="lv-btn lv-btn-primary"
                    disabled={saving}
                  >
                    {saving ? "Saving…" : "Save changes"}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="lv-btn lv-btn-secondary"
                    disabled={saving}
                    onClick={() => submitForm("draft")}
                  >
                    {saving ? "Saving…" : "Save draft"}
                  </button>

                  <button
                    type="submit"
                    className="lv-btn lv-btn-primary"
                    disabled={saving}
                  >
                    {saving ? "Submitting…" : "Submit"}
                  </button>
                </>
              )}
            </div>
          </form>
        </section>

        {/* Right Card: Balance */}
        <aside className="lv-card" aria-labelledby="lv-balance-title">
          <div className="lv-card-head">
            <div className="lv-card-title-row">
              <div className="lv-icon-badge">
                <ChartIcon />
              </div>
              <div>
                <h2 id="lv-balance-title">Balance</h2>
                <p>Available days by leave type.</p>
              </div>
            </div>
          </div>

          <div className="lv-balances-list">
            {loadingBalances && <div className="lv-balance-empty">Loading balances…</div>}

            {!loadingBalances && balances.length === 0 && (
              <div className="lv-balance-empty">
                No leave allocations found for this employee on {dateFrom || todayISO()}.
              </div>
            )}

            {!loadingBalances &&
              balances.map((b) => {
                const isSelected = String(b.leave_type_id) === String(leaveTypeId);
                const allocated = Number(b.allocated || 0);
                const used = Number(b.used || 0);
                const pending = Number(b.pending || 0);
                const reserved = used + pending;
                const remaining = b.remaining === null ? null : Number(b.remaining);
                const previewAmt = isSelected && preview ? Number(preview.requested_amount || 0) : 0;

                const usedPct = allocated > 0 ? Math.min(100, (reserved / allocated) * 100) : 0;
                const previewPct =
                  allocated > 0 ? Math.min(100 - usedPct, (previewAmt / allocated) * 100) : 0;
                const displayLeft =
                  remaining === null ? null : Math.max(0, remaining - previewAmt);
                const unit = b.unit || "DAYS";

                return (
                  <div
                    key={b.leave_type_id}
                    className={`lv-balance-item${isSelected ? " is-selected" : ""}`}
                  >
                    <div className="lv-balance-top">
                      <span className="lv-balance-name">{b.name}</span>
                      <span className="lv-balance-left">
                        {displayLeft === null
                          ? "Unlimited"
                          : `${fmtNum(displayLeft)} ${unitLabel(unit, displayLeft)} left`}
                      </span>
                    </div>

                    {allocated > 0 && (
                      <div className="lv-progress-track" aria-hidden="true">
                        <div className="lv-progress-used" style={{ width: `${usedPct}%` }} />
                        {previewPct > 0 && (
                          <div className="lv-progress-preview" style={{ width: `${previewPct}%` }} />
                        )}
                      </div>
                    )}

                    <p className="lv-balance-caption">
                      {allocated > 0
                        ? `${fmtNum(reserved)} of ${fmtNum(allocated)} ${unitLabel(unit, allocated)} used or reserved`
                        : `${fmtNum(reserved)} ${unitLabel(unit, reserved)} used or reserved`}
                      {previewAmt > 0 ? ` · ${fmtNum(previewAmt)} requested` : ""}
                    </p>
                  </div>
                );
              })}
          </div>

          <div className="lv-balance-footer">
            <InfoIcon size={17} />
            <span>
              Balances exclude weekends and public holidays. The selected balance previews your request before you submit.
            </span>
          </div>
        </aside>
      </div>

      {/* Bottom Full-Width Card: My requests */}
      <section className="lv-card lv-requests-card" aria-labelledby="lv-requests-title">
        <div className="lv-card-head">
          <div className="lv-card-title-row">
            <div className="lv-icon-badge">
              <ListIcon />
            </div>
            <div>
              <h2 id="lv-requests-title">My requests</h2>
            </div>
          </div>
          <span className="lv-count-pill">
            {hasActiveFilters
              ? `${filteredRequests.length} of ${requests.length} requests`
              : `${requests.length} ${requests.length === 1 ? "request" : "requests"}`}
          </span>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="lv-toolbar">
          <input
            type="search"
            className="lv-input lv-search-input"
            placeholder="Search by leave type, employee, or comment…"
            aria-label="Search leave requests"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />

          <select
            className="lv-select lv-filter-select"
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="submitted">Submitted</option>
            <option value="approved">Approved</option>
            <option value="refused">Refused</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <select
            className="lv-select lv-filter-select"
            aria-label="Filter by leave type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="all">All leave types</option>
            {leaveTypes.map((lt) => (
              <option key={lt.leave_type_id} value={String(lt.leave_type_id)}>
                {lt.name}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              className="lv-btn lv-btn-secondary lv-clear-btn"
              onClick={clearFilters}
            >
              Clear
            </button>
          )}
        </div>

        <div className="lv-table-wrap">
          {requests.length === 0 ? (
            <div className="lv-table-state">No leave requests yet.</div>
          ) : filteredRequests.length === 0 ? (
            <div className="lv-table-state">No leave requests match your search or filters.</div>
          ) : (
            <table className="lv-table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Dates</th>
                  <th>Days</th>
                  <th>Status</th>
                  <th className="is-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedRequests.map((req) => {
                  const st = norm(req.status || "draft");
                  const stClass = `lv-pill lv-pill-${st}`;
                  const showMenu = canEdit(req) || canCancel(req) || canReview(req) || st === "draft";
                  const amountText =
                    norm(req.leave_type__unit) === "hours"
                      ? `${fmtNum(req.requested_amount)}h`
                      : fmtNum(req.requested_amount);

                  return (
                    <tr key={req.leave_id} onClick={() => openDetails(req)}>
                      <td className="lv-cell-type">{req.leave_type__name || "Leave"}</td>
                      <td>{formatDateRange(req.date_from, req.date_to)}</td>
                      <td>{amountText}</td>
                      <td>
                        <span className={stClass}>{STATUS_LABELS[st] || st}</span>
                      </td>
                      <td
                        className="is-right lv-cell-actions"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {showMenu && (
                          <>
                            <button
                              type="button"
                              className="lv-more-btn"
                              aria-label="Request actions"
                              aria-expanded={openMenuId === req.leave_id}
                              disabled={actionBusyId === req.leave_id}
                              onClick={() =>
                                setOpenMenuId((cur) => (cur === req.leave_id ? null : req.leave_id))
                              }
                            >
                              ⋯
                            </button>

                            {openMenuId === req.leave_id && (
                              <div className="lv-popover" role="menu">
                                {canEdit(req) && (
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => startEdit(req)}
                                  >
                                    Edit request
                                  </button>
                                )}
                                {st === "draft" && (
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => handleStatusChange(req, "submitted")}
                                  >
                                    Submit request
                                  </button>
                                )}
                                {canReview(req) && (
                                  <>
                                    <button
                                      type="button"
                                      role="menuitem"
                                      onClick={() => handleStatusChange(req, "approved")}
                                    >
                                      Approve
                                    </button>
                                    <button
                                      type="button"
                                      role="menuitem"
                                      className="is-danger"
                                      onClick={() => handleStatusChange(req, "refused")}
                                    >
                                      Refuse
                                    </button>
                                  </>
                                )}
                                {canCancel(req) && (
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className="is-danger"
                                    onClick={() => handleStatusChange(req, "cancelled")}
                                  >
                                    Cancel request
                                  </button>
                                )}
                                {st === "draft" && (
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className="is-danger"
                                    onClick={() => handleDeleteDraft(req)}
                                  >
                                    Delete draft
                                  </button>
                                )}
                              </div>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination (10 records per page) */}
        {filteredRequests.length > 0 && (
          <div className="lv-pagination" aria-label="Pagination">
            <span className="lv-page-info">
              Showing {rangeStart}–{rangeEnd} of {filteredRequests.length}
            </span>
            <div className="lv-page-controls">
              <button
                type="button"
                className="lv-btn lv-btn-secondary lv-page-btn"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <span className="lv-page-num">
                Page {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                className="lv-btn lv-btn-secondary lv-page-btn"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Request Details Modal (<dialog>) */}
      <dialog
        ref={dialogRef}
        className="lv-dialog"
        aria-labelledby="lv-detail-title"
        onClose={() => setSelectedReq(null)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setSelectedReq(null);
        }}
      >
        {selectedReq && (
          <>
            <h2 id="lv-detail-title">{selectedReq.leave_type__name || "Leave request"}</h2>
            <dl className="lv-dialog-dl">
              <dt>Employee</dt>
              <dd>
                {[selectedReq.employee__first_name, selectedReq.employee__last_name]
                  .filter(Boolean)
                  .join(" ") || selectedReq.employee__employee_code || "—"}
              </dd>

              <dt>Dates</dt>
              <dd>{formatDateRange(selectedReq.date_from, selectedReq.date_to)}</dd>

              <dt>{norm(selectedReq.leave_type__unit) === "hours" ? "Hours" : "Days"}</dt>
              <dd>{fmtNum(selectedReq.requested_amount)}</dd>

              <dt>Status</dt>
              <dd>
                <span className={`lv-pill lv-pill-${norm(selectedReq.status || "draft")}`}>
                  {STATUS_LABELS[norm(selectedReq.status)] || selectedReq.status}
                </span>
              </dd>

              <dt>Approver</dt>
              <dd>
                {[selectedReq.approver__first_name, selectedReq.approver__last_name]
                  .filter(Boolean)
                  .join(" ") || "Not assigned"}
              </dd>

              <dt>Employee comment</dt>
              <dd>{selectedReq.employee_comment || "None"}</dd>

              <dt>Reviewer comment</dt>
              <dd>{selectedReq.reviewer_comment || "None"}</dd>
            </dl>

            {canReview(selectedReq) && (
              <div className="lv-dialog-review">
                <label className="lv-label" htmlFor="lv-reviewer-comment">
                  Reviewer comment
                </label>
                <textarea
                  id="lv-reviewer-comment"
                  rows={2}
                  className="lv-textarea"
                  placeholder="Optional note about your decision…"
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                />
              </div>
            )}

            <div className="lv-dialog-actions">
              {canEdit(selectedReq) && (
                <button
                  type="button"
                  className="lv-btn lv-btn-secondary"
                  disabled={actionBusyId === selectedReq.leave_id}
                  onClick={() => startEdit(selectedReq)}
                >
                  Edit request
                </button>
              )}
              {canReview(selectedReq) && (
                <>
                  <button
                    type="button"
                    className="lv-btn lv-btn-danger-outline"
                    disabled={actionBusyId === selectedReq.leave_id}
                    onClick={() =>
                      handleStatusChange(selectedReq, "refused", {
                        reviewer_comment: reviewComment.trim(),
                      })
                    }
                  >
                    Refuse
                  </button>
                  <button
                    type="button"
                    className="lv-btn lv-btn-primary"
                    disabled={actionBusyId === selectedReq.leave_id}
                    onClick={() =>
                      handleStatusChange(selectedReq, "approved", {
                        reviewer_comment: reviewComment.trim(),
                      })
                    }
                  >
                    Approve
                  </button>
                </>
              )}

              <button
                type="button"
                className="lv-btn lv-btn-secondary"
                onClick={() => setSelectedReq(null)}
              >
                Close
              </button>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
