import React, { useEffect } from "react";
import { CloseIcon, TrashIcon } from "./Icons";

/**
 * Shared dialog used by every HR form.
 * onDelete (optional) shows a Delete button on the left of the footer.
 */
export default function Modal({
  eyebrow,
  title,
  submitLabel = "Save changes",
  saving = false,
  error,
  onClose,
  onSubmit,
  onDelete,
  children,
}) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose, saving]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!saving) onSubmit();
  };

  return (
    <div className="hr-modal-backdrop" onMouseDown={() => !saving && onClose()}>
      <form
        className="hr-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        noValidate
      >
        <div className="hr-modal-head">
          <div>
            <p className="hr-eyebrow">{eyebrow}</p>
            <h3>{title}</h3>
          </div>
          <button type="button" className="hr-icon-button" aria-label="Close" onClick={onClose} disabled={saving}>
            <CloseIcon size={16} />
          </button>
        </div>

        {error && <div className="hr-form-error">{error}</div>}

        <div className="hr-modal-body">{children}</div>

        <div className="hr-modal-foot">
          {onDelete && (
            <button type="button" className="hr-btn hr-btn-danger" onClick={onDelete} disabled={saving}>
              <TrashIcon size={15} /> Delete
            </button>
          )}
          <span className="hr-spacer" />
          <button type="button" className="hr-btn hr-btn-outline" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="hr-btn hr-btn-primary" disabled={saving}>
            {saving ? "Saving..." : submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
