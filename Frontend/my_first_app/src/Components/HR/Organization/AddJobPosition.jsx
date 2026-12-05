import React, { useEffect, useRef, useState } from "react";
import { FiMinus, FiPlus, FiX } from "react-icons/fi";
import ConfirmDeleteModal from "./ConfirmDeleteModal";
import "./Forms.css";

export default function AddJobPosition({
  departments,
  position,
  onClose,
  onSave,
  onDelete,
}) {
  const editing = Boolean(position);
  const [title, setTitle] = useState(position?.title || "");
  const [departmentId, setDepartmentId] = useState(
    position?.department_id == null ? "" : String(position.department_id)
  );
  const [expectedEmployeeCount, setExpectedEmployeeCount] = useState(
    Math.max(1, Number(position?.expected_employee_count) || 1)
  );
  const [active, setActive] = useState(position?.active ?? true);
  const [description, setDescription] = useState(position?.description || "");
  const [errors, setErrors] = useState({});
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const titleInput = useRef(null);
  const busy = saving || deleting;

  useEffect(() => {
    if (!confirmDeleteOpen) titleInput.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !busy) {
        if (confirmDeleteOpen) setConfirmDeleteOpen(false);
        else onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [busy, confirmDeleteOpen, onClose]);

  const changeCount = (amount) => {
    setExpectedEmployeeCount((current) =>
      Math.max(1, (Number(current) || 1) + amount)
    );
  };

  const submit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!title.trim()) nextErrors.title = "Job title is required.";
    if (!departmentId) nextErrors.department = "Select a department.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSaving(true);
    setSaveError("");
    try {
      await onSave({
        ...(editing ? { position_id: position.position_id } : {}),
        title: title.trim(),
        department_id: departmentId,
        expected_employee_count: Number(expectedEmployeeCount) || 1,
        active,
        description: description.trim(),
      });
    } catch (error) {
      const fieldError = error.fields?.title;
      if (fieldError) {
        setErrors((current) => ({ ...current, title: fieldError }));
      }
      setSaveError(error.message || "Unable to save job position.");
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!editing || !onDelete) return;

    setDeleting(true);
    setSaveError("");
    try {
      await onDelete(position.position_id);
    } catch (error) {
      setSaveError(error.message || "Unable to delete job position.");
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  };

  return (
    <div
      className="hr-position-modal-backdrop"
      onMouseDown={(event) => {
        if (!busy && event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="hr-position-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="hr-add-position-title"
      >
        <header className="hr-position-modal-header">
          <div>
            <h2 id="hr-add-position-title">
              {editing ? "Edit Job Position" : "Add Job Position"}
            </h2>
            <p>Define a role within your organization.</p>
          </div>
          <button
            type="button"
            className="hr-position-modal-close"
            onClick={onClose}
            aria-label="Close"
            disabled={busy}
          >
            <FiX />
          </button>
        </header>

        <form onSubmit={submit}>
          <div className="hr-position-modal-fields">
            <label className="hr-position-field">
              <span>
                Title <b>*</b>
              </span>
              <input
                ref={titleInput}
                value={title}
                onChange={(event) => {
                  setTitle(event.target.value);
                  if (errors.title) {
                    setErrors((current) => ({ ...current, title: "" }));
                  }
                  if (saveError) setSaveError("");
                }}
                disabled={busy}
                placeholder="e.g. Senior Developer"
                aria-invalid={Boolean(errors.title)}
                aria-describedby={
                  errors.title ? "hr-position-title-error" : undefined
                }
              />
              {errors.title && (
                <small id="hr-position-title-error" role="alert">
                  {errors.title}
                </small>
              )}
            </label>

            <label className="hr-position-field">
              <span>
                Department <b>*</b>
              </span>
              <select
                value={departmentId}
                onChange={(event) => {
                  setDepartmentId(event.target.value);
                  if (errors.department) {
                    setErrors((current) => ({ ...current, department: "" }));
                  }
                  if (saveError) setSaveError("");
                }}
                disabled={busy}
                aria-invalid={Boolean(errors.department)}
                aria-describedby={
                  errors.department ? "hr-position-department-error" : undefined
                }
              >
                <option value="">Select a department</option>
                {departments.map((department) => (
                  <option
                    key={department.department_id}
                    value={department.department_id}
                  >
                    {department.department_name}
                  </option>
                ))}
              </select>
              {errors.department && (
                <small id="hr-position-department-error" role="alert">
                  {errors.department}
                </small>
              )}
            </label>

            <div className="hr-position-field">
              <span>Expected employee count</span>
              <div className="hr-position-count-control">
                <button
                  type="button"
                  aria-label="Decrease expected employee count"
                  onClick={() => changeCount(-1)}
                  disabled={busy || expectedEmployeeCount <= 1}
                >
                  <FiMinus />
                </button>
                <input
                  type="number"
                  min="1"
                  value={expectedEmployeeCount}
                  onChange={(event) =>
                    {
                      setExpectedEmployeeCount(
                        Math.max(1, Number(event.target.value) || 1)
                      );
                      if (saveError) setSaveError("");
                    }
                  }
                  aria-label="Expected employee count"
                  disabled={busy}
                />
                <button
                  type="button"
                  aria-label="Increase expected employee count"
                  onClick={() => changeCount(1)}
                  disabled={busy}
                >
                  <FiPlus />
                </button>
              </div>
              <small>The number of employees planned for this position.</small>
            </div>

            <button
              type="button"
              className="hr-position-active"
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
                <small>This position is available in your organization.</small>
              </span>
              <i className={active ? "is-active" : ""}>
                <b />
              </i>
            </button>

            <label className="hr-position-field hr-position-description">
              <span className="hr-position-optional-label">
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
                placeholder="Responsibilities and purpose of this role..."
                rows="3"
              />
            </label>
          </div>

          {saveError && (
            <p className="hr-org-form-error" role="alert">
              {saveError}
            </p>
          )}

          <footer className="hr-position-modal-footer">
            {editing && onDelete ? (
              <button
                type="button"
                className="hr-position-form-button secondary"
                onClick={() => setConfirmDeleteOpen(true)}
                disabled={busy}
                aria-haspopup="dialog"
              >
                Delete
              </button>
            ) : (
              <button
                type="button"
                className="hr-position-form-button secondary"
                onClick={onClose}
                disabled={busy}
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              className="hr-position-form-button primary"
              disabled={busy}
            >
              {saving
                ? "Saving..."
                : editing
                ? "Save Changes"
                : "Save Position"}
            </button>
          </footer>
        </form>
      </section>
      {confirmDeleteOpen && (
        <ConfirmDeleteModal
          itemType="job position"
          itemName={position.title}
          busy={deleting}
          onCancel={() => setConfirmDeleteOpen(false)}
          onConfirm={remove}
        />
      )}
    </div>
  );
}
