import React, { useEffect, useRef, useState } from "react";
import OrgIcon from "./OrgIcon";
import OrgSearchSelect from "./OrgSearchSelect";

// The backend requires expected_employee_count >= 1
const MIN_COUNT = 1;

const FIELD_FOR = {
  department_name: "name",
  title: "name",
  department: "department",
  expected_employee_count: "count",
  parent_department: "parent",
  manager: "manager",
};

/** Turns an API error into field errors the dialog can show */
function apiErrors(err) {
  const out = {};
  Object.entries(err.fields || {}).forEach(([key, msg]) => {
    if (FIELD_FOR[key]) out[FIELD_FOR[key]] = msg;
  });
  if (!Object.keys(out).length) out.save = err.message || "Could not save. Please try again.";
  return out;
}

/** True when d is the edited department or sits somewhere under it */
function isSelfOrChild(d, editingId, departments) {
  const byId = new Map(departments.map((x) => [x.department_id, x]));
  const seen = new Set();
  let current = d;
  while (current) {
    if (current.department_id === editingId || seen.has(current.department_id)) return true;
    seen.add(current.department_id);
    current = byId.get(current.parent_department_id);
  }
  return false;
}

/**
 * Add / edit dialog for a department or a job position.
 * kind: "department" | "position"; item: existing record or null.
 */
