import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  FiBriefcase,
  FiChevronDown,
  FiChevronRight,
  FiEdit2,
  FiGitBranch,
  FiPlus,
  FiSearch,
} from "react-icons/fi";
import { apiRequest } from "../../../Services/api";
import { hrFetchAll, hrRequest } from "../shared/hrRequest";
import AddDepartment from "./AddDepartment";
import AddJobPosition from "./AddJobPosition";
import EditDepartment from "./EditDepartment";
import EditJobPosition from "./EditJobPosition";
import "./Organization.css";

async function fetchEmployees() {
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

function employeeName(employee) {
  return (
    `${employee.first_name || ""} ${employee.last_name || ""}`.trim() ||
    employee.name ||
    employee.username ||
    ""
  );
}

function DepartmentTreeRow({
  department,
  childrenByParent,
  managerNames,
  expandedDepartments,
  onToggle,
  onEdit,
  depth = 0,
}) {
  const id = String(department.department_id);
  const children = childrenByParent.get(id) || [];
  const hasChildren = children.length > 0;
  const isExpanded = expandedDepartments.has(id);
  const managerId = department.manager_id;
  const manager = managerId
    ? managerNames.get(String(managerId)) || `Manager #${managerId}`
    : "Not assigned";

  return (
    <>
      <div className="hr-org-department-row">
        <div
          className="hr-org-department-name"
          style={{ "--department-depth": depth }}
        >
          {hasChildren ? (
            <button
              type="button"
              className="hr-org-tree-toggle"
              onClick={() => onToggle(id)}
              aria-label={`${isExpanded ? "Collapse" : "Expand"} ${
                department.department_name
              }`}
              aria-expanded={isExpanded}
            >
              {isExpanded ? <FiChevronDown /> : <FiChevronRight />}
            </button>
          ) : (
            <span className="hr-org-tree-spacer" aria-hidden="true" />
          )}
          <strong>{department.department_name}</strong>
        </div>
        <span className="hr-org-manager">Manager: {manager}</span>
        <button
          type="button"
          className="hr-org-edit-button"
          onClick={() => onEdit(department)}
          aria-label={`Edit ${department.department_name}`}
          title={`Edit ${department.department_name}`}
        >
          <FiEdit2 aria-hidden="true" />
        </button>
      </div>

      {hasChildren &&
        isExpanded &&
        children.map((child) => (
          <DepartmentTreeRow
            key={child.department_id}
            department={child}
            childrenByParent={childrenByParent}
            managerNames={managerNames}
            expandedDepartments={expandedDepartments}
            onToggle={onToggle}
            onEdit={onEdit}
            depth={depth + 1}
          />
        ))}
    </>
  );
}

export default function Organization() {
  const [departments, setDepartments] = useState([]);
  const [positions, setPositions] = useState([]);
  const [managerNames, setManagerNames] = useState(new Map());
  const [expandedDepartments, setExpandedDepartments] = useState(new Set());
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [managerError, setManagerError] = useState("");
  const [activeModal, setActiveModal] = useState(null);

  const loadOrganization = useCallback(async () => {
    setLoading(true);
    setError("");
    setManagerError("");

    try {
      const [departmentRows, positionRows] = await Promise.all([
        hrFetchAll("departments/"),
        hrFetchAll("job-positions/"),
      ]);

      setDepartments(departmentRows);
      setPositions(positionRows);
      setExpandedDepartments(
        new Set(
          departmentRows
            .filter((department) =>
              departmentRows.some(
                (child) =>
                  String(child.parent_department_id) ===
                  String(department.department_id)
              )
            )
            .map((department) => String(department.department_id))
        )
      );

      try {
        const employees = await fetchEmployees();
        setManagerNames(
          new Map(
            employees
              .map((employee) => [
                String(employee.employee_id ?? employee.id),
                employeeName(employee),
              ])
              .filter(([id, name]) => id !== "undefined" && name)
          )
        );
      } catch (managerLoadError) {
        console.error("Failed to load department manager names:", managerLoadError);
        setManagerError("Manager names could not be loaded.");
      }
    } catch (loadError) {
      console.error("Failed to load HR organization:", loadError);
      setDepartments([]);
      setPositions([]);
      setError(loadError.message || "Unable to load organization data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrganization();
  }, [loadOrganization]);

  const childrenByParent = useMemo(() => {
    const children = new Map();
    departments.forEach((department) => {
      if (department.parent_department_id == null) return;
      const parentId = String(department.parent_department_id);
      const siblings = children.get(parentId) || [];
      siblings.push(department);
      children.set(parentId, siblings);
    });
    return children;
  }, [departments]);

  const rootDepartments = useMemo(
    () =>
      departments.filter(
        (department) => department.parent_department_id == null
      ),
    [departments]
  );

  const departmentNames = useMemo(
    () =>
      new Map(
        departments.map((department) => [
          String(department.department_id),
          department.department_name,
        ])
      ),
    [departments]
  );

  const filteredPositions = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return positions;

    return positions.filter((position) => {
      const departmentName =
        departmentNames.get(String(position.department_id)) || "";
      return `${position.title} ${departmentName}`.toLowerCase().includes(query);
    });
  }, [departmentNames, positions, search]);

  const targetEmployees = positions.reduce(
    (total, position) =>
      total + (Number(position.expected_employee_count) || 0),
    0
  );

  const managers = useMemo(
    () =>
      Array.from(managerNames, ([id, name]) => ({ id, name })).filter(
        (manager) => manager.id && manager.name
      ),
    [managerNames]
  );

  const closeModal = useCallback(() => {
    setActiveModal(null);
  }, []);

  const saveDepartment = useCallback(async (department) => {
    const editing = department.department_id != null;
    await hrRequest("departments/", {
      method: editing ? "PATCH" : "POST",
      body: {
        ...(editing ? { department_id: department.department_id } : {}),
        department_name: department.department_name,
        parent_department: department.parent_department_id || null,
        manager: department.manager_id || null,
        active: department.active,
        description: department.description,
      },
    });
    setActiveModal(null);
    await loadOrganization();
  }, [loadOrganization]);

  const savePosition = useCallback(async (position) => {
    const editing = position.position_id != null;
    await hrRequest("job-positions/", {
      method: editing ? "PATCH" : "POST",
      body: {
        ...(editing ? { position_id: position.position_id } : {}),
        title: position.title,
        department: position.department_id,
        expected_employee_count: position.expected_employee_count,
        active: position.active,
        description: position.description,
      },
    });
    setActiveModal(null);
    await loadOrganization();
  }, [loadOrganization]);

  const deleteDepartment = useCallback(async (departmentId) => {
    await hrRequest("departments/", {
      method: "DELETE",
      body: { department_id: departmentId },
    });
    setActiveModal(null);
    await loadOrganization();
  }, [loadOrganization]);

  const deletePosition = useCallback(async (positionId) => {
    await hrRequest("job-positions/", {
      method: "DELETE",
      body: { position_id: positionId },
    });
    setActiveModal(null);
    await loadOrganization();
  }, [loadOrganization]);

  const toggleDepartment = (id) => {
    setExpandedDepartments((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <main className="hr-organization-page">
      <header className="hr-org-heading">
        <div>
          <p className="hr-org-eyebrow">WORKSPACE MANAGEMENT</p>
          <h1>Organization</h1>
          <p className="hr-org-description">Departments and job positions.</p>
        </div>

        <div className="hr-org-actions">
          <button
            type="button"
            className="hr-org-button primary"
            onClick={() => setActiveModal({ type: "department" })}
            aria-haspopup="dialog"
          >
            <FiPlus aria-hidden="true" />
            Add Department
          </button>
          <button
            type="button"
            className="hr-org-button secondary"
            onClick={() => setActiveModal({ type: "position" })}
            aria-haspopup="dialog"
          >
            <FiPlus aria-hidden="true" />
            Add Job Position
          </button>
        </div>
      </header>

      {error && (
        <div className="hr-org-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={loadOrganization}>
            Try again
          </button>
        </div>
      )}

      {managerError && !error && (
        <p className="hr-org-manager-note" role="status">
          {managerError} Department manager IDs are shown where available.
        </p>
      )}

      <div className="hr-org-panels">
        <section className="hr-org-card hr-org-departments-card">
          <div className="hr-org-card-heading">
            <div className="hr-org-card-title">
              <FiGitBranch aria-hidden="true" />
              <h2>Department Tree</h2>
            </div>
            <span className="hr-org-count">
              {departments.length}{" "}
              {departments.length === 1 ? "department" : "departments"}
            </span>
          </div>

          <div className="hr-org-department-list">
            {loading ? (
              <p className="hr-org-empty">Loading departments...</p>
            ) : rootDepartments.length ? (
              rootDepartments.map((department) => (
                <DepartmentTreeRow
                  key={department.department_id}
                  department={department}
                  childrenByParent={childrenByParent}
                  managerNames={managerNames}
                  expandedDepartments={expandedDepartments}
                  onToggle={toggleDepartment}
                  onEdit={(department) =>
                    setActiveModal({ type: "department", record: department })
                  }
                />
              ))
            ) : (
              <p className="hr-org-empty">No departments found.</p>
            )}
          </div>

          <footer className="hr-org-card-footer">
            <FiGitBranch aria-hidden="true" />
            <span>Built around the way your people work.</span>
          </footer>
        </section>

        <section className="hr-org-card hr-org-positions-card">
          <div className="hr-org-card-heading">
            <div className="hr-org-card-title">
              <FiBriefcase aria-hidden="true" />
              <h2>Job Positions</h2>
            </div>
            <label className="hr-org-search">
              <FiSearch aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search positions..."
                aria-label="Search job positions"
              />
            </label>
          </div>

          <div className="hr-org-position-table-wrap">
            <table className="hr-org-position-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Department</th>
                  <th>Target</th>
                  <th>Status</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="5" className="hr-org-empty">
                      Loading positions...
                    </td>
                  </tr>
                ) : filteredPositions.length ? (
                  filteredPositions.map((position) => (
                    <tr key={position.position_id}>
                      <td className="hr-org-position-title">
                        {position.title}
                      </td>
                      <td>
                        {departmentNames.get(String(position.department_id)) ||
                          "—"}
                      </td>
                      <td>{position.expected_employee_count}</td>
                      <td>
                        <span
                          className={`hr-org-status ${
                            position.active ? "active" : "inactive"
                          }`}
                        >
                          <i />
                          {position.active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="hr-org-row-actions">
                        <button
                          type="button"
                          className="hr-org-edit-button"
                          onClick={() =>
                            setActiveModal({
                              type: "position",
                              record: position,
                            })
                          }
                          aria-label={`Edit ${position.title}`}
                          title={`Edit ${position.title}`}
                        >
                          <FiEdit2 aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" className="hr-org-empty">
                      {positions.length
                        ? "No positions match your search."
                        : "No job positions found."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <footer className="hr-org-card-footer hr-org-positions-footer">
            <span>
              Showing {filteredPositions.length}{" "}
              {filteredPositions.length === 1 ? "position" : "positions"}
            </span>
            <span>{targetEmployees} target employees</span>
          </footer>
        </section>
      </div>

      {activeModal?.type === "department" &&
        (activeModal.record ? (
          <EditDepartment
            key={`edit-department-${activeModal.record.department_id}`}
            departments={departments}
            managers={managers}
            department={activeModal.record}
            onClose={closeModal}
            onSave={saveDepartment}
            onDelete={deleteDepartment}
          />
        ) : (
        <AddDepartment
          key="add-department"
          departments={departments}
          managers={managers}
          onClose={closeModal}
          onSave={saveDepartment}
        />
        ))}

      {activeModal?.type === "position" &&
        (activeModal.record ? (
          <EditJobPosition
            key={`edit-position-${activeModal.record.position_id}`}
            departments={departments}
            position={activeModal.record}
            onClose={closeModal}
            onSave={savePosition}
            onDelete={deletePosition}
          />
        ) : (
        <AddJobPosition
          key="add-position"
          departments={departments}
          onClose={closeModal}
          onSave={savePosition}
        />
        ))}
    </main>
  );
}
