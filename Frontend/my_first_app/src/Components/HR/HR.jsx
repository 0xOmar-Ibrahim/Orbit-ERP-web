import React, { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useParams } from "react-router-dom";
import "./HR.css";
import { apiRequest } from "../../Services/api";
import { isRunningContract } from "./Contracts/contractUtils";
import { hrFetchAll, recordsForEmployee } from "./shared/hrRequest";

const getTabs = (employeeId) => {
  const base = `/hr/${encodeURIComponent(employeeId)}`;
  return [
    { label: "Overview", to: base, end: true },
    { label: "Contracts", to: `${base}/contracts` },
    { label: "Documents", to: `${base}/documents` },
    { label: "History", to: `${base}/history` },
    { label: "Skills", to: `${base}/skills` },
    { label: "Attendance", to: `${base}/attendance` },
  ];
};

const EMPLOYMENT_STATUSES = [
  { value: "active", label: "Active" },
  { value: "on_leave", label: "On Leave" },
  { value: "suspended", label: "Suspended" },
  { value: "terminated", label: "Terminated" },
];
const TABS = [
  { label: "Overview", to: "/hr", end: true },
  { label: "Contracts", to: "/hr/contracts" },
  { label: "Documents", to: "/hr/documents" },
  { label: "History", to: "/hr/history" },
  { label: "Skills", to: "/hr/skills" },
  { label: "Attendance", to: "/hr/attendance" },
  { label: "Leave", to: "/hr/leave" },
];

const EMPLOYMENT_TYPES = [
  { value: "full_time", label: "Full Time" },
  { value: "part_time", label: "Part Time" },
  { value: "contract", label: "Contract" },
  { value: "intern", label: "Intern" },
];

const ROLE_OPTIONS = [
  { value: "1", label: "Admin" },
  { value: "2", label: "HR Manager" },
  { value: "3", label: "Accountant" },
  { value: "4", label: "Sales Representative" },
  { value: "5", label: "Regular Staff" },
  { value: "6", label: "Project Manager" },
  { value: "7", label: "Inventory Specialist" },
];

const FALLBACK_BRANCH_OPTIONS = [
  { value: "1", label: "Cairo Headquarters" },
  { value: "2", label: "Alexandria Branch" },
];

const EMPTY_DETAILS = {
  first_name: "", 
  last_name: "",
  role: "",
  role_id: "",
  phone: "",
  work_email: "",
  address: "",
  employment_status: "",
  employment_type: "",
  department_id: "",
  manager_id: "",
  position_id: "",
  schedule_id: "",
  branch_id: "",
  department: "",
  manager: "",
  position: "",
  schedule: "",
  branch: "",
  employee_code: "",
};

function displayName(first, last, fallback = "") {
  return `${first || ""} ${last || ""}`.trim() || fallback;
}

function listFrom(payload) {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  return (
    payload.results ||
    payload.employees ||
    payload.contracts ||
    payload.departments ||
    payload.positions ||
    []
  );
}

function idValue(value) {
  return value == null ? "" : String(value);
}

function mapEmployee(emp, fallbackUser = {}) {
  const roleName =
    emp.role__role_name ||
    emp.role_name ||
    fallbackUser.role_name ||
    "";
  const roleId =
    emp.role_id ??
    ROLE_OPTIONS.find(
      (option) => option.label.toLowerCase() === roleName.toLowerCase()
    )?.value ??
    fallbackUser.role ??
    "";

  return {
    first_name: emp.first_name || "",
    last_name: emp.last_name || "",
    role: roleName,
    role_id: idValue(roleId),
    phone: emp.phone || "",
    work_email: emp.work_email || emp.email || "",
    address: emp.address || "",
    employment_status: emp.employment_status || "",
    employment_type: emp.employment_type || "",
    department_id: idValue(emp.department_id),
    manager_id: idValue(emp.manager_id),
    position_id: idValue(emp.position_id),
    schedule_id: idValue(emp.schedule_id),
    branch_id: idValue(emp.branch_id),
    department: emp.department_name || emp.department__department_name || "",
    manager:
      emp.manager_name ||
      displayName(emp.manager__first_name, emp.manager__last_name),
    position: emp.position_title || emp.position__title || "",
    schedule: emp.schedule_name || emp.schedule__name || "",
    branch: emp.branch_name || emp.branch__branch_name || "",
    employee_code: emp.employee_code || emp.code || "",
  };
}

