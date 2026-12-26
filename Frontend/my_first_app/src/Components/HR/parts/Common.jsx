// Small shared building blocks for the HR module
import React from "react";
import { SearchIcon } from "./Icons";

/** tone: blue | green | amber | gray — plain: no background (used on highlighted rows) */
export function StatusPill({ label, tone = "blue", plain = false }) {
  return (
    <span className={`hr-status hr-status-${tone}${plain ? " hr-status-plain" : ""}`}>
      <span className="hr-status-dot" />
      {label}
    </span>
  );
}

export const contractTone = (status) =>
  status === "running" ? "green" : status === "draft" ? "gray" : "amber";

export function SectionHeader({ eyebrow, title, description, accent = false, actions }) {
  return (
    <div className="hr-section-header">
      <div>
        <p className={`hr-eyebrow${accent ? " hr-eyebrow-accent" : ""}`}>{eyebrow}</p>
        <h2>{title}</h2>
        <p className="hr-section-copy">{description}</p>
      </div>
      {actions && <div className="hr-section-actions">{actions}</div>}
    </div>
  );
}

/** Card with title + search, column headers and footer (Overview tab) */
export function TableCard({ title, search, onSearch, searchPlaceholder, columns, grid, footer, emptyText, children }) {
  return (
    <section className="hr-card hr-table-card">
      <div className="hr-table-card-head">
        <h3>{title}</h3>
        <label className="hr-mini-search">
          <SearchIcon size={14} />
          <input value={search} onChange={(e) => onSearch(e.target.value)} placeholder={searchPlaceholder} />
        </label>
      </div>

      <div className="hr-table-row hr-table-head" style={{ gridTemplateColumns: grid }}>
        {columns.map((c) => (
          <span key={c}>{c}</span>
        ))}
      </div>

      {children}
      {emptyText && <div className="hr-empty">{emptyText}</div>}

      <div className="hr-table-card-foot">
        <span>{footer}</span>
        <span>Live data from Orbit HR</span>
      </div>
    </section>
  );
}

export function LoadingRows({ text = "Loading..." }) {
  return <div className="hr-empty hr-loading">{text}</div>;
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="hr-error-banner" role="alert">
      <span>{message}</span>
      {onRetry && (
        <button type="button" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
