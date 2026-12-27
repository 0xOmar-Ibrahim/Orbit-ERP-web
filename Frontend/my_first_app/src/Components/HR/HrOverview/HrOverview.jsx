import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { hrRequest } from "../shared/hrRequest";
import "./HrOverview.css";

const SEGMENT_COLORS = ["#2563eb", "#60a5fa", "#64748b", "#e2e8f0", "#ef4444"];

function formatAsOfDate(isoDate) {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatMonthShort(monthKey) {
  if (!monthKey) return "";
  const [y, m] = monthKey.split("-").map(Number);
  if (!y || !m) return monthKey;
  return new Date(y, m - 1, 1).toLocaleDateString("en-US", { month: "short" });
}

function formatMonthLong(monthKey) {
  if (!monthKey) return "";
  const [y, m] = monthKey.split("-").map(Number);
  if (!y || !m) return monthKey;
  return new Date(y, m - 1, 1).toLocaleDateString("en-US", { month: "long" });
}

function formatDayShort(isoDate) {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "short" });
}

function formatMillions(amount) {
  const num = Number(amount || 0);
  if (num >= 1_000_000) return (num / 1_000_000).toFixed(2);
  if (num >= 1_000) return (num / 1_000_000).toFixed(2);
  return (num / 1_000_000).toFixed(2);
}

