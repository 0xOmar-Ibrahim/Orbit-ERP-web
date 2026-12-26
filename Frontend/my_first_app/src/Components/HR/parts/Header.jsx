import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDownIcon, RefreshIcon, SearchIcon } from "./Icons";
import { StatusPill } from "./Common";
import { fullName, initials, labelFor } from "../hrFormat";

export const TABS = ["Overview", "Contracts", "Documents", "History", "Skills", "Attendance"];

/** Top bar: searchable employee picker (⌘K / Ctrl+K focuses it) */
export function EmployeeBar({ employees, selectedId, onSelect, loading }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const inputRef = useRef(null);
  const wrapRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    const onClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
    };
  }, []);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return employees
      .filter((e) => !q || `${e.first_name} ${e.last_name} ${e.employee_code}`.toLowerCase().includes(q))
      .slice(0, 30);
  }, [employees, query]);

  const selected = employees.find((e) => String(e.employee_id) === String(selectedId));

  const pick = (employee) => {
    onSelect(employee.employee_id);
    setQuery("");
    setOpen(false);
    inputRef.current?.blur();
  };

  return (
    <header className="hr-topbar">
      <div className="hr-picker" ref={wrapRef}>
        <label className="hr-global-search">
          <SearchIcon size={16} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            placeholder={loading ? "Loading employees..." : "Search employee records"}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && matches[0]) {
                e.preventDefault();
                pick(matches[0]);
              }
              if (e.key === "Escape") setOpen(false);
            }}
          />
          <kbd>⌘ K</kbd>
        </label>

        {open && (
          <div className="hr-picker-menu">
            {matches.length === 0 && <div className="hr-picker-empty">No employees found</div>}
            {matches.map((e) => (
              <button
                key={e.employee_id}
                type="button"
                className={String(e.employee_id) === String(selectedId) ? "selected" : ""}
                onClick={() => pick(e)}
              >
                <span className="hr-avatar-xs">{initials(e.first_name, e.last_name)}</span>
                <span>
                  <strong>{fullName(e.first_name, e.last_name)}</strong>
                  <small>{e.employee_code}</small>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {selected && (
        <div className="hr-user-chip">
          <span className="hr-avatar-sm">{initials(selected.first_name, selected.last_name)}</span>
          <span className="hr-user-meta">
            <strong>{fullName(selected.first_name, selected.last_name)}</strong>
            <small>Viewing record</small>
          </span>
        </div>
      )}
    </header>
  );
}

export function ProfileHeader({ profile, runningContract, onRefresh, onAddContract }) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const close = () => setMenuOpen(false);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [menuOpen]);

  if (!profile) return null;

  const roleLine = [profile.position__title, profile.department__department_name].filter(Boolean);

  return (
    <section className="hr-profile-header">
      <div className="hr-profile-avatar">
        {initials(profile.first_name, profile.last_name)}
        {profile.employment_status === "active" && <span className="hr-online-dot" />}
      </div>

      <div className="hr-profile-info">
        <div className="hr-profile-name-row">
          <h1>{fullName(profile.first_name, profile.last_name)}</h1>
          {runningContract ? (
            <StatusPill tone="blue" label="Contract running" />
          ) : (
            <StatusPill tone="amber" label="No running contract" />
          )}
        </div>
        <p className="hr-profile-role">
          {roleLine.length ? (
            roleLine.map((part, i) => (
              <React.Fragment key={part}>
                {i > 0 && <span className="hr-sep">·</span>}
                {part}
              </React.Fragment>
            ))
          ) : (
            <span className="hr-muted">No position assigned</span>
          )}
        </p>
        <span className="hr-profile-meta">
          {[profile.work_email, profile.employee_code, labelFor(null, profile.employment_type)].filter(Boolean).join(" · ")}
        </span>
      </div>

      <div className="hr-profile-actions">
        <div className="hr-menu-anchor">
          <button
            type="button"
            className="hr-btn hr-btn-outline"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen(!menuOpen);
            }}
          >
            More actions <ChevronDownIcon size={15} />
          </button>
          {menuOpen && (
            <div className="hr-menu" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onRefresh();
                }}
              >
                <RefreshIcon size={14} /> Refresh data
              </button>
              {profile.work_email && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(profile.work_email);
                    setMenuOpen(false);
                  }}
                >
                  Copy work email
                </button>
              )}
            </div>
          )}
        </div>
        <button type="button" className="hr-btn hr-btn-primary" onClick={onAddContract}>
          New contract
        </button>
      </div>
    </section>
  );
}

export function Tabs({ active, onChange }) {
  return (
    <nav className="hr-tabs" role="tablist">
      {TABS.map((tab) => (
        <button
          key={tab}
          type="button"
          role="tab"
          aria-selected={active === tab}
          className={active === tab ? "active" : ""}
          onClick={() => onChange(tab)}
        >
          {tab}
        </button>
      ))}
    </nav>
  );
}
