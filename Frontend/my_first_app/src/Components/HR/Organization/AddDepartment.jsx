import React, { useEffect, useRef, useState } from "react";
import { FiX } from "react-icons/fi";
import ConfirmDeleteModal from "./ConfirmDeleteModal";
import "./Forms.css";

function excludedParentIds(departments, departmentId) {
  if (departmentId == null) return new Set();

  const excluded = new Set([String(departmentId)]);
  let changed = true;

  while (changed) {
    changed = false;
    for (const department of departments) {
      if (
        department.parent_department_id != null &&
        excluded.has(String(department.parent_department_id)) &&
        !excluded.has(String(department.department_id))
      ) {
        excluded.add(String(department.department_id));
        changed = true;
      }
    }
  }

  return excluded;
}

export default function AddDepartment({
  departments,
  managers,
  department,
  onClose,
  onSave,
  onDelete,
}) {
  const editing = Boolean(department);
  const unavailableParentIds = excludedParentIds(
    departments,
    department?.department_id
  );
  const [name, setName] = useState(department?.department_name || "");
  const [parentDepartmentId, setParentDepartmentId] = useState(
    department?.parent_department_id == null
      ? ""
      : String(department.parent_department_id)
  );
  const [managerId, setManagerId] = useState(
    department?.manager_id == null ? "" : String(department.manager_id)
  );
  const [active, setActive] = useState(department?.active ?? true);
  const [description, setDescription] = useState(department?.description || "");
  const [nameError, setNameError] = useState("");
  const [parentDepartmentError, setParentDepartmentError] = useState("");
  const [managerError, setManagerError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const nameInput = useRef(null);
  const busy = saving || deleting;

  useEffect(() => {
    if (!confirmDeleteOpen) nameInput.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !busy) {
        if (confirmDeleteOpen) setConfirmDeleteOpen(false);
        else onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [busy, confirmDeleteOpen, onClose]);

  const submit = async (event) => {
    event.preventDefault();
    const departmentName = name.trim();
    if (!departmentName) {
      setNameError("Department name is required.");
      nameInput.current?.focus();
      return;
    }

    setSaving(true);
    setSaveError("");
    try {
      await onSave({
        ...(editing ? { department_id: department.department_id } : {}),
        department_name: departmentName,
        parent_department_id: parentDepartmentId || null,
        manager_id: managerId || null,
        active,
        description: description.trim(),
      });
    } catch (error) {
      const fields = error.fields || {};
      const nameFieldError = fields.department_name || fields.name;
      const parentFieldError = fields.parent_department;
      const managerFieldError = fields.manager;

      if (nameFieldError) setNameError(nameFieldError);
      if (parentFieldError) setParentDepartmentError(parentFieldError);
      if (managerFieldError) setManagerError(managerFieldError);

      const inlineFieldNames = [
        "department_name",
        "name",
        "parent_department",
        "manager",
      ];
      const otherFieldErrors = Object.entries(fields)
        .filter(([field]) => !inlineFieldNames.includes(field))
        .map(([, message]) => message)
        .join(" ");
      const hasInlineFieldError =
        nameFieldError || parentFieldError || managerFieldError;
      setSaveError(
        otherFieldErrors ||
          (hasInlineFieldError
            ? ""
            : error.message || "Unable to save department.")
      );
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!editing || !onDelete) return;

    setDeleting(true);
    setSaveError("");
    try {
      await onDelete(department.department_id);
    } catch (error) {
      setSaveError(error.message || "Unable to delete department.");
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  };

  return (
    <div
      className="hr-department-modal-backdrop"
      onMouseDown={(event) => {
        if (!busy && event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="hr-department-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="hr-add-department-title"
      >
        <header className="hr-department-modal-header">
          <div>
            <h2 id="hr-add-department-title">
              {editing ? "Edit Department" : "Add Department"}
            </h2>
            <p>
              {editing
                ? "Update your department details."
                : "Create a place for your people to belong."}
            </p>
          </div>
          <button
            type="button"
            className="hr-department-modal-close"
            onClick={onClose}
            aria-label="Close"
            disabled={busy}
          >
            <FiX />
          </button>
        </header>

        <form onSubmit={submit}>
          <div className="hr-department-modal-fields">
            <label className="hr-department-field">
              <span>
                Name <b>*</b>
              </span>
              <input
                ref={nameInput}
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  if (nameError) setNameError("");
                  if (saveError) setSaveError("");
                }}
                disabled={busy}
                placeholder="e.g. Engineering"
                maxLength={100}
                aria-invalid={Boolean(nameError)}
                aria-describedby={
                  nameError ? "hr-department-name-error" : undefined
                }
              />
              {nameError && (
                <small id="hr-department-name-error" role="alert">
                  {nameError}
                </small>
              )}
            </label>

            <label className="hr-department-field">
              <span>Parent department</span>
              <select
                value={parentDepartmentId}
                onChange={(event) => {
                  setParentDepartmentId(event.target.value);
                  setParentDepartmentError("");
                  if (saveError) setSaveError("");
                }}
                disabled={busy}
                aria-invalid={Boolean(parentDepartmentError)}
                aria-describedby={
                  parentDepartmentError
                    ? "hr-department-parent-error"
                    : undefined
                }
              >
                <option value="">No parent (top-level)</option>
                {departments.map((department) => (
                  unavailableParentIds.has(
                    String(department.department_id)
                  ) ? null : (
                  <option
                    key={department.department_id}
                    value={department.department_id}
                  >
                    {department.department_name}
                  </option>
                  )
                ))}
              </select>
              {parentDepartmentError && (
                <small id="hr-department-parent-error" role="alert">
                  {parentDepartmentError}
                </small>
              )}
            </label>

            <label className="hr-department-field">
              <span>Manager</span>
              <select
                value={managerId}
                onChange={(event) => {
                  setManagerId(event.target.value);
                  setManagerError("");
                  if (saveError) setSaveError("");
                }}
                disabled={busy}
                aria-invalid={Boolean(managerError)}
                aria-describedby={
                  managerError ? "hr-department-manager-error" : undefined
                }
              >
                <option value="">No manager assigned</option>
                {managers.map((manager) => (
                  <option key={manager.id} value={manager.id}>
                    {manager.name}
                  </option>
                ))}
              </select>
              {managerError && (
                <small id="hr-department-manager-error" role="alert">
                  {managerError}
                </small>
              )}
            </label>

            <button
              type="button"
              className="hr-department-active"
              role="switch"
              aria-checked={active}
              onClick={() => {
                setActive((current) => !current);
                if (saveError) setSaveError("");
              }}
              disabled={busy}
            >
              <span>
                <strong>Active</strong>
                <small>This department is currently operating.</small>
              </span>
              <i className={active ? "is-active" : ""}>
                <b />
              </i>
            </button>

            <label className="hr-department-field hr-department-description">
              <span className="hr-department-optional-label">
                <span>Description</span>
                <small>Optional</small>
              </span>
              <textarea
                value={description}
                onChange={(event) => {
                  setDescription(event.target.value);
                  if (saveError) setSaveError("");
                }}
                disabled={busy}
                placeholder="A little about this department..."
                rows="3"
              />
            </label>
          </div>

          {saveError && (
            <p className="hr-org-form-error" role="alert">
              {saveError}
            </p>
          )}

          <footer className="hr-department-modal-footer">
            {editing && onDelete ? (
              <button
                type="button"
                className="hr-org-form-button secondary"
                onClick={() => setConfirmDeleteOpen(true)}
                disabled={busy}
                aria-haspopup="dialog"
              >
                Delete
              </button>
            ) : (
              <button
                type="button"
                className="hr-org-form-button secondary"
                onClick={onClose}
                disabled={busy}
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              className="hr-org-form-button primary"
              disabled={busy}
            >
              {saving
                ? "Saving..."
                : editing
                ? "Save Changes"
                : "Save Department"}
            </button>
          </footer>
        </form>
      </section>
      {confirmDeleteOpen && (
        <ConfirmDeleteModal
          itemType="department"
          itemName={department.department_name}
          busy={deleting}
          onCancel={() => setConfirmDeleteOpen(false)}
          onConfirm={remove}
        />
      )}
    </div>
  );
}