function Sparkline({ values = [], color = "#60a5fa" }) {
  const nums = values
    .map((v) => (v === null || v === undefined ? null : Number(v)))
    .filter((v) => v !== null && Number.isFinite(v));

  if (nums.length < 2) {
    return (
      <svg className="hr-ov-spark" viewBox="0 0 80 28" aria-hidden="true">
        <line x1="2" y1="18" x2="78" y2="18" stroke={color} strokeWidth="2" strokeLinecap="round" opacity="0.5" />
      </svg>
    );
  }

  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const span = max - min || 1;
  const pts = nums
    .map((v, i) => {
      const x = 2 + (i / (nums.length - 1)) * 76;
      const y = 24 - ((v - min) / span) * 20;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg className="hr-ov-spark" viewBox="0 0 80 28" aria-hidden="true">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

function StackedMixRow({ title, items = [], total = 0 }) {
  const safeTotal = total || items.reduce((s, x) => s + Number(x.count || 0), 0) || 1;
  return (
    <div className="hr-ov-mix-group">
      <div className="hr-ov-mix-title">{title}</div>
      <div className="hr-ov-mix-bar">
        {items.map((item, idx) => {
          const pct = (Number(item.count || 0) / safeTotal) * 100;
          if (pct <= 0) return null;
          const color =
            item.key === "suspended"
              ? "#ef4444"
              : SEGMENT_COLORS[idx % SEGMENT_COLORS.length];
          return (
            <span
              key={item.key ?? item.label ?? idx}
              style={{ width: `${pct}%`, background: color }}
              title={`${item.label}: ${item.count}`}
            />
          );
        })}
      </div>
      <div className="hr-ov-mix-legend">
        {items.map((item, idx) => {
          const color =
            item.key === "suspended"
              ? "#ef4444"
              : SEGMENT_COLORS[idx % SEGMENT_COLORS.length];
          return (
            <span key={item.key ?? item.label ?? idx} className="hr-ov-mix-item">
              <span className="dot" style={{ background: color }} />
              <span className="lbl">{item.label}</span>
              <strong>{item.count}</strong>
            </span>
          );
        })}
      </div>
    </div>
  );
}

const HrOverview = () => {
  const navigate = useNavigate();
  const [range, setRange] = useState(12);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await hrRequest("dashboard/", {
        query: { range, days: 6, currency: "EGP" },
      });
      setData(res);
    } catch (err) {
      setError(err?.message || "Failed to load HR analytics.");
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleExportReport = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `hr-analytics-${data.as_of || "report"}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const kpis = data?.kpis || {};
  const hc = kpis.headcount || {};
  const attKpi = kpis.attendance || {};
  const turnKpi = kpis.turnover || {};
  const payKpi = kpis.payroll || {};

  const hiresExits = data?.hires_exits || {
    months: [],
    hires: [],
    exits: [],
    totals: { hires: 0, exits: 0, net: 0 },
  };
  const maxHiresExits = Math.max(
    1,
    ...(hiresExits.hires || []),
    ...(hiresExits.exits || [])
  );

  const mix = data?.workforce_mix || {
    total: 0,
    employment_type: [],
    gender: [],
    status: [],
    branch: [],
  };

  const depts = data?.headcount_by_department || { total: 0, items: [] };
  const maxDept = Math.max(1, ...(depts.items || []).map((d) => d.count || 0));

  const payTrend = data?.payroll_trend || {
    currency: "EGP",
    months: [],
    totals: [],
    current: { total: "0" },
  };

  const pipeline = data?.hiring_pipeline || {
    open_jobs: 0,
    open_positions: 0,
    candidates: 0,
    stages: [],
  };
  const maxStage = Math.max(
    1,
    ...(pipeline.stages || []).map((s) => s.count || 0)
  );
  const hiredStageCount =
    (pipeline.stages || []).find((s) => s.key === "hired")?.count || 0;

  const attendance = data?.attendance || {
    total_employees: 0,
    checked_in: 0,
    breakdown: { present: 0, late: 0, on_leave: 0, absent: 0 },
    daily: [],
  };

  const attention = data?.attention || {
    registration_requests_pending: 0,
    documents_expiring: 0,
    contracts_ending: 0,
    appraisals_in_progress: 0,
    payroll_drafts: 0,
    total: 0,
  };

  const payrollTrendPoints = useMemo(() => {
    const vals = (payTrend.totals || []).map((v) => Number(v || 0));
    if (vals.length < 2) return null;
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = max - min || 1;
    const coords = vals.map((v, i) => {
      const x = 10 + (i / (vals.length - 1)) * 280;
      const y = 96 - ((v - min) / span) * 76;
      return { x, y };
    });
    const linePts = coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const areaPts = `10,104 ${linePts} 290,104`;
    const last = coords[coords.length - 1];
    return { linePts, areaPts, last };
  }, [payTrend.totals]);

  const payrollDeltaPct = useMemo(() => {
    const vals = (payTrend.totals || []).map((v) => Number(v || 0));
    if (vals.length < 2 || vals[0] <= 0) return payKpi.delta_pct;
    return Number((((vals[vals.length - 1] - vals[0]) / vals[0]) * 100).toFixed(1));
  }, [payTrend.totals, payKpi.delta_pct]);

  const donutSegments = useMemo(() => {
    const b = attendance.breakdown || {};
    const items = [
      { key: "present", label: "Present", count: b.present || 0, color: "#2563eb" },
      { key: "late", label: "Late", count: b.late || 0, color: "#60a5fa" },
      { key: "on_leave", label: "On leave", count: b.on_leave || 0, color: "#64748b" },
      { key: "absent", label: "Absent", count: b.absent || 0, color: "#ef4444" },
    ];
    const sum = items.reduce((s, i) => s + i.count, 0);
    const radius = 52;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    return {
      items,
      sum,
      circumference,
      arcs: items.map((item) => {
        const len = sum > 0 ? (item.count / sum) * circumference : 0;
        const arc = { ...item, len, offset };
        offset += len;
        return arc;
      }),
    };
  }, [attendance.breakdown]);

  const dailyAttendance = attendance.daily || [];
  const maxDailyRate = Math.max(
    1,
    ...dailyAttendance.map((d) => Number(d.rate || d.checked_in || 0))
  );

  const payrollStatusText = useMemo(() => {
    const statuses = payKpi.statuses || [];
    if (statuses.includes("draft")) return "Draft, not yet approved";
    if (statuses.includes("approved")) return "Approved";
    if (statuses.includes("paid")) return "Paid";
    return "No payroll run yet";
  }, [payKpi.statuses]);

  const attentionRows = [
    {
      key: "reg",
      title: "Registration requests pending",
      subtitle: "Waiting for HR review",
      count: attention.registration_requests_pending || 0,
      tone: "amber",
      to: "/hr",
      icon: (
        <svg viewBox="0 0 24 24">
          <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="8.5" cy="7" r="4" />
          <path d="M20 8v6M23 11h-6" />
        </svg>
      ),
    },
    {
      key: "docs",
      title: "Documents expiring in 30 days",
      subtitle: "Passports and work permits",
      count: attention.documents_expiring || 0,
      tone: "amber",
      to: "/hr",
      icon: (
        <svg viewBox="0 0 24 24">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
        </svg>
      ),
    },
    {
      key: "contracts",
      title: "Contracts ending soon",
      subtitle: "Fixed-term, end within 45 days",
      count: attention.contracts_ending || 0,
      tone: "blue",
      to: "/hr",
      icon: (
        <svg viewBox="0 0 24 24">
          <rect x="4" y="3" width="16" height="18" rx="2" />
          <path d="M8 8h8M8 12h8M8 16h5" />
        </svg>
      ),
    },
    {
      key: "appraisals",
      title: "Appraisals in progress",
      subtitle: "Active review cycle",
      count: attention.appraisals_in_progress || 0,
      tone: "blue",
      to: "/hr/payroll",
      icon: (
        <svg viewBox="0 0 24 24">
          <polygon points="12 3 14.9 8.9 21.4 9.8 16.7 14.4 17.8 20.9 12 17.8 6.2 20.9 7.3 14.4 2.6 9.8 9.1 8.9 12 3" />
        </svg>
      ),
    },
    {
      key: "payroll",
      title: "Payroll drafts to approve",
      subtitle: formatMonthLong(payKpi.month) || "Current period",
      count: attention.payroll_drafts || 0,
      tone: "blue",
      to: "/hr/payroll",
      icon: (
        <svg viewBox="0 0 24 24">
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <path d="M16 12h5v3h-5a1.5 1.5 0 0 1 0-3z" />
        </svg>
      ),
    },
  ];

  return (
    <div className="hr-ov-page">
      <header className="hr-ov-header">
        <div>
          <h1>HR analytics</h1>
          <p>
            {data?.as_of ? formatAsOfDate(data.as_of) : "Loading..."} &middot; All
            branches
          </p>
        </div>

        <div className="hr-ov-controls">
          <div className="hr-ov-range-toggle" role="group" aria-label="Time range">
            <button
              type="button"
              className={range === 6 ? "active" : ""}
              onClick={() => setRange(6)}
            >
              6 months
            </button>
            <button
              type="button"
              className={range === 12 ? "active" : ""}
              onClick={() => setRange(12)}
            >
              12 months
            </button>
          </div>

          <button
            type="button"
            className="hr-ov-export-btn"
            onClick={handleExportReport}
            disabled={!data}
          >
            Export report
          </button>
        </div>
      </header>

      {error && (
        <div className="hr-ov-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={loadDashboard}>
            Retry
          </button>
        </div>
      )}

      {loading && !data ? (
        <div className="hr-ov-loading">Loading HR analytics...</div>
      ) : (
        <>
          <section className="hr-ov-kpi-grid" aria-label="Key performance indicators">
            <div className="hr-ov-card hr-ov-kpi">
              <div className="hr-ov-kpi-top">
                <span>Headcount</span>
                <span className="hr-ov-pill green">
                  {hc.delta_month >= 0 ? `+${hc.delta_month ?? 0}` : hc.delta_month}{" "}
                  this month
                </span>
              </div>
              <div className="hr-ov-kpi-main">
                <div>
                  <div className="hr-ov-kpi-value">{hc.value ?? 0}</div>
                  <div className="hr-ov-kpi-sub">Active employees</div>
                </div>
                <Sparkline values={hc.series} color="#60a5fa" />
              </div>
            </div>

            <div className="hr-ov-card hr-ov-kpi">
              <div className="hr-ov-kpi-top">
                <span>Attendance today</span>
                {attKpi.delta_pts !== null && attKpi.delta_pts !== undefined && (
                  <span
                    className={`hr-ov-pill ${
                      attKpi.delta_pts >= 0 ? "green" : "red"
                    }`}
                  >
                    {attKpi.delta_pts >= 0 ? `+${attKpi.delta_pts}` : attKpi.delta_pts}{" "}
                    pts
                  </span>
                )}
              </div>
              <div className="hr-ov-kpi-main">
                <div>
                  <div className="hr-ov-kpi-value">
                    {attKpi.rate != null ? `${attKpi.rate}%` : "—"}
                  </div>
                  <div className="hr-ov-kpi-sub">
                    {attKpi.checked_in ?? 0} of {attKpi.total_employees ?? 0}{" "}
                    checked in
                  </div>
                </div>
                <Sparkline values={attKpi.series} color="#60a5fa" />
              </div>
            </div>

            <div className="hr-ov-card hr-ov-kpi">
              <div className="hr-ov-kpi-top">
                <span>Turnover, 12 months</span>
                {turnKpi.delta_pts !== null && turnKpi.delta_pts !== undefined && (
                  <span
                    className={`hr-ov-pill ${
                      turnKpi.delta_pts <= 0 ? "green" : "red"
                    }`}
                  >
                    {turnKpi.delta_pts >= 0
                      ? `+${turnKpi.delta_pts}`
                      : turnKpi.delta_pts}{" "}
                    pts
                  </span>
                )}
              </div>
              <div className="hr-ov-kpi-main">
                <div>
                  <div className="hr-ov-kpi-value">
                    {turnKpi.rate != null ? `${turnKpi.rate}%` : "0%"}
                  </div>
                  <div className="hr-ov-kpi-sub">
                    {turnKpi.exits ?? 0} exits in last 12 mo
                  </div>
                </div>
                <Sparkline values={[4, 3.5, 3, 2.8, 2]} color="#ef4444" />
              </div>
            </div>

            <div className="hr-ov-card hr-ov-kpi">
              <div className="hr-ov-kpi-top">
                <span>
                  Payroll{payKpi.month ? `, ${formatMonthLong(payKpi.month)}` : ""}
                </span>
                {payKpi.delta_pct !== null && payKpi.delta_pct !== undefined && (
                  <span className="hr-ov-pill blue">
                    {payKpi.delta_pct >= 0
                      ? `+${payKpi.delta_pct}%`
                      : `${payKpi.delta_pct}%`}
                  </span>
                )}
              </div>
              <div className="hr-ov-kpi-main">
                <div>
                  <div className="hr-ov-kpi-value">
                    <small>{payKpi.currency || "EGP"} M </small>
                    {formatMillions(payKpi.total)}
                  </div>
                  <div className="hr-ov-kpi-sub">{payrollStatusText}</div>
                </div>
                <Sparkline values={payKpi.series} color="#60a5fa" />
              </div>
            </div>
          </section>

          <section className="hr-ov-row-2">
            <div className="hr-ov-card">
              <div className="hr-ov-card-head">
                <h3>Hires vs exits</h3>
                <span>Last {range} months</span>
              </div>

              <div className="hr-ov-legend">
                <span>
                  <span className="dot blue" /> Hires
                </span>
                <span>
                  <span className="dot red" /> Exits
                </span>
              </div>

              <div className="hr-ov-bars-chart">
                {(hiresExits.months || []).map((m, idx) => {
                  const h = hiresExits.hires?.[idx] || 0;
                  const ex = hiresExits.exits?.[idx] || 0;
                  const hPct = Math.round((h / maxHiresExits) * 100);
                  const ePct = Math.round((ex / maxHiresExits) * 100);
                  return (
                    <div key={m} className="hr-ov-bar-col">
                      <div className="hr-ov-bar-pair">
                        <span
                          className="bar blue"
                          style={{ height: `${Math.max(h ? 6 : 0, hPct)}%` }}
                          title={`Hires: ${h}`}
                        />
                        <span
                          className="bar red"
                          style={{ height: `${Math.max(ex ? 6 : 0, ePct)}%` }}
                          title={`Exits: ${ex}`}
                        />
                      </div>
                      <span className="hr-ov-bar-label">
                        {formatMonthShort(m)}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="hr-ov-card-stats">
                <div>
                  <strong>{hiresExits.totals?.hires ?? 0}</strong>
                  <span>Hires</span>
                </div>
                <div>
                  <strong>{hiresExits.totals?.exits ?? 0}</strong>
                  <span>Exits</span>
                </div>
                <div>
                  <strong>
                    {(hiresExits.totals?.net ?? 0) >= 0
                      ? `+${hiresExits.totals?.net ?? 0}`
                      : hiresExits.totals?.net}
                  </strong>
                  <span>Net growth</span>
                </div>
              </div>
            </div>

            <div className="hr-ov-card">
              <div className="hr-ov-card-head">
                <h3>Workforce mix</h3>
                <span>{mix.total ?? 0} employees</span>
              </div>

              <div className="hr-ov-mix-list">
                <StackedMixRow
                  title="Employment type"
                  items={mix.employment_type}
                  total={mix.total}
                />
                <StackedMixRow
                  title="Gender"
                  items={mix.gender}
                  total={mix.total}
                />
                <StackedMixRow
                  title="Status"
                  items={mix.status}
                  total={mix.total}
                />
                <StackedMixRow
                  title="Branch"
                  items={mix.branch}
                  total={mix.total}
                />
              </div>
            </div>
          </section>

          <section className="hr-ov-row-3">
            <div className="hr-ov-card">
              <div className="hr-ov-card-head">
                <h3>Headcount by department</h3>
                <span>{(depts.items || []).length} departments</span>
              </div>

              <div className="hr-ov-hbars">
                {(depts.items || []).map((dept) => {
                  const pct = Math.round(((dept.count || 0) / maxDept) * 100);
                  return (
                    <div key={dept.key ?? dept.label} className="hr-ov-hbar-row">
                      <span className="lbl">{dept.label}</span>
                      <div className="track">
                        <span className="fill" style={{ width: `${pct}%` }} />
                      </div>
                      <strong className="val">{dept.count}</strong>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="hr-ov-card">
              <div className="hr-ov-card-head">
                <h3>Payroll cost</h3>
                <span>{payTrend.currency || "EGP"} millions</span>
              </div>

              <div className="hr-ov-pay-headline">
                <strong>{formatMillions(payTrend.current?.total)}M</strong>
                {payrollDeltaPct !== null && payrollDeltaPct !== undefined && (
                  <span className="hr-ov-pill blue">
                    {payrollDeltaPct >= 0
                      ? `+${payrollDeltaPct}%`
                      : `${payrollDeltaPct}%`}{" "}
                    in {range} mo
                  </span>
                )}
              </div>

              <div className="hr-ov-area-wrap">
                {payrollTrendPoints ? (
                  <svg viewBox="0 0 300 112" className="hr-ov-area-svg" aria-hidden="true">
                    <defs>
                      <linearGradient id="hrPayGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2563eb" stopOpacity="0.32" />
                        <stop offset="100%" stopColor="#2563eb" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>
                    <polygon points={payrollTrendPoints.areaPts} fill="url(#hrPayGrad)" />
                    <polyline
                      points={payrollTrendPoints.linePts}
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <circle
                      cx={payrollTrendPoints.last.x}
                      cy={payrollTrendPoints.last.y}
                      r="4"
                      fill="#0b1220"
                      stroke="#60a5fa"
                      strokeWidth="2"
                    />
                  </svg>
                ) : (
                  <div className="hr-ov-empty-chart">No payroll history</div>
                )}
                <div className="hr-ov-area-axis">
                  <span>{formatMonthShort(payTrend.months?.[0])}</span>
                  <span>
                    {formatMonthShort(
                      payTrend.months?.[payTrend.months.length - 1]
                    )}
                  </span>
                </div>
              </div>
            </div>

            <div className="hr-ov-card">
              <div className="hr-ov-card-head">
                <h3>Hiring pipeline</h3>
                <span>{pipeline.open_jobs ?? 0} open jobs</span>
              </div>

              <div className="hr-ov-hbars">
                {(pipeline.stages || []).map((stage) => {
                  const pct = Math.round(((stage.count || 0) / maxStage) * 100);
                  return (
                    <div key={stage.key} className="hr-ov-hbar-row">
                      <span className="lbl">{stage.label}</span>
                      <div className="track">
                        <span className="fill" style={{ width: `${pct}%` }} />
                      </div>
                      <strong className="val">{stage.count}</strong>
                    </div>
                  );
                })}
              </div>

              <div className="hr-ov-card-stats">
                <div>
                  <strong>{pipeline.candidates ?? 0}</strong>
                  <span>Candidates</span>
                </div>
                <div>
                  <strong>{pipeline.open_jobs ?? 0}</strong>
                  <span>Open jobs</span>
                </div>
                <div>
                  <strong>{hiredStageCount}</strong>
                  <span>Hired</span>
                </div>
              </div>
            </div>
          </section>

          <section className="hr-ov-row-4">
            <div className="hr-ov-card">
              <div className="hr-ov-card-head">
                <h3>Attendance today</h3>
                <span>Check-ins since 08:00</span>
              </div>

              <div className="hr-ov-donut-row">
                <div className="hr-ov-donut-wrap">
                  <svg viewBox="0 0 130 130" className="hr-ov-donut">
                    <circle
                      cx="65"
                      cy="65"
                      r="52"
                      fill="none"
                      stroke="rgba(100,116,139,0.2)"
                      strokeWidth="14"
                    />
                    {donutSegments.arcs.map((arc) =>
                      arc.len > 0 ? (
                        <circle
                          key={arc.key}
                          cx="65"
                          cy="65"
                          r="52"
                          fill="none"
                          stroke={arc.color}
                          strokeWidth="14"
                          strokeDasharray={`${arc.len} ${donutSegments.circumference}`}
                          strokeDashoffset={-arc.offset}
                          transform="rotate(-90 65 65)"
                        />
                      ) : null
                    )}
                  </svg>
                  <div className="hr-ov-donut-center">
                    <strong>{attendance.checked_in ?? 0}</strong>
                    <span>of {attendance.total_employees ?? 0} in</span>
                  </div>
                </div>

                <div className="hr-ov-donut-legend">
                  {donutSegments.items.map((item) => (
                    <div key={item.key} className="hr-ov-donut-legend-row">
                      <span>
                        <span
                          className="dot"
                          style={{ background: item.color }}
                        />
                        {item.label}
                      </span>
                      <strong>{item.count}</strong>
                    </div>
                  ))}
                </div>
              </div>

              <div className="hr-ov-daily-section">
                <p>Check-ins, last {dailyAttendance.length || 6} working days</p>
                <div className="hr-ov-daily-bars">
                  {dailyAttendance.map((d, idx) => {
                    const val = Number(d.rate ?? d.checked_in ?? 0);
                    const pct = Math.max(12, Math.round((val / maxDailyRate) * 100));
                    const isLatest = idx === dailyAttendance.length - 1;
                    return (
                      <div key={d.date} className="hr-ov-daily-col">
                        <div className="hr-ov-daily-track">
                          <span
                            className={`hr-ov-daily-bar ${isLatest ? "latest" : ""}`}
                            style={{ height: `${pct}%` }}
                            title={`${d.date}: ${d.checked_in}/${d.employed}`}
                          />
                        </div>
                        <span>{formatDayShort(d.date)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="hr-ov-card">
              <div className="hr-ov-card-head">
                <h3>Needs your attention</h3>
                <span>{attention.total ?? 0} open items</span>
              </div>

              <div className="hr-ov-attention-list">
                {attentionRows.map((row) => (
                  <button
                    key={row.key}
                    type="button"
                    className="hr-ov-attention-item"
                    onClick={() => navigate(row.to)}
                  >
                    <span className={`hr-ov-att-icon ${row.tone}`}>
                      {row.icon}
                    </span>
                    <span className="hr-ov-att-text">
                      <strong>{row.title}</strong>
                      <span>{row.subtitle}</span>
                    </span>
                    <span className={`hr-ov-att-count ${row.tone}`}>
                      {row.count}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
};

export default HrOverview;
