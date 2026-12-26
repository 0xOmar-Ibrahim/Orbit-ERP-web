import React, { useEffect, useMemo, useState } from "react";
import { SectionHeader, StatusPill, LoadingRows, ErrorBanner } from "../parts/Common";
import { CalendarIcon, ChevronDownIcon, PlusIcon } from "../parts/Icons";
import { formatDayLabel, formatMinutes, formatTime, labelFor } from "../hrFormat";

const grid = "1.7fr 1fr 1fr 1.2fr 1.2fr 2.4fr";
const PRESENT_STATUSES = ["present", "late", "half_day"];

const toneFor = (status) =>
  status === "late" || status === "half_day" ? "amber" : status === "absent" ? "gray" : "blue";

export default function AttendanceTab({ records, loading, error, onRetry, months, month, onMonthChange, options, onAdd, onOpen }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const close = () => setOpen(false);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [open]);

  const summary = useMemo(() => {
    const worked = records.reduce((sum, r) => sum + (Number(r.worked_minutes) || 0), 0);
    const overtime = records.reduce((sum, r) => sum + (Number(r.overtime_minutes) || 0), 0);
    const present = records.filter((r) => PRESENT_STATUSES.includes(r.status)).length;
    const checkIns = records
      .filter((r) => r.check_in)
      .map((r) => {
        const d = new Date(r.check_in);
        return d.getHours() * 60 + d.getMinutes();
      });
    const avg = checkIns.length ? Math.round(checkIns.reduce((a, b) => a + b, 0) / checkIns.length) : null;
    return [
      { label: "Total worked", value: formatMinutes(worked) },
      { label: "Overtime", value: formatMinutes(overtime) },
      { label: "Days present", value: `${present} / ${records.length}` },
      {
        label: "Average check-in",
        value: avg === null ? "—" : `${String(Math.floor(avg / 60)).padStart(2, "0")}:${String(avg % 60).padStart(2, "0")}`,
      },
    ];
  }, [records]);

  const current = months.find((m) => m.key === month) || months[0];

  return (
    <div className="hr-page">
      <SectionHeader
        eyebrow="Time & attendance"
        title="Attendance"
        description={`Daily work log for ${current.label}.`}
        actions={
          <>
            <div className="hr-menu-anchor">
              <button
                type="button"
                className="hr-btn hr-btn-ghost"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(!open);
                }}
              >
                <CalendarIcon size={16} /> {current.label} <ChevronDownIcon size={15} />
              </button>
              {open && (
                <div className="hr-menu hr-menu-scroll" onClick={(e) => e.stopPropagation()}>
                  {months.map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      className={m.key === current.key ? "selected" : ""}
                      onClick={() => {
                        onMonthChange(m.key);
                        setOpen(false);
                      }}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button type="button" className="hr-btn hr-btn-primary" onClick={onAdd}>
              <PlusIcon size={16} /> Add attendance
            </button>
          </>
        }
      />

      <ErrorBanner message={error} onRetry={onRetry} />

      <section className="hr-summary-strip">
        {summary.map((s) => (
          <div key={s.label} className="hr-summary-item">
            <span>{s.label}</span>
            <strong>{s.value}</strong>
          </div>
        ))}
      </section>

      <section className="hr-card hr-data-table">
        <div className="hr-data-row hr-data-head" style={{ gridTemplateColumns: grid }}>
          <span>Date</span>
          <span>Check in</span>
          <span>Check out</span>
          <span>Worked</span>
          <span>Status</span>
          <span>Notes</span>
        </div>

        {loading && <LoadingRows text="Loading attendance..." />}
        {!loading && records.length === 0 && <div className="hr-empty">No attendance records for {current.label}.</div>}

        {!loading &&
          records.map((r) => (
            <div
              key={r.attendance_id}
              className="hr-data-row hr-clickable"
              style={{ gridTemplateColumns: grid }}
              onClick={() => onOpen(r)}
              title="Click to edit"
            >
              <strong>{formatDayLabel(r.attendance_date)}</strong>
              <strong>{formatTime(r.check_in)}</strong>
              <strong>{formatTime(r.check_out)}</strong>
              <strong>{r.check_in && r.check_out ? formatMinutes(r.worked_minutes) : "—"}</strong>
              <span>
                <StatusPill tone={toneFor(r.status)} label={labelFor(options.attendance_statuses, r.status)} />
              </span>
              <strong className="hr-attendance-note">{r.notes || "—"}</strong>
            </div>
          ))}
      </section>
    </div>
  );
}
