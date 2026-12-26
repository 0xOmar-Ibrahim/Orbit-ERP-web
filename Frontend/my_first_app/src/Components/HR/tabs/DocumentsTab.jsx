import React, { useState } from "react";
import { SectionHeader } from "../parts/Common";
import { DownloadIcon, FileIcon, TrashIcon, UploadIcon } from "../parts/Icons";
import { daysUntil, formatDate, formatDateTime, labelFor } from "../hrFormat";

const grid = "2fr 1fr 1fr 0.9fr 0.45fr";

export default function DocumentsTab({ documents, options, onUpload, onDownload, onDelete }) {
  const [busyId, setBusyId] = useState(null);

  const run = async (id, action) => {
    setBusyId(id);
    try {
      await action();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="hr-page">
      <SectionHeader
        eyebrow="Employee files"
        title="Documents"
        description="Manage contracts, identification, and certifications."
        actions={
          <button type="button" className="hr-btn hr-btn-primary" onClick={onUpload}>
            <UploadIcon size={16} /> Upload document
          </button>
        }
      />

      <section className="hr-card hr-data-table">
        <div className="hr-data-row hr-data-head" style={{ gridTemplateColumns: grid }}>
          <span>Name</span>
          <span>Type</span>
          <span>Expiry date</span>
          <span>Uploaded</span>
          <span />
        </div>

        {documents.length === 0 && <div className="hr-empty">No documents uploaded yet.</div>}

        {documents.map((d) => {
          const days = daysUntil(d.expiry_date);
          const expiring = days !== null && days <= 90;
          return (
            <div key={d.document_id} className="hr-data-row" style={{ gridTemplateColumns: grid }}>
              <span className="hr-cell-with-icon">
                <span className="hr-row-icon hr-row-icon-lg">
                  <FileIcon size={15} />
                </span>
                <strong>{d.document_name}</strong>
              </span>
              <span>
                <span className="hr-chip">{labelFor(options.document_types, d.document_type)}</span>
              </span>
              <span className={`hr-cell-strong${expiring ? " hr-text-amber" : ""}`}>
                {d.expiry_date ? formatDate(d.expiry_date) : "—"}
              </span>
              <span className="hr-cell-strong">{formatDateTime(d.uploaded_at)}</span>
              <span className="hr-row-end">
                <button
                  type="button"
                  className="hr-row-chevron"
                  aria-label={`Download ${d.document_name}`}
                  disabled={busyId === d.document_id}
                  onClick={() => run(d.document_id, () => onDownload(d))}
                >
                  <DownloadIcon size={16} />
                </button>
                <button
                  type="button"
                  className="hr-row-chevron hr-row-danger"
                  aria-label={`Delete ${d.document_name}`}
                  disabled={busyId === d.document_id}
                  onClick={() => run(d.document_id, () => onDelete(d))}
                >
                  <TrashIcon size={15} />
                </button>
              </span>
            </div>
          );
        })}
      </section>
    </div>
  );
}
