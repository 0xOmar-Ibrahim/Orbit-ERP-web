import React from "react";
import { FiAlertTriangle } from "react-icons/fi";

export default function ConfirmDeleteModal({
  itemType,
  itemName,
  busy,
  onCancel,
  onConfirm,
}) {
  return (
    <div
      className="hr-org-delete-confirm-backdrop"
      onMouseDown={(event) => {
        if (!busy && event.target === event.currentTarget) onCancel();
      }}
    >
      <section
        className="hr-org-delete-confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="hr-org-delete-confirm-title"
        aria-describedby="hr-org-delete-confirm-message"
      >
        <div className="hr-org-delete-confirm-icon" aria-hidden="true">
          <FiAlertTriangle />
        </div>
        <h2 id="hr-org-delete-confirm-title">
          Delete {itemType}?
        </h2>
        <p id="hr-org-delete-confirm-message">
          Are you sure you want to delete <strong>{itemName}</strong>? This
          action cannot be undone.
        </p>
        <div className="hr-org-delete-confirm-actions">
          <button
            type="button"
            className="hr-org-delete-confirm-cancel"
            onClick={onCancel}
            disabled={busy}
            autoFocus
          >
            Cancel
          </button>
          <button
            type="button"
            className="hr-org-delete-confirm-submit"
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? "Deleting..." : "Delete"}
          </button>
        </div>
      </section>
    </div>
  );
}
