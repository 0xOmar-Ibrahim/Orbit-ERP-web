import React, { useCallback, useEffect, useState } from "react";
import "./RecruitmentBoard.css";
import OrgIcon from "./OrgIcon";
import OrgDialog from "./OrgDialog";
import { fetchDepartments, fetchEmployees, fetchPositions, saveDepartment, savePosition } from "./orgApi";

function Badge({ active }) {
  return (
    <span className={`org-badge ${active ? "active" : ""}`}>
      <span />
      {active ? "Active" : "Inactive"}
    </span>
  );
}

const personName = (emp) =>
  emp ? `${emp.first_name || ""} ${emp.last_name || ""}`.trim() || emp.employee_code || "" : "";

/** Organization page — departments (tree) and job positions */
export default function Organization() {
  const [departments, setDepartments] = useState([]);
  const [positions, setPositions] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [view, setView] = useState("loading"); // loading | error | default
  const [collapsed, setCollapsed] = useState([]);
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(null); // { kind, item }
  const [notice, setNotice] = useState("");

  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setView("loading");
    try {
      const [deps, pos] = await Promise.all([fetchDepartments(), fetchPositions()]);
      setDepartments(deps);
      setPositions(pos);
      setView("default");
    } catch (err) {
      if (err.message !== "SESSION_EXPIRED") setView("error");
    }
    // Manager names are a nice-to-have: the page still works without them
    fetchEmployees()
      .then(setEmployees)
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const deptName = (id) => departments.find((d) => d.department_id === id)?.department_name;
  const managerName = (id) => personName(employees.find((e) => e.employee_id === id));

  const visibleDepartments = departments;
  const visiblePositions = positions.filter((p) =>
    `${p.title} ${deptName(p.department_id) || ""}`.toLowerCase().includes(search.toLowerCase())
  );

  const open = (kind, item = null) => setModal({ kind, item });

  const saved = (message) => {
    setModal(null);
    setNotice(message);
    load({ quiet: true });
  };

  function departmentRow(d, depth = 0, ancestors = []) {
    if (ancestors.includes(d.department_id)) return null;
    const children = visibleDepartments.filter((child) => child.parent_department_id === d.department_id);
    const closed = collapsed.includes(d.department_id);
    const manager = d.manager_id ? managerName(d.manager_id) : "";

    return (
      <div key={d.department_id}>
        <div className={`org-tree-row ${!d.active ? "inactive" : ""}`} style={{ paddingLeft: 16 + depth * 25 }}>
          <div className={`org-tree-main ${depth ? "nested" : ""}`}>
            {children.length ? (
              <button
                type="button"
                aria-label={`${closed ? "Expand" : "Collapse"} ${d.department_name}`}
                aria-expanded={!closed}
                className="org-tree-toggle"
                onClick={() =>
                  setCollapsed((v) => (closed ? v.filter((id) => id !== d.department_id) : [...v, d.department_id]))
                }
              >
                <OrgIcon name="chevron" className={closed ? "" : "org-rot90"} />
              </button>
            ) : (
              <span className="org-tree-spacer" />
            )}
            <div className="org-tree-name">
              <p className={depth === 0 ? "top" : ""}>{d.department_name}</p>
              {!d.active && <span className="org-inactive-tag">Inactive</span>}
            </div>
          </div>
          <p className="org-tree-manager">
            <span className="org-manager-label">Manager: </span>
            {manager || "Not assigned"}
          </p>
          <button
            type="button"
            aria-label={`Edit ${d.department_name}`}
            onClick={() => open("department", d)}
            className="org-row-edit"
          >
            <OrgIcon name="edit" className="org-icon-sm" />
          </button>
        </div>
        {!closed && children.map((child) => departmentRow(child, depth + 1, [...ancestors, d.department_id]))}
      </div>
    );
  }

  function stateContent(kind) {
    if (view === "loading") {
      return (
        <div role="status" className="org-state org-state-loading">
          <span className="org-spinner" />
          Loading {kind === "department" ? "departments" : "job positions"}…
        </div>
      );
    }
    if (view === "error") {
      return (
        <div role="alert" className="org-state">
          <OrgIcon name="alert" className="org-icon-lg org-blue" />
          <h3>We couldn’t load your organization</h3>
          <p>Please try again to get things back on track.</p>
          <button type="button" className="org-btn org-btn-secondary" onClick={() => load()}>
            Try again
          </button>
        </div>
      );
    }
    const searching = search && kind === "position";
    return (
      <div className="org-state">
        <span className="org-state-icon">
          <OrgIcon name={kind === "department" ? "tree" : "briefcase"} className="org-icon-xl" />
        </span>
        <h3>{searching ? "No matching positions" : `No ${kind === "department" ? "departments" : "job positions"} yet`}</h3>
        <p className="org-state-copy">
          {searching
            ? "Try a different title or department."
            : "Give your organization a little structure. Add your first one to get started."}
        </p>
        <button type="button" className="org-btn org-btn-secondary" onClick={() => (searching ? setSearch("") : open(kind))}>
          {searching ? "Clear search" : `Add ${kind === "department" ? "department" : "job position"}`}
        </button>
      </div>
    );
  }

  const roots = visibleDepartments.filter(
    (d) => !d.parent_department_id || !visibleDepartments.some((p) => p.department_id === d.parent_department_id)
  );
  const busy = view === "loading" || view === "error";

  return (
    <main className="org-page">
      <div className="org-container">
        <div className="org-topbar">
          <div className="org-brand">
            <span className="org-brand-icon">
              <OrgIcon name="tree" />
            </span>
            <span className="org-brand-text">
              People<span> / Workspace</span>
            </span>
          </div>
          <span className="org-topbar-meta">
            <span className="org-dot" />
            Organization settings
          </span>
        </div>

        <header className="org-header">
          <div>
            <p className="org-eyebrow">Workspace management</p>
            <h1>Organization</h1>
            <p className="org-subtitle">Departments and job positions.</p>
          </div>
          <div className="org-header-actions">
            <button type="button" onClick={() => open("department")} className="org-btn org-btn-primary">
              <OrgIcon name="plus" />
              Add department
            </button>
            <button type="button" onClick={() => open("position")} className="org-btn org-btn-secondary">
              <OrgIcon name="plus" />
              Add job position
            </button>
          </div>
        </header>

        {notice && (
          <div role="status" className="org-notice">
            <span>
              <OrgIcon name="check" />
              {notice}
            </span>
            <button type="button" aria-label="Dismiss notification" onClick={() => setNotice("")}>
              <OrgIcon name="close" />
            </button>
          </div>
        )}

        <div className="org-grid">
          <section className="org-card">
            <div className="org-card-head">
              <h2>
                <OrgIcon name="tree" className="org-blue" />
                Department tree
              </h2>
              <span className="org-count-badge">{visibleDepartments.length} departments</span>
            </div>
            {busy || !visibleDepartments.length ? (
              stateContent("department")
            ) : (
              <div className="org-tree">{roots.map((d) => departmentRow(d))}</div>
            )}
            <div className="org-card-foot">
              <OrgIcon name="tree" className="org-icon-sm org-blue" />
              Built around the way your people work.
            </div>
          </section>

          <section className="org-card">
            <div className="org-card-head org-card-head-wrap">
              <h2>
                <OrgIcon name="briefcase" className="org-blue" />
                Job positions
              </h2>
              <div className="org-search">
                <OrgIcon name="search" className="org-search-icon" />
                <input
                  aria-label="Search positions"
                  placeholder="Search positions..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
            {busy || !visiblePositions.length ? (
              stateContent("position")
            ) : (
              <div className="org-table-wrap">
                <table className="org-table">
                  <thead>
                    <tr>
                      {["Title", "Department", "Target", "Status", ""].map((h, i) => (
                        <th key={i}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visiblePositions.map((p) => (
                      <tr key={p.position_id}>
                        <td className="org-td-title">{p.title}</td>
                        <td className="org-td-dept">{deptName(p.department_id) || "Unassigned"}</td>
                        <td className="org-td-num">{p.expected_employee_count}</td>
                        <td>
                          <Badge active={p.active} />
                        </td>
                        <td>
                          <button
                            type="button"
                            aria-label={`Edit ${p.title}`}
                            className="org-row-edit org-row-edit-sm"
                            onClick={() => open("position", p)}
                          >
                            <OrgIcon name="edit" className="org-icon-sm" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="org-card-foot org-card-foot-split">
              <span>Showing {visiblePositions.length} positions</span>
              <span>
                {visiblePositions.reduce((sum, p) => sum + (Number(p.expected_employee_count) || 0), 0)} target employees
              </span>
            </div>
          </section>
        </div>
      </div>

      {modal && (
        <OrgDialog
          kind={modal.kind}
          item={modal.item}
          departments={departments}
          employees={employees}
          onClose={() => setModal(null)}
          onSaved={saved}
          saveDepartment={saveDepartment}
          savePosition={savePosition}
        />
      )}
    </main>
  );
}
