import React from "react";
import { SectionHeader, StatusPill } from "../parts/Common";
import { ChevronRightIcon, PlusIcon } from "../parts/Icons";
import { formatDate, formatMoney, labelFor } from "../hrFormat";

const grid = "2.2fr 1.45fr 1.1fr 0.9fr 0.25fr";

export default function ContractsTab({ contracts, options, onAdd, onOpen }) {
  return (
    <div className="hr-page">
      <SectionHeader
        eyebrow="Employment records"
        title="Contracts"
        description="Review current and previous employment agreements."
        actions={
          <button type="button" className="hr-btn hr-btn-primary" onClick={onAdd}>
            <PlusIcon size={16} /> Add contract
          </button>
        }
      />

      <section className="hr-card hr-data-table">
        <div className="hr-data-row hr-data-head" style={{ gridTemplateColumns: grid }}>
          <span>Contract</span>
          <span>Period</span>
          <span>Annual salary</span>
          <span>Status</span>
          <span />
        </div>

        {contracts.length === 0 && <div className="hr-empty">No contracts yet. Click “Add contract” to create one.</div>}

        {contracts.map((c) => {
          const running = c.status === "running";
          const statusLabel = labelFor(options.contract_statuses, c.status);
          return (
            <div
              key={c.contract_id}
              className={`hr-data-row hr-clickable${running ? " hr-is-highlight" : ""}`}
              style={{ gridTemplateColumns: grid }}
              onClick={() => onOpen(c)}
            >
              <span className="hr-stack">
                <strong>{c.position__title || "No position"}</strong>
                <small>
                  {c.contract_number} · {labelFor(options.contract_types, c.contract_type)}
                </small>
              </span>
              <span className="hr-stack">
                <strong>{formatDate(c.start_date)}</strong>
                <small>{c.end_date ? formatDate(c.end_date) : "No end date"}</small>
              </span>
              <span className="hr-stack">
                <strong>{formatMoney(c.wage)}</strong>
                <small>{c.currency} / year</small>
              </span>
              <span>
                {running ? (
                  <StatusPill tone="blue" label={statusLabel} plain />
                ) : (
                  <StatusPill tone={c.status === "draft" ? "gray" : "amber"} label={statusLabel} />
                )}
              </span>
              <span className="hr-row-end">
                <button
                  type="button"
                  className="hr-row-chevron"
                  aria-label={`Open ${c.contract_number}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpen(c);
                  }}
                >
                  <ChevronRightIcon size={16} />
                </button>
              </span>
            </div>
          );
        })}
      </section>
    </div>
  );
}