async function loadAllPages(endpoint) {
  const rows = [];
  let page = 1;
  let hasNextPage = true;

  while (hasNextPage) {
    const separator = endpoint.includes("?") ? "&" : "?";
    const response = await apiRequest(
      `${endpoint}${separator}page_size=100&page=${page}`
    );
    const pageRows = listFrom(response);
    rows.push(...pageRows);
    hasNextPage = !Array.isArray(response) && Boolean(response.next);
    page += 1;
    if (!pageRows.length) hasNextPage = false;
  }

  return rows;
}

async function loadEmployeeDirectory() {
  return loadAllPages("/auth/employee/");
}

function optionsFromRows(rows, idKey, labelForRow) {
  const options = new Map();

  rows.forEach((row) => {
    const value = idValue(row[idKey]);
    const label = labelForRow(row);
    if (value && label) options.set(value, { value, label });
  });

  return Array.from(options.values()).sort((a, b) =>
    a.label.localeCompare(b.label)
  );
}

function includeCurrentOption(options, value, label) {
  if (!value || options.some((option) => option.value === value)) {
    return options;
  }

  return [...options, { value, label: label || `ID ${value}` }];
}

function SelectField({ label, value, options, onChange }) {
  return (
    <label className="hr-modal-field">
      <span>{label}</span>
      <select value={value} onChange={onChange}>
        <option value="">Choose {label}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function HR() {
  const location = useLocation();
  const { employeeId } = useParams();

  const pageRef = useRef(null);
  const searchRef = useRef(null);

  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);

  const [details, setDetails] = useState(null);

  const [draft, setDraft] = useState(EMPTY_DETAILS);
  const [roleOptions, setRoleOptions] = useState(ROLE_OPTIONS);
  const [relatedOptions, setRelatedOptions] = useState({
    departments: [],
    managers: [],
    positions: [],
    schedules: [],
    branches: [],
  });
  const [referenceDataError, setReferenceDataError] = useState("");

  const [user, setUser] = useState(null);
  const [hasRunningContract, setHasRunningContract] = useState(null);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    async function loadEmployeeData() {
      try {
        setLoading(true);
        setHasRunningContract(null);
        if (employeeId && !/^\d+$/.test(employeeId)) {
          setDetails(null);
          return;
        }
        const profileRes = await apiRequest("/auth/me/");
        const u = profileRes.user || profileRes.employee || profileRes;
        setUser(u);

        const empId = employeeId || (u.employee_id ?? u.id);
        const [
          employeeRes,
          contractsRes,
          directoryRes,
          schedulesRes,
          departmentsRes,
          positionsRes,
        ] = await Promise.allSettled([
          empId
            ? apiRequest(`/auth/employee/?employee_id=${encodeURIComponent(empId)}&page_size=1`)
            : Promise.resolve(null),
          empId
            ? hrFetchAll("contracts/", { employee_id: empId })
            : Promise.resolve([]),
          loadEmployeeDirectory(),
          apiRequest("/hr/work-schedules/?page_size=100"),
          loadAllPages("/hr/departments/"),
          loadAllPages("/hr/job-positions/"),
        ]);

        const employeeList =
          employeeRes.status === "fulfilled" ? listFrom(employeeRes.value) : [];
        const employee = employeeList[0];
        const isCurrentUser = String(empId) === String(u.employee_id ?? u.id);
        if (!employee && !isCurrentUser) {
          throw new Error(`Employee ${empId} was not found.`);
        }
        const mappedEmployee = employee
          ? mapEmployee(employee, u)
          : mapEmployee(u, u);

        setDetails({ ...EMPTY_DETAILS, ...mappedEmployee });
        setRoleOptions(
          includeCurrentOption(
            ROLE_OPTIONS,
            mappedEmployee.role_id,
            mappedEmployee.role
          )
        );

        const directory =
          directoryRes.status === "fulfilled"
            ? directoryRes.value
            : employeeList;
        const schedules =
          schedulesRes.status === "fulfilled"
            ? listFrom(schedulesRes.value)
            : [];
        const departments =
          departmentsRes.status === "fulfilled" ? departmentsRes.value : [];
        const positions =
          positionsRes.status === "fulfilled" ? positionsRes.value : [];
        const managerName = (item) =>
          displayName(item.first_name, item.last_name, item.employee_code || "");
        const branchOptionsFromEmployees = optionsFromRows(
          directory,
          "branch_id",
          (item) =>
            item.branch_name ||
            item.branch__branch_name ||
            (item.branch_id ? `Branch ${item.branch_id}` : "")
        );
        const branchOptions = Array.from(
          new Map(
            [...branchOptionsFromEmployees, ...FALLBACK_BRANCH_OPTIONS].map(
              (option) => [option.value, option]
            )
          ).values()
        );
        setRelatedOptions({
          departments: includeCurrentOption(
            optionsFromRows(departments, "department_id", (item) => item.department_name),
            mappedEmployee.department_id,
            mappedEmployee.department
          ),
          managers: includeCurrentOption(
            optionsFromRows(directory, "employee_id", managerName),
            mappedEmployee.manager_id,
            mappedEmployee.manager
          ),
          positions: includeCurrentOption(
            optionsFromRows(positions, "position_id", (item) => item.title),
            mappedEmployee.position_id,
            mappedEmployee.position
          ),
          schedules: includeCurrentOption(
            optionsFromRows(schedules, "schedule_id", (item) => item.name),
            mappedEmployee.schedule_id,
            mappedEmployee.schedule
          ),
          branches: includeCurrentOption(
            branchOptions,
            mappedEmployee.branch_id,
            mappedEmployee.branch
          ),
        });

        const referenceErrors = [];
        if (directoryRes.status === "rejected") {
          referenceErrors.push("employee reference data");
        }
        if (schedulesRes.status === "rejected") {
          referenceErrors.push("work schedules");
        }
        if (departmentsRes.status === "rejected") {
          referenceErrors.push("departments");
        }
        if (positionsRes.status === "rejected") {
          referenceErrors.push("job positions");
        }
        setReferenceDataError(
          referenceErrors.length
            ? `Could not load ${referenceErrors.join(" and ")}.`
            : ""
        );

        if (contractsRes.status === "fulfilled") {
          const empContracts = recordsForEmployee(contractsRes.value, empId);
          setHasRunningContract(empContracts.some(isRunningContract));
        }
      } catch (err) {
        console.error("Failed to load employee details:", err);
        setDetails(null);
      } finally {
        setLoading(false);
      }
    }

    loadEmployeeData();
  }, [employeeId]);

  const profile = useMemo(() => {
    if (!details) {
      return {
        name: "Loading...",
        title: "Loading...",
        department: "Loading...",
        location: "Loading...",
        employeeId: "Loading...",
      };
    }

    return {
      name: displayName(details.first_name, details.last_name, "Employee"),
      title: details.role || "",
      department: details.department || "",
      location: details.branch || "",
      employeeId: details.employee_code || "",
    };
  }, [details]);

  const selectedEmployee = useMemo(() => {
    if (employeeId && !/^\d+$/.test(employeeId)) return null;

    const selectedId = employeeId || user?.employee_id || user?.id;
    if (!selectedId || (!user && !details)) return null;

    return {
      ...(user || {}),
      ...(details || {}),
      id: selectedId,
      employee_id: selectedId,
    };
  }, [details, employeeId, user]);

  const updateDraft = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }));
  };

  const matches = useMemo(() => {
    const term = query.trim().toLowerCase();

    if (!term) return true;

    return [
      profile.name,
      profile.title,
      profile.department,
      profile.location,
      profile.employeeId,
      details?.phone,
      details?.work_email,
      details?.address,
      details?.manager,
      details?.position,
      details?.schedule,
      details?.employment_status,
      details?.employment_type,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(term);
  }, [profile, details, query]);

  useEffect(() => {
    pageRef.current?.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") {
        setEditing(false);
      }
    };

    window.addEventListener("keydown", onKey);

    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const openEditor = () => {
    setDraft(details || EMPTY_DETAILS);
    setFormError("");
    setFormSuccess("");
    setEditing(true);
  };

  const saveProfile = async (event) => {
    event.preventDefault();

    if (!draft.first_name.trim() || !draft.last_name.trim()) {
      setFormError("First name and last name are required.");
      return;
    }

    if (!draft.role_id) {
      setFormError("Role is required.");
      return;
    }

    if (!details?.employee_code) {
      setFormError("Employee code is missing, so this profile cannot be saved.");
      return;
    }

    try {
      setIsSaving(true);
      setFormError("");
      setFormSuccess("");

      const next = {
        ...details,
        first_name: draft.first_name.trim(),
        last_name: draft.last_name.trim(),
        role_id: draft.role_id,
        role:
          roleOptions.find((option) => option.value === draft.role_id)?.label ||
          details.role,
        phone: draft.phone.trim(),
        work_email: draft.work_email.trim(),
        address: draft.address.trim(),
        employment_status: draft.employment_status,
        employment_type: draft.employment_type,
        department_id: draft.department_id,
        manager_id: draft.manager_id,
        position_id: draft.position_id,
        schedule_id: draft.schedule_id,
        branch_id: draft.branch_id,
        department:
          relatedOptions.departments.find(
            (option) => option.value === draft.department_id
          )?.label || "",
        manager:
          relatedOptions.managers.find(
            (option) => option.value === draft.manager_id
          )?.label || "",
        position:
          relatedOptions.positions.find(
            (option) => option.value === draft.position_id
          )?.label || "",
        schedule:
          relatedOptions.schedules.find(
            (option) => option.value === draft.schedule_id
          )?.label || "",
        branch:
          relatedOptions.branches.find(
            (option) => option.value === draft.branch_id
          )?.label || "",
      };

      const payload = { employee_code: details.employee_code };
      const updates = {
        first_name: [details.first_name, next.first_name],
        last_name: [details.last_name, next.last_name],
        role: [details.role_id, Number(next.role_id)],
        phone: [details.phone, next.phone],
        work_email: [details.work_email, next.work_email],
        address: [details.address, next.address],
        employment_status: [details.employment_status, next.employment_status],
        employment_type: [details.employment_type, next.employment_type],
        department_id: [
          details.department_id,
          next.department_id ? Number(next.department_id) : null,
        ],
        manager_id: [
          details.manager_id,
          next.manager_id ? Number(next.manager_id) : null,
        ],
        position_id: [
          details.position_id,
          next.position_id ? Number(next.position_id) : null,
        ],
        schedule_id: [
          details.schedule_id,
          next.schedule_id ? Number(next.schedule_id) : null,
        ],
        branch_id: [
          details.branch_id,
          next.branch_id ? Number(next.branch_id) : null,
        ],
      };

      Object.entries(updates).forEach(([field, [previous, value]]) => {
        if (idValue(previous) !== idValue(value)) {
          payload[field] = value;
        }
      });

      await apiRequest("/auth/employee/", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });

      setDetails(next);
      setDraft(next);
      setFormSuccess("Changes saved successfully.");
      setTimeout(() => {
        setEditing(false);
        setFormSuccess("");
      }, 800);
    } catch (err) {
      console.error("Error saving profile:", err);
      setFormSuccess("");
      setFormError(err.message || "Failed to update profile on server.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="hr-page" ref={pageRef}>
     
<div className="hr-search-row">
  <label className="hr-search">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.2-3.2" />
    </svg>

    <input
      ref={searchRef}
      type="search"
      value={query}
      onChange={(event) => setQuery(event.target.value)}
      placeholder="Search employee records..."
      aria-label="Search employee records"
    />
  </label>

  <NavLink to="/hr" className="hr-back-to-directory">
    <span className="hr-back-icon" aria-hidden="true">«</span>
    Back to Employees
  </NavLink>
</div>

      

      {matches ? (
        <>
          <header className="hr-profile">
            <div className="hr-identity">
              <div className="hr-avatar-wrap">
                <div className="hr-avatar">
                  {loading
                    ? "..."
                    : profile.name
                    ? profile.name
                        .split(" ")
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((n) => n[0].toUpperCase())
                        .join("")
                    : "MH"}
                </div>
                <span className="hr-avatar-badge" />
              </div>

              <div className="hr-employee-info">
                <div className="hr-name-line">
                  <h1>{loading ? "Loading..." : profile.name}</h1>

                  <span className="hr-contract-pill">
                    <i />
                    {loading
                      ? "Checking Contract..."
                      : hasRunningContract === null
                      ? "Contract Status Unavailable"
                      : hasRunningContract
                      ? "Contract Running"
                      : "No Running Contract"}
                  </span>
                </div>

                <p className="hr-role">
                  {loading ? "Loading..." : profile.title}
                  <span> • </span>
                  {loading ? "..." : profile.department}
                </p>

                <p className="hr-meta">
                  {loading ? (
                    "Loading..."
                  ) : (
                    <>
                      {profile.location && (
                        <>
                          {profile.location}
                          <span> • </span>
                        </>
                      )}
                      {profile.employeeId}
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="hr-profile-actions">
              <button
                type="button"
                className="hr-btn hr-btn-primary"
                onClick={openEditor}
                disabled={loading}
              >
                Edit Profile
              </button>
            </div>
          </header>

          <nav className="hr-tabs" aria-label="Employee records">
            {getTabs(employeeId).map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  `hr-tab${isActive ? " active" : ""}`
                }
              >
                {tab.label}
              </NavLink>
            ))}
          </nav>

          <div className="hr-tab-panel">
            <Outlet context={{ profile, loading, user: selectedEmployee }} />
          </div>
        </>
      ) : (
        <div className="hr-empty">
          <h2>No employee records</h2>
          <p>Nothing matches &ldquo;{query.trim()}&rdquo;.</p>
        </div>
      )}

      {editing && (
        <div
          className="hr-modal-backdrop"
          onClick={() => setEditing(false)}
        >
          <form
            className="hr-modal"
            onClick={(event) => event.stopPropagation()}
            onChange={() => {
              if (formSuccess) setFormSuccess("");
            }}
            onSubmit={saveProfile}
          >
            <div className="hr-modal-head">
              <div>
                <h2>Edit Profile</h2>
                <p>Update employee information.</p>
              </div>

              <button
                type="button"
                className="hr-modal-close"
                onClick={() => setEditing(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <div className="hr-modal-grid">
              <label className="hr-modal-field">
                <span>First name <span className="hr-required">*</span></span>
                <input
                  type="text"
                  value={draft.first_name}
                  onChange={(event) =>
                    setDraft({ ...draft, first_name: event.target.value })
                  }
                  placeholder="Enter first name"
                />
              </label>

              <label className="hr-modal-field">
                <span>Last name <span className="hr-required">*</span></span>
                <input
                  type="text"
                  value={draft.last_name}
                  onChange={(event) =>
                    setDraft({ ...draft, last_name: event.target.value })
                  }
                  placeholder="Enter last name"
                />
              </label>

              <SelectField
                label="Role"
                value={draft.role_id}
                options={roleOptions}
                onChange={(event) => updateDraft("role_id", event.target.value)}
              />

              <label className="hr-modal-field">
                <span>Phone</span>
                <input
                  type="text"
                  value={draft.phone}
                  onChange={(event) =>
                    setDraft({ ...draft, phone: event.target.value })
                  }
                  placeholder="Enter phone"
                />
              </label>

              <label className="hr-modal-field hr-modal-field-full">
                <span>Work email</span>
                <input
                  type="email"
                  value={draft.work_email}
                  onChange={(event) =>
                    setDraft({ ...draft, work_email: event.target.value })
                  }
                  placeholder="Enter work email"
                />
              </label>

              <label className="hr-modal-field hr-modal-field-full">
                <span>Address</span>
                <textarea
                  value={draft.address}
                  onChange={(event) =>
                    setDraft({ ...draft, address: event.target.value })
                  }
                  placeholder="Enter address"
                  rows={3}
                />
              </label>

              <label className="hr-modal-field">
                <span>Employment status</span>
                <select
                  value={draft.employment_status}
                  onChange={(event) =>
                    setDraft({ ...draft, employment_status: event.target.value })
                  }
                >
                  <option value="">—</option>
                  {EMPLOYMENT_STATUSES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="hr-modal-field">
                <span>Employment type</span>
                <select
                  value={draft.employment_type}
                  onChange={(event) =>
                    setDraft({ ...draft, employment_type: event.target.value })
                  }
                >
                  <option value="">—</option>
                  {EMPLOYMENT_TYPES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <SelectField
                label="Department"
                value={draft.department_id}
                options={relatedOptions.departments}
                onChange={(event) =>
                  updateDraft("department_id", event.target.value)
                }
              />

              <SelectField
                label="Manager"
                value={draft.manager_id}
                options={relatedOptions.managers}
                onChange={(event) =>
                  updateDraft("manager_id", event.target.value)
                }
              />

              <SelectField
                label="Position"
                value={draft.position_id}
                options={relatedOptions.positions}
                onChange={(event) =>
                  updateDraft("position_id", event.target.value)
                }
              />

              <SelectField
                label="Schedule"
                value={draft.schedule_id}
                options={relatedOptions.schedules}
                onChange={(event) =>
                  updateDraft("schedule_id", event.target.value)
                }
              />

              <SelectField
                label="Branch"
                value={draft.branch_id}
                options={relatedOptions.branches}
                onChange={(event) =>
                  updateDraft("branch_id", event.target.value)
                }
              />

            </div>

            {referenceDataError && (
              <p className="hr-form-warning">{referenceDataError}</p>
            )}

            {formError && (
              <p className="hr-form-error">{formError}</p>
            )}

            {formSuccess && (
              <p className="hr-form-success" role="status">
                {formSuccess}
              </p>
            )}

            <div className="hr-modal-actions">
              <button
                type="button"
                className="hr-modal-cancel"
                onClick={() => setEditing(false)}
                disabled={isSaving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="hr-modal-save"
                disabled={isSaving}
              >
                {isSaving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}