
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../../Services/api";
import {
  FiSearch,
  FiFilter,
  FiChevronLeft,
  FiChevronRight,
  FiUsers,
  FiRefreshCw,
  FiX,
} from "react-icons/fi";
import "./MainTableHR.css";

const PAGE_SIZE = 10;
const API_PAGE_SIZE = 100;

const valueOf = (item, ...keys) => {
  for (const key of keys) {
    const value = item?.[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return "";
};

const displayName = (employee) =>
  `${employee.first_name || ""} ${employee.last_name || ""}`.trim() ||
  "Unnamed employee";

const titleCase = (value) =>
  String(value || "—")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

function normalizeEmployee(employee) {
  return {
    ...employee,
    id: valueOf(employee, "employee_id", "id"),
    name: displayName(employee),
    roleName:
      valueOf(employee, "role__role_name", "role_name", "role") || "—",
    status: valueOf(employee, "employment_status", "status") || "—",
    type: valueOf(employee, "employment_type", "type") || "—",
    email: valueOf(employee, "work_email", "email") || "—",
    code: valueOf(employee, "employee_code", "code") || "—",
    department:
      valueOf(employee, "department_name", "department__department_name") ||
      "—",
  };
}

async function fetchAllEmployees() {
  let page = 1;
  let all = [];
  let hasNext = true;

  while (hasNext) {
    const response = await apiRequest(
      `/auth/employee/?page_size=${API_PAGE_SIZE}&page=${page}`
    );

    const rows = Array.isArray(response)
      ? response
      : response?.results || response?.employees || [];

    all = all.concat(rows);

    if (Array.isArray(response)) {
      hasNext = false;
    } else if (response?.next) {
      hasNext = true;
      page += 1;
    } else if (
      Number.isFinite(Number(response?.count)) &&
      all.length < Number(response.count)
    ) {
      hasNext = true;
      page += 1;
    } else {
      hasNext = false;
    }

    if (!rows.length) hasNext = false;
  }

  return all.map(normalizeEmployee);
}

export default function MainTableHR() {
  const navigate = useNavigate();

  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState("");

  // Applied filters
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all");

  // Temporary filters inside the Filter menu
  const [draftStatusFilter, setDraftStatusFilter] = useState("all");
  const [draftTypeFilter, setDraftTypeFilter] = useState("all");
  const [draftRoleFilter, setDraftRoleFilter] = useState("all");

  const [filtersOpen, setFiltersOpen] = useState(false);

  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadEmployees = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await fetchAllEmployees();
      setEmployees(data);
    } catch (err) {
      console.error("Failed to load HR employees:", err);
      setError(err.message || "Unable to load employees. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEmployees();
  }, []);

  const statuses = useMemo(
    () => [
      ...new Set(
        employees
          .map((item) => item.status)
          .filter((value) => value && value !== "—")
      ),
    ],
    [employees]
  );

  const types = useMemo(
    () => [
      ...new Set(
        employees
          .map((item) => item.type)
          .filter((value) => value && value !== "—")
      ),
    ],
    [employees]
  );

  const roles = useMemo(
    () => [
      ...new Set(
        employees
          .map((item) => item.roleName)
          .filter((value) => value && value !== "—")
      ),
    ],
    [employees]
  );

  const filteredEmployees = useMemo(() => {
    const term = search.trim().toLowerCase();

    return employees.filter((employee) => {
      const matchesSearch =
        !term ||
        [
          employee.name,
          employee.email,
          employee.code,
          employee.roleName,
          employee.department,
          employee.status,
          employee.type,
          employee.id,
        ]
          .join(" ")
          .toLowerCase()
          .includes(term);

      return (
        matchesSearch &&
        (statusFilter === "all" || employee.status === statusFilter) &&
        (typeFilter === "all" || employee.type === typeFilter) &&
        (roleFilter === "all" || employee.roleName === roleFilter)
      );
    });
  }, [employees, search, statusFilter, typeFilter, roleFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredEmployees.length / PAGE_SIZE)
  );

  const safePage = Math.min(page, totalPages);

  const visibleEmployees = filteredEmployees.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, typeFilter, roleFilter]);

  const startItem = filteredEmployees.length
    ? (safePage - 1) * PAGE_SIZE + 1
    : 0;

  const endItem = Math.min(
    safePage * PAGE_SIZE,
    filteredEmployees.length
  );

  const activeFiltersCount = [
    statusFilter !== "all",
    typeFilter !== "all",
    roleFilter !== "all",
  ].filter(Boolean).length;

  const openFilters = () => {
    setDraftStatusFilter(statusFilter);
    setDraftTypeFilter(typeFilter);
    setDraftRoleFilter(roleFilter);
    setFiltersOpen((current) => !current);
  };

  const applyFilters = () => {
    setStatusFilter(draftStatusFilter);
    setTypeFilter(draftTypeFilter);
    setRoleFilter(draftRoleFilter);
    setPage(1);
    setFiltersOpen(false);
  };

  const resetFilters = () => {
    setDraftStatusFilter("all");
    setDraftTypeFilter("all");
    setDraftRoleFilter("all");

    setStatusFilter("all");
    setTypeFilter("all");
    setRoleFilter("all");

    setPage(1);
  };

  const openEmployee = (employee) => {
    navigate(`/hr/${encodeURIComponent(employee.id)}`);
  };

  return (
    <main className="hr-directory">
      {/* Page Header */}
      <header className="hr-directory-header">
        <div>
          <div className="hr-directory-eyebrow">
            <FiUsers />
            Human Resources
          </div>

          <h1>Employees</h1>
          <p>View and manage your company employees.</p>
        </div>

        <div className="hr-directory-count">
          <strong>{employees.length}</strong>
          <span>Total employees</span>
        </div>
      </header>

      <section className="hr-directory-card">
        {/* Search and Actions */}
        <div className="hr-directory-toolbar">
          <label className="hr-directory-search">
            <FiSearch />

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, email, ID or role..."
              aria-label="Search employees"
            />
          </label>

          <div className="hr-directory-actions">
            {/* Filter Button */}
            <div className="hr-filter-menu-wrap">
              <button
                className={`hr-directory-filter-button ${
                  filtersOpen ? "is-open" : ""
                }`}
                type="button"
                onClick={openFilters}
                aria-expanded={filtersOpen}
                aria-haspopup="true"
              >
                <FiFilter />
                <span>Filter</span>

                {activeFiltersCount > 0 && (
                  <span className="hr-filter-count">
                    {activeFiltersCount}
                  </span>
                )}
              </button>

              {/* Filter Dropdown */}
              {filtersOpen && (
                <>
                  <div
                    className="hr-filter-backdrop"
                    onClick={() => setFiltersOpen(false)}
                  />

                  <div className="hr-filter-popover">
                    <div className="hr-filter-popover-heading">
                      <div>
                        <strong>Filter employees</strong>
                        <span>
                          Choose the filters you want to apply
                        </span>
                      </div>

                      <button
                        type="button"
                        className="hr-filter-close"
                        onClick={() => setFiltersOpen(false)}
                        aria-label="Close filters"
                      >
                        <FiX />
                      </button>
                    </div>

                    {/* Status */}
                    <label className="hr-filter-field">
                      <span>Status</span>

                      <select
                        value={draftStatusFilter}
                        onChange={(event) =>
                          setDraftStatusFilter(event.target.value)
                        }
                      >
                        <option value="all">All statuses</option>

                        {statuses.map((value) => (
                          <option key={value} value={value}>
                            {titleCase(value)}
                          </option>
                        ))}
                      </select>
                    </label>

                    {/* Employment Type */}
                    <label className="hr-filter-field">
                      <span>Employment Type</span>

                      <select
                        value={draftTypeFilter}
                        onChange={(event) =>
                          setDraftTypeFilter(event.target.value)
                        }
                      >
                        <option value="all">All types</option>

                        {types.map((value) => (
                          <option key={value} value={value}>
                            {titleCase(value)}
                          </option>
                        ))}
                      </select>
                    </label>

                    {/* Role */}
                    <label className="hr-filter-field">
                      <span>Role</span>

                      <select
                        value={draftRoleFilter}
                        onChange={(event) =>
                          setDraftRoleFilter(event.target.value)
                        }
                      >
                        <option value="all">All roles</option>

                        {roles.map((value) => (
                          <option key={value} value={value}>
                            {value}
                          </option>
                        ))}
                      </select>
                    </label>

                    {/* Filter Actions */}
                    <div className="hr-filter-popover-actions">
                      <button
                        type="button"
                        className="hr-filter-reset"
                        onClick={resetFilters}
                      >
                        Reset
                      </button>

                      <button
                        type="button"
                        className="hr-filter-apply"
                        onClick={applyFilters}
                      >
                        Apply Filters
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Refresh */}
            <button
              className="hr-directory-refresh"
              type="button"
              onClick={loadEmployees}
              title="Refresh employees"
              aria-label="Refresh employees"
            >
              <FiRefreshCw />
            </button>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="hr-directory-message error">
            <span>{error}</span>

            <button type="button" onClick={loadEmployees}>
              Retry
            </button>
          </div>
        )}

        {/* Scrollable Table */}
        <div className="hr-directory-table-wrap">
          <table className="hr-directory-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Employee ID</th>
                <th>Role</th>
                <th>Department</th>
                <th>Status</th>
                <th>Employment Type</th>
                <th>Work Email</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="hr-directory-empty">
                    Loading employees...
                  </td>
                </tr>
              ) : visibleEmployees.length === 0 ? (
                <tr>
                  <td colSpan="7" className="hr-directory-empty">
                    No employees found.
                  </td>
                </tr>
              ) : (
                visibleEmployees.map((employee) => (
                  <tr
                    key={employee.id}
                    onClick={() => openEmployee(employee)}
                    tabIndex={0}
                    onKeyDown={(event) => {
                      if (
                        event.key === "Enter" ||
                        event.key === " "
                      ) {
                        event.preventDefault();
                        openEmployee(employee);
                      }
                    }}
                    aria-label={`Open ${employee.name} profile`}
                  >
                    <td>
                      <div className="hr-directory-person">
                        <span className="hr-directory-avatar">
                          {employee.name
                            .split(" ")
                            .filter(Boolean)
                            .slice(0, 2)
                            .map((part) => part[0])
                            .join("")
                            .toUpperCase()}
                        </span>

                        <span className="hr-directory-person-name">
                          {employee.name}
                        </span>
                      </div>
                    </td>

                    <td className="hr-directory-code">
                      {employee.code}
                    </td>

                    <td>{employee.roleName}</td>

                    <td>{employee.department}</td>

                    <td>
                      <span
                        className={`hr-directory-status ${String(
                          employee.status
                        ).toLowerCase()}`}
                      >
                        {titleCase(employee.status)}
                      </span>
                    </td>

                    <td>{titleCase(employee.type)}</td>

                    <td className="hr-directory-email">
                      {employee.email}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <footer className="hr-directory-pagination">
          <span>
            Showing <strong>{startItem}–{endItem}</strong> of{" "}
            <strong>{filteredEmployees.length}</strong> employees
          </span>

          <div className="hr-directory-page-controls">
            <button
              type="button"
              onClick={() =>
                setPage((current) => Math.max(1, current - 1))
              }
              disabled={safePage <= 1}
              aria-label="Previous page"
            >
              <FiChevronLeft />
            </button>

            <span>
              Page <strong>{safePage}</strong> of{" "}
              <strong>{totalPages}</strong>
            </span>

            <button
              type="button"
              onClick={() =>
                setPage((current) =>
                  Math.min(totalPages, current + 1)
                )
              }
              disabled={safePage >= totalPages}
              aria-label="Next page"
            >
              <FiChevronRight />
            </button>
          </div>
        </footer>
      </section>
    </main>
  );
}