export default function OrgDialog({ kind, item, departments, employees, onClose, onSaved, saveDepartment, savePosition }) {
  const isDepartment = kind === "department";
  const editing = Boolean(item);
  const editingId = editing ? (isDepartment ? item.department_id : item.position_id) : null;

  const [form, setForm] = useState(() => ({
    name: item ? (isDepartment ? item.department_name : item.title) || "" : "",
    description: item?.description || "",
    parent: item?.parent_department_id ? String(item.parent_department_id) : "",
    manager: item?.manager_id ? String(item.manager_id) : "",
    department: item?.department_id && !isDepartment ? String(item.department_id) : "",
    count: item?.expected_employee_count ?? MIN_COUNT,
    active: item?.active ?? true,
  }));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const dialog = useRef(null);

  // Focus the first field when the dialog opens, and give focus back when it closes
  useEffect(() => {
    const prior = document.activeElement;
    dialog.current?.querySelector("input")?.focus();
    return () => prior?.focus?.();
  }, []);

  const update = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "", save: "" }));
  };

  const save = async (e) => {
    e.preventDefault();
    const next = {};
    if (!form.name.trim()) next.name = `${isDepartment ? "Name" : "Title"} is required.`;
    if (!isDepartment && !form.department) next.department = "Choose a department.";
    if (!isDepartment && (!Number.isFinite(form.count) || form.count < MIN_COUNT)) next.count = "Enter a number of 1 or more.";
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      if (isDepartment) {
        await saveDepartment(
          {
            department_name: form.name.trim(),
            description: form.description,
            parent_department: form.parent ? Number(form.parent) : null,
            manager: form.manager ? Number(form.manager) : null,
            active: form.active,
          },
          editingId
        );
      } else {
        await savePosition(
          {
            title: form.name.trim(),
            department: Number(form.department),
            description: form.description,
            expected_employee_count: form.count,
            active: form.active,
          },
          editingId
        );
      }
      onSaved(`${isDepartment ? "Department" : "Job position"} ${editing ? "updated" : "added"}.`);
    } catch (err) {
      setErrors(apiErrors(err));
      setSaving(false);
    }
  };

  // Parent choices: never the department itself or one of its own children (no loops)
  const parentOptions = [
    { value: "", label: "No parent (top-level)" },
    ...departments
      .filter((d) => !isSelfOrChild(d, editingId, departments))
      .map((d) => ({ value: String(d.department_id), label: d.department_name })),
  ];

  const managerOptions = [
    { value: "", label: "No manager assigned" },
    ...employees.map((emp) => ({
      value: String(emp.employee_id),
      label: `${emp.first_name || ""} ${emp.last_name || ""}`.trim() || emp.employee_code || `Employee ${emp.employee_id}`,
    })),
  ];

  const description = (
    <div>
      <label htmlFor="org-description" className="org-label org-label-split">
        Description <span className="org-optional">Optional</span>
      </label>
      <textarea
        id="org-description"
        rows={3}
        value={form.description}
        onChange={(e) => update("description", e.target.value)}
        className="org-input org-textarea"
        placeholder={isDepartment ? "A little about this department…" : "Responsibilities and purpose of this role…"}
      />
    </div>
  );

  return (
    <div className="org-overlay" onMouseDown={(e) => e.target === e.currentTarget && !saving && onClose()}>
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="org-dialog-title"
        className="org-dialog"
        onKeyDown={(e) => {
          if (e.key === "Escape" && !saving) onClose();
          if (e.key === "Tab") {
            const nodes = dialog.current?.querySelectorAll('button:not([disabled]), input, textarea, select, [tabindex="0"]');
            if (!nodes?.length) return;
            const first = nodes[0];
            const last = nodes[nodes.length - 1];
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first.focus();
            }
          }
        }}
      >
        <div className="org-dialog-head">
          <div>
            <h2 id="org-dialog-title">
              {editing ? "Edit" : "Add"} {isDepartment ? "department" : "job position"}
            </h2>
            <p>{isDepartment ? "Create a place for your people to belong." : "Define a role within your organization."}</p>
          </div>
          <button type="button" aria-label="Close dialog" onClick={onClose} className="org-dialog-close" disabled={saving}>
            <OrgIcon name="close" />
          </button>
        </div>

        <form onSubmit={save} noValidate>
          <div className="org-dialog-body">
            <p className="org-required-note">Fields marked with * are required.</p>

            <div>
              <label htmlFor="org-name" className="org-label">
                {isDepartment ? "Name" : "Title"} <span className="org-star">*</span>
              </label>
              <input
                id="org-name"
                required
                aria-invalid={!!errors.name}
                aria-describedby={errors.name ? "org-name-error" : undefined}
                value={form.name}
                onChange={(e) => update("name", e.target.value)}
                placeholder={isDepartment ? "e.g. Engineering" : "e.g. Senior Developer"}
                className="org-input"
              />
              {errors.name && (
                <p id="org-name-error" className="org-error">
                  <OrgIcon name="alert" className="org-icon-sm" />
                  {errors.name}
                </p>
              )}
            </div>

            {!isDepartment && (
              <OrgSearchSelect
                label="Department *"
                value={form.department}
                onChange={(v) => update("department", v)}
                options={departments.map((d) => ({ value: String(d.department_id), label: d.department_name }))}
                placeholder="Select a department"
                error={errors.department}
              />
            )}

            {editing && description}

            {isDepartment ? (
              <>
                <OrgSearchSelect
                  label="Parent department"
                  value={form.parent}
                  onChange={(v) => update("parent", v)}
                  options={parentOptions}
                  placeholder="No parent (top-level)"
                  error={errors.parent}
                />
                <OrgSearchSelect
                  label="Manager"
                  value={form.manager}
                  onChange={(v) => update("manager", v)}
                  options={managerOptions}
                  placeholder="Search employees"
                  error={errors.manager}
                />
              </>
            ) : (
              <div>
                <label htmlFor="org-count" className="org-label">
                  Expected employee count
                </label>
                <div className="org-stepper">
                  <button
                    type="button"
                    aria-label="Decrease expected count"
                    disabled={form.count <= MIN_COUNT}
                    onClick={() => update("count", Math.max(MIN_COUNT, form.count - 1))}
                    className="org-btn org-btn-secondary org-step"
                  >
                    −
                  </button>
                  <input
                    id="org-count"
                    type="number"
                    min={MIN_COUNT}
                    step="1"
                    value={form.count}
                    onChange={(e) => update("count", Math.max(0, Math.floor(Number(e.target.value))))}
                    className="org-input org-count"
                  />
                  <button
                    type="button"
                    aria-label="Increase expected count"
                    onClick={() => update("count", form.count + 1)}
                    className="org-btn org-btn-secondary org-step"
                  >
                    <OrgIcon name="plus" />
                  </button>
                </div>
                <p className="org-help">The number of employees planned for this position.</p>
                {errors.count && <p className="org-error org-error-plain">{errors.count}</p>}
              </div>
            )}

            <div className="org-active-box">
              <div>
                <p className="org-active-title">Active</p>
                <p className="org-active-copy">
                  {isDepartment ? "This department is currently operating." : "This position is available in your organization."}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={form.active}
                aria-label="Active"
                onClick={() => update("active", !form.active)}
                className="org-switch-btn"
              >
                <span className={`org-switch ${form.active ? "on" : ""}`}>
                  <span />
                </span>
              </button>
            </div>

            {!editing && description}

            {errors.save && (
              <p role="alert" className="org-save-error">
                {errors.save}
              </p>
            )}
          </div>

          <div className="org-dialog-foot">
            <button type="button" className="org-btn org-btn-secondary" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="org-btn org-btn-primary" disabled={saving}>
              {editing ? "Save changes" : isDepartment ? "Save department" : "Save position"}
              <OrgIcon name="arrow" className="org-icon-sm" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
