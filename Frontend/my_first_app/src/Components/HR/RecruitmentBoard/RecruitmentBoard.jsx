<<<<<<< HEAD
import React, { useCallback, useEffect, useState } from "react";
import "./RecruitmentBoard.css";
import OrgIcon from "./OrgIcon";
import OrgDialog from "./OrgDialog";
import { fetchDepartments, fetchEmployees, fetchPositions, saveDepartment, savePosition } from "./orgApi";

function Badge({ active }) {
  return (
    <span className={`org-badge ${active ? "active" : ""}`}>
      <span />
      {active ? "Active" : "Inactive"}
    </span>
  );
}

const personName = (emp) =>
  emp ? `${emp.first_name || ""} ${emp.last_name || ""}`.trim() || emp.employee_code || "" : "";

/** Organization page — departments (tree) and job positions */
export default function Organization() {
  const [departments, setDepartments] = useState([]);
  const [positions, setPositions] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [view, setView] = useState("loading"); // loading | error | default
  const [collapsed, setCollapsed] = useState([]);
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(null); // { kind, item }
  const [notice, setNotice] = useState("");

  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setView("loading");
    try {
      const [deps, pos] = await Promise.all([fetchDepartments(), fetchPositions()]);
      setDepartments(deps);
      setPositions(pos);
      setView("default");
    } catch (err) {
      if (err.message !== "SESSION_EXPIRED") setView("error");
    }
    // Manager names are a nice-to-have: the page still works without them
    fetchEmployees()
      .then(setEmployees)
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const deptName = (id) => departments.find((d) => d.department_id === id)?.department_name;
  const managerName = (id) => personName(employees.find((e) => e.employee_id === id));

  const visibleDepartments = departments;
  const visiblePositions = positions.filter((p) =>
    `${p.title} ${deptName(p.department_id) || ""}`.toLowerCase().includes(search.toLowerCase())
  );

  const open = (kind, item = null) => setModal({ kind, item });

  const saved = (message) => {
    setModal(null);
    setNotice(message);
    load({ quiet: true });
  };

  function departmentRow(d, depth = 0, ancestors = []) {
    if (ancestors.includes(d.department_id)) return null;
    const children = visibleDepartments.filter((child) => child.parent_department_id === d.department_id);
    const closed = collapsed.includes(d.department_id);
    const manager = d.manager_id ? managerName(d.manager_id) : "";

    return (
      <div key={d.department_id}>
        <div className={`org-tree-row ${!d.active ? "inactive" : ""}`} style={{ paddingLeft: 16 + depth * 25 }}>
          <div className={`org-tree-main ${depth ? "nested" : ""}`}>
            {children.length ? (
              <button
                type="button"
                aria-label={`${closed ? "Expand" : "Collapse"} ${d.department_name}`}
                aria-expanded={!closed}
                className="org-tree-toggle"
                onClick={() =>
                  setCollapsed((v) => (closed ? v.filter((id) => id !== d.department_id) : [...v, d.department_id]))
                }
              >
                <OrgIcon name="chevron" className={closed ? "" : "org-rot90"} />
              </button>
            ) : (
              <span className="org-tree-spacer" />
            )}
            <div className="org-tree-name">
              <p className={depth === 0 ? "top" : ""}>{d.department_name}</p>
              {!d.active && <span className="org-inactive-tag">Inactive</span>}
            </div>
          </div>
          <p className="org-tree-manager">
            <span className="org-manager-label">Manager: </span>
            {manager || "Not assigned"}
          </p>
          <button
            type="button"
            aria-label={`Edit ${d.department_name}`}
            onClick={() => open("department", d)}
            className="org-row-edit"
          >
            <OrgIcon name="edit" className="org-icon-sm" />
          </button>
        </div>
        {!closed && children.map((child) => departmentRow(child, depth + 1, [...ancestors, d.department_id]))}
      </div>
    );
  }

  function stateContent(kind) {
    if (view === "loading") {
      return (
        <div role="status" className="org-state org-state-loading">
          <span className="org-spinner" />
          Loading {kind === "department" ? "departments" : "job positions"}…
        </div>
      );
    }
    if (view === "error") {
      return (
        <div role="alert" className="org-state">
          <OrgIcon name="alert" className="org-icon-lg org-blue" />
          <h3>We couldn’t load your organization</h3>
          <p>Please try again to get things back on track.</p>
          <button type="button" className="org-btn org-btn-secondary" onClick={() => load()}>
            Try again
          </button>
        </div>
      );
    }
    const searching = search && kind === "position";
    return (
      <div className="org-state">
        <span className="org-state-icon">
          <OrgIcon name={kind === "department" ? "tree" : "briefcase"} className="org-icon-xl" />
        </span>
        <h3>{searching ? "No matching positions" : `No ${kind === "department" ? "departments" : "job positions"} yet`}</h3>
        <p className="org-state-copy">
          {searching
            ? "Try a different title or department."
            : "Give your organization a little structure. Add your first one to get started."}
        </p>
        <button type="button" className="org-btn org-btn-secondary" onClick={() => (searching ? setSearch("") : open(kind))}>
          {searching ? "Clear search" : `Add ${kind === "department" ? "department" : "job position"}`}
        </button>
      </div>
    );
  }

  const roots = visibleDepartments.filter(
    (d) => !d.parent_department_id || !visibleDepartments.some((p) => p.department_id === d.parent_department_id)
  );
  const busy = view === "loading" || view === "error";

  return (
    <main className="org-page">
      <div className="org-container">
        <div className="org-topbar">
          <div className="org-brand">
            <span className="org-brand-icon">
              <OrgIcon name="tree" />
            </span>
            <span className="org-brand-text">
              People<span> / Workspace</span>
            </span>
          </div>
          <span className="org-topbar-meta">
            <span className="org-dot" />
            Organization settings
          </span>
        </div>

        <header className="org-header">
          <div>
            <p className="org-eyebrow">Workspace management</p>
            <h1>Organization</h1>
            <p className="org-subtitle">Departments and job positions.</p>
          </div>
          <div className="org-header-actions">
            <button type="button" onClick={() => open("department")} className="org-btn org-btn-primary">
              <OrgIcon name="plus" />
              Add department
            </button>
            <button type="button" onClick={() => open("position")} className="org-btn org-btn-secondary">
              <OrgIcon name="plus" />
              Add job position
            </button>
          </div>
        </header>

        {notice && (
          <div role="status" className="org-notice">
            <span>
              <OrgIcon name="check" />
              {notice}
            </span>
            <button type="button" aria-label="Dismiss notification" onClick={() => setNotice("")}>
              <OrgIcon name="close" />
            </button>
          </div>
        )}

        <div className="org-grid">
          <section className="org-card">
            <div className="org-card-head">
              <h2>
                <OrgIcon name="tree" className="org-blue" />
                Department tree
              </h2>
              <span className="org-count-badge">{visibleDepartments.length} departments</span>
            </div>
            {busy || !visibleDepartments.length ? (
              stateContent("department")
            ) : (
              <div className="org-tree">{roots.map((d) => departmentRow(d))}</div>
            )}
            <div className="org-card-foot">
              <OrgIcon name="tree" className="org-icon-sm org-blue" />
              Built around the way your people work.
            </div>
          </section>

          <section className="org-card">
            <div className="org-card-head org-card-head-wrap">
              <h2>
                <OrgIcon name="briefcase" className="org-blue" />
                Job positions
              </h2>
              <div className="org-search">
                <OrgIcon name="search" className="org-search-icon" />
                <input
                  aria-label="Search positions"
                  placeholder="Search positions..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
            {busy || !visiblePositions.length ? (
              stateContent("position")
            ) : (
              <div className="org-table-wrap">
                <table className="org-table">
                  <thead>
                    <tr>
                      {["Title", "Department", "Target", "Status", ""].map((h, i) => (
                        <th key={i}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visiblePositions.map((p) => (
                      <tr key={p.position_id}>
                        <td className="org-td-title">{p.title}</td>
                        <td className="org-td-dept">{deptName(p.department_id) || "Unassigned"}</td>
                        <td className="org-td-num">{p.expected_employee_count}</td>
                        <td>
                          <Badge active={p.active} />
                        </td>
                        <td>
                          <button
                            type="button"
                            aria-label={`Edit ${p.title}`}
                            className="org-row-edit org-row-edit-sm"
                            onClick={() => open("position", p)}
                          >
                            <OrgIcon name="edit" className="org-icon-sm" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="org-card-foot org-card-foot-split">
              <span>Showing {visiblePositions.length} positions</span>
              <span>
                {visiblePositions.reduce((sum, p) => sum + (Number(p.expected_employee_count) || 0), 0)} target employees
              </span>
            </div>
          </section>
        </div>
      </div>

      {modal && (
        <OrgDialog
          kind={modal.kind}
          item={modal.item}
          departments={departments}
          employees={employees}
          onClose={() => setModal(null)}
          onSaved={saved}
          saveDepartment={saveDepartment}
          savePosition={savePosition}
        />
      )}
    </main>
=======
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import "./RecruitmentBoard.css";
import RecruitIcon from "./RecruitIcon";
import { RecruitModal } from "./RecruitModal";
import ApplicantForm from "./ApplicantForm";
import HireDialog from "./HireDialog";
import {
  STAGES,
  STAGE_LABEL,
  branchesFrom,
  fetchApplicants,
  fetchDepartments,
  fetchEmployees,
  fetchJobs,
  fetchPositions,
  fetchSchedules,
  moveApplicant,
  openCv,
} from "./recruitApi";

const pad = (n) => String(n).padStart(3, "0");
const fileName = (path) => (path || "").split(/[\\/]/).pop();
const STATUS_LABEL = { draft: "Draft", open: "Open", closed: "Closed", cancelled: "Cancelled" };

/** ISO date-time from the API → value for <input type="datetime-local"> (local time) */
function toLocalInput(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function stageLine(a) {
  if (a.stage === "interview") {
    return a.interview_date
      ? new Date(a.interview_date).toLocaleString("en-GB", {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "Schedule interview";
  }
  return {
    new: a.cv ? "CV attached" : "No CV attached",
    screening: "Phone call pending",
    offer: "Offer sent",
    hired: a.hired_employee_id ? "Linked to employee" : "Link employee",
    refused: "Not a fit",
  }[a.stage];
}

const stageIcon = (stage) =>
  stage === "interview" ? "clock" : stage === "new" ? "file" : stage === "hired" ? "check" : "people";

/** Recruitment board for one recruitment job — from the Figma Make design "Redesign Recruitment Board" */
export default function RecruitmentBoard() {
  const { jobId } = useParams();
  const navigate = useNavigate();

  const [jobs, setJobs] = useState([]);
  const [jobsState, setJobsState] = useState("loading"); // loading | ready | error
  const [applicants, setApplicants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [form, setForm] = useState(null);
  const [detail, setDetail] = useState(null);
  const [hireFor, setHireFor] = useState(null);
  const [menu, setMenu] = useState(null);
  const [jobMenu, setJobMenu] = useState(false);
  const [dragging, setDragging] = useState(null);
  const [drop, setDrop] = useState(null);
  const [empty, setEmpty] = useState(false);
  const [notice, setNotice] = useState("");
  const [lists, setLists] = useState({ departments: [], positions: [], schedules: [], employees: [], branches: [] });
  const jobMenuRef = useRef(null);

  const job = jobs.find((j) => String(j.job_id) === String(jobId)) || null;

  const loadJobs = useCallback(async () => {
    try {
      const rows = await fetchJobs();
      setJobs(rows);
      setJobsState("ready");
      return rows;
    } catch (err) {
      if (err.message !== "SESSION_EXPIRED") setJobsState("error");
      return null;
    }
  }, []);

  const loadApplicants = useCallback(
    async ({ quiet = false } = {}) => {
      if (!jobId) return;
      if (!quiet) setLoading(true);
      try {
        setApplicants(await fetchApplicants(jobId));
        setError("");
      } catch (err) {
        if (err.message !== "SESSION_EXPIRED") setError(err.message || "Applicants could not be loaded.");
      }
      setLoading(false);
    },
    [jobId]
  );

  // Jobs once; the lists the forms need load in the background
  useEffect(() => {
    loadJobs();
    Promise.allSettled([fetchDepartments(), fetchPositions(), fetchSchedules(), fetchEmployees()]).then(
      ([departments, positions, schedules, employees]) => {
        const value = (r) => (r.status === "fulfilled" ? r.value : []);
        setLists({
          departments: value(departments).filter((d) => d.active !== false),
          positions: value(positions).filter((p) => p.active !== false),
          schedules: value(schedules).filter((s) => s.active !== false),
          employees: value(employees),
          branches: branchesFrom(value(employees)),
        });
      }
    );
  }, [loadJobs]);

  // No job in the URL → open the first open job (or the newest one)
  useEffect(() => {
    if (jobId || jobsState !== "ready" || !jobs.length) return;
    const first = jobs.find((j) => j.status === "open") || jobs[0];
    navigate(`/recruitment/${first.job_id}`, { replace: true });
  }, [jobId, jobs, jobsState, navigate]);

  useEffect(() => {
    setQuery("");
    setEmpty(false);
    setMenu(null);
    loadApplicants();
  }, [loadApplicants]);

  useEffect(() => {
    if (!notice) return undefined;
    const id = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(id);
  }, [notice]);

  useEffect(() => {
    if (!jobMenu) return undefined;
    const outside = (e) => {
      if (jobMenuRef.current && !jobMenuRef.current.contains(e.target)) setJobMenu(false);
    };
    const esc = (e) => e.key === "Escape" && setJobMenu(false);
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", esc);
    };
  }, [jobMenu]);

  const blank = (stage = "new") => ({
    id: null,
    jobId: null,
    job: job && job.status === "open" ? job.title : "",
    first: "",
    last: "",
    email: "",
    phone: "",
    stage,
    interview: "",
    notes: "",
    cv: "",
    file: null,
    removeCv: false,
  });

  const toForm = (a) => ({
    id: a.applicant_id,
    jobId: a.job_id,
    job: a.job__title || job?.title || "",
    first: a.first_name || "",
    last: a.last_name || "",
    email: a.email || "",
    phone: a.phone || "",
    stage: a.stage,
    interview: toLocalInput(a.interview_date),
    notes: a.notes || "",
    cv: a.cv || "",
    file: null,
    removeCv: false,
  });

  const closeAll = () => {
    setForm(null);
    setDetail(null);
    setHireFor(null);
  };

  async function move(id, stage) {
    setMenu(null);
    setDragging(null);
    setDrop(null);
    const a = applicants.find((x) => x.applicant_id === id);
    if (!a || a.stage === stage) return;
    if (a.stage === "hired") {
      setError("Hired applicants are kept as the hiring record and can't be moved.");
      return;
    }
    if (stage === "hired") {
      setHireFor(a);
      return;
    }
    const before = applicants;
    setApplicants((list) => list.map((x) => (x.applicant_id === id ? { ...x, stage } : x)));
    try {
      await moveApplicant(id, stage);
      setNotice(`Applicant moved to ${STAGE_LABEL[stage]}`);
      loadApplicants({ quiet: true });
    } catch (err) {
      if (err.message === "SESSION_EXPIRED") return;
      setApplicants(before);
      setError(err.fields?.stage || err.message);
    }
  }

  function saved(message, savedJobId) {
    closeAll();
    setEmpty(false);
    setNotice(message);
    loadJobs();
    if (savedJobId && String(savedJobId) !== String(jobId)) navigate(`/recruitment/${savedJobId}`);
    else loadApplicants({ quiet: true });
  }

  function cancelForm() {
    closeAll();
    // A new applicant may have been saved before a failed hire step
    loadApplicants({ quiet: true });
  }

  async function showCv(a) {
    try {
      await openCv(a);
    } catch (err) {
      if (err.message !== "SESSION_EXPIRED") setError(err.message);
    }
  }

  const current = applicants;
  const visible = empty
    ? []
    : current.filter((a) =>
        `${a.first_name} ${a.last_name} ${a.email}`.toLowerCase().includes(query.trim().toLowerCase())
      );
  const hiredCount = current.filter((a) => a.stage === "hired").length;
  const active = current.filter((a) => !["hired", "refused"].includes(a.stage)).length;
  const openPositions = job ? Math.max((Number(job.openings) || 0) - hiredCount, 0) : 0;
  const boardLoading = loading || jobsState === "loading";

  const header = (
    <header className="rb-header">
      <div className="rb-header-inner">
        <div className="rb-header-left">
          <Link to="/recruitment" aria-label="Recruit home" className="rb-brand">
            <span className="rb-brand-icon">
              <RecruitIcon name="case" />
            </span>
            <span className="rb-brand-text">
              recruit<span>.</span>
            </span>
          </Link>
          <div className="rb-header-module">
            <RecruitIcon name="case" className="rb-blue" /> Recruitment
          </div>
        </div>
        <div className="rb-header-right">
          <span className="rb-workspace">People workspace</span>
          <span aria-label="Workspace: People team" className="rb-avatar">
            PT
          </span>
        </div>
      </div>
    </header>
  );

  // No job to show yet (loading / failed / none exist / unknown id)
  if (!job) {
    let message = "Loading recruitment jobs…";
    if (jobsState === "error") message = "Recruitment jobs could not be loaded.";
    else if (jobsState === "ready" && !jobs.length) message = "No recruitment jobs yet.";
    else if (jobsState === "ready" && jobId) message = "This recruitment job was not found.";
    return (
      <div className="rb-page">
        {header}
        <main className="rb-main">
          <div className="rb-state" role={jobsState === "error" ? "alert" : "status"}>
            <RecruitIcon name="case" className="rb-blue" />
            <p>{message}</p>
            {jobsState === "error" && (
              <button type="button" className="rb-btn rb-btn-secondary" onClick={loadJobs}>
                Try again
              </button>
            )}
            {jobsState === "ready" && jobId && jobs.length > 0 && (
              <Link className="rb-btn rb-btn-secondary" to="/recruitment">
                Open recruitment
              </Link>
            )}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="rb-page">
      {header}
      <main className="rb-main">
        <div className="rb-crumbs">
          <span>Recruitment</span>
          <RecruitIcon name="chevron" className="rb-icon-xs" />
          <span>Job positions</span>
          <RecruitIcon name="chevron" className="rb-icon-xs" />
          <div className="rb-job-switch" ref={jobMenuRef}>
            <button
              type="button"
              className="rb-crumb-current"
              aria-haspopup="listbox"
              aria-expanded={jobMenu}
              aria-label={`${job.title}. Switch job`}
              onClick={() => setJobMenu((v) => !v)}
            >
              {job.title}
              <RecruitIcon name="down" className="rb-icon-xs" />
            </button>
            {jobMenu && (
              <div className="rb-menu rb-job-menu" role="listbox" aria-label="Recruitment jobs">
                {jobs.map((j) => (
                  <button
                    key={j.job_id}
                    type="button"
                    role="option"
                    aria-selected={j.job_id === job.job_id}
                    className={`rb-menu-item ${j.job_id === job.job_id ? "selected" : ""}`}
                    onClick={() => {
                      setJobMenu(false);
                      navigate(`/recruitment/${j.job_id}`);
                    }}
                  >
                    <span className="rb-job-title">{j.title}</span>
                    <span className="rb-job-status">{STATUS_LABEL[j.status] || j.status}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="rb-title-row">
          <div>
            <div className="rb-eyebrow-row">
              <span className="rb-eyebrow">Job position</span>
              <span className="rb-code">JOB-{pad(job.job_id)}</span>
            </div>
            <h1 className="rb-title">{job.title}</h1>
            <div className="rb-meta">
              <span>{job.department__department_name || "No department"}</span>
              <span>·</span>
              <span>
                {job.openings} {Number(job.openings) === 1 ? "opening" : "openings"}
              </span>
              <span>·</span>
              <span className={`rb-status ${job.status}`}>
                <span />
                {STATUS_LABEL[job.status] || job.status}
              </span>
            </div>
          </div>
          <button type="button" className="rb-btn rb-btn-primary" onClick={() => setForm(blank())}>
            <RecruitIcon name="plus" />
            Add applicant
          </button>
        </div>

        <div className="rb-stats">
          {[
            ["Total applicants", current.length, "people"],
            ["In progress", active, "clock"],
            ["Hired", hiredCount, "check"],
            ["Open positions", openPositions, "case"],
          ].map(([label, value, icon]) => (
            <div key={label} className="rb-stat">
              <span className="rb-stat-icon">
                <RecruitIcon name={icon} />
              </span>
              <div>
                <p className="rb-stat-label">{label}</p>
                <p className="rb-stat-value">{boardLoading ? "–" : value}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="rb-pipeline-head">
          <div className="rb-pipeline-title">
            <RecruitIcon name="grid" className="rb-blue" />
            <h2>Hiring pipeline</h2>
            <span className="rb-count">{visible.length} applicants</span>
          </div>
          <div className="rb-pipeline-tools">
            <label className="rb-search">
              <RecruitIcon name="search" className="rb-search-icon" />
              <input
                aria-label="Search applicants"
                className="rb-control"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search applicants…"
              />
            </label>
            <button
              type="button"
              aria-pressed={empty}
              className="rb-btn rb-btn-secondary rb-btn-muted"
              onClick={() => setEmpty(!empty)}
            >
              {empty ? "Show applicants" : "Preview empty board"}
            </button>
          </div>
        </div>

        {error && (
          <div role="alert" className="rb-alert rb-alert-row">
            {error}
            <button type="button" className="rb-btn rb-btn-secondary" onClick={() => setError("")}>
              Dismiss
            </button>
          </div>
        )}
        {empty && <p className="rb-empty-note">Empty board preview. Your saved applicants have not been removed.</p>}

        <div className="rb-board-scroll">
          <div className="rb-board">
            {STAGES.map((stage) => {
              const cards = visible.filter((a) => a.stage === stage);
              return (
                <section
                  key={stage}
                  aria-label={`${STAGE_LABEL[stage]}, ${cards.length} applicants`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragging) setDrop(stage);
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget)) setDrop(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragging) move(dragging, stage);
                  }}
                  className={`rb-column ${drop === stage ? "drop" : ""}`}
                >
                  <div className="rb-column-head">
                    <h3>
                      <span className={`rb-stage-dot ${stage}`} />
                      {STAGE_LABEL[stage]}
                      <span className="rb-column-count">· {cards.length}</span>
                    </h3>
                    <button
                      type="button"
                      aria-label={`Add applicant to ${STAGE_LABEL[stage]}`}
                      className="rb-column-add"
                      onClick={() => setForm(blank(stage))}
                    >
                      <RecruitIcon name="plus" className="rb-icon-sm" />
                    </button>
                  </div>
                  <div className="rb-cards">
                    {boardLoading ? (
                      <div role="status" className="rb-loading">
                        Loading applicants…
                      </div>
                    ) : (
                      cards.map((a) => {
                        const locked = a.stage === "hired";
                        const name = `${a.first_name} ${a.last_name}`;
                        return (
                          <article
                            key={a.applicant_id}
                            draggable={!locked}
                            onDragStart={(e) => {
                              setDragging(a.applicant_id);
                              setMenu(null);
                              e.dataTransfer.setData("text/plain", String(a.applicant_id));
                              e.dataTransfer.effectAllowed = "move";
                            }}
                            onDragEnd={() => {
                              setDragging(null);
                              setDrop(null);
                            }}
                            className={`rb-card ${dragging === a.applicant_id ? "dragging" : ""}`}
                          >
                            <div className="rb-card-top">
                              <button type="button" className="rb-card-open" onClick={() => setDetail(a)}>
                                <span className="rb-initials">
                                  {(a.first_name || "?")[0]}
                                  {(a.last_name || "")[0]}
                                </span>
                                <span className="rb-card-name">{name}</span>
                              </button>
                              <button
                                type="button"
                                aria-label={`More actions for ${name}`}
                                aria-expanded={menu === a.applicant_id}
                                className="rb-card-more"
                                onClick={() => setMenu(menu === a.applicant_id ? null : a.applicant_id)}
                              >
                                <RecruitIcon name="more" className="rb-icon-sm" />
                              </button>
                            </div>
                            <button type="button" onClick={() => setDetail(a)} className="rb-card-line">
                              <RecruitIcon name={stageIcon(stage)} className="rb-icon-xs rb-line-icon" />
                              {stageLine(a)}
                            </button>
                            <div className="rb-card-foot">
                              <span>#{pad(a.applicant_id)}</span>
                              <span>Applicant</span>
                            </div>
                            {menu === a.applicant_id && (
                              <div className="rb-menu rb-card-menu">
                                <button
                                  type="button"
                                  className="rb-menu-item"
                                  disabled={locked}
                                  onClick={() => {
                                    setForm(toForm(a));
                                    setMenu(null);
                                  }}
                                >
                                  Edit applicant
                                </button>
                                <label className="rb-menu-label">
                                  Move to stage
                                  <select
                                    aria-label={`Move ${a.first_name} to stage`}
                                    className="rb-control rb-menu-select"
                                    value={a.stage}
                                    disabled={locked}
                                    onChange={(e) => move(a.applicant_id, e.target.value)}
                                  >
                                    {STAGES.map((s) => (
                                      <option key={s} value={s}>
                                        {STAGE_LABEL[s]}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                {locked && <p className="rb-menu-note">Hired applicants are read-only.</p>}
                                <button type="button" className="rb-menu-item" onClick={() => setMenu(null)}>
                                  Close menu
                                </button>
                              </div>
                            )}
                          </article>
                        );
                      })
                    )}
                    {!boardLoading && cards.length === 0 && (
                      <div className="rb-empty-col">
                        <RecruitIcon name="people" className="rb-muted" />
                        <p>{drop === stage ? "Drop applicant here" : "No applicants"}</p>
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>

        <footer className="rb-footer">
          <span>
            <RecruitIcon name="people" className="rb-icon-sm" />
            Drag applicants between stages, or use the card menu.
          </span>
          <span>Changes are saved automatically</span>
        </footer>
      </main>

      {notice && (
        <div role="status" className="rb-toast">
          <RecruitIcon name="check" className="rb-blue" />
          {notice}
        </div>
      )}

      {form && (
        <RecruitModal
          title={form.id ? "Edit applicant" : "Add applicant"}
          subtitle="A new connection. A potential great hire."
          onClose={cancelForm}
        >
          <ApplicantForm
            initial={form}
            jobs={jobs}
            currentJob={job}
            lists={lists}
            onCancel={cancelForm}
            onSaved={saved}
          />
        </RecruitModal>
      )}

      {hireFor && (
        <HireDialog
          applicant={hireFor}
          job={jobs.find((j) => j.job_id === hireFor.job_id) || job}
          lists={lists}
          onClose={() => setHireFor(null)}
          onHired={(message) => saved(message)}
        />
      )}

      {detail && (
        <RecruitModal
          title={`${detail.first_name} ${detail.last_name}`}
          subtitle={`${detail.job__title || job.title} · ${STAGE_LABEL[detail.stage]}`}
          onClose={closeAll}
        >
          <div className="rb-detail">
            <div className="rb-detail-stage">
              <p className="rb-detail-stage-name">{STAGE_LABEL[detail.stage]}</p>
              <p className="rb-detail-stage-line">{stageLine(detail)}</p>
            </div>
            <dl className="rb-detail-grid">
              <div>
                <dt>Email</dt>
                <dd>{detail.email || "Not provided"}</dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>{detail.phone || "Not provided"}</dd>
              </div>
              <div>
                <dt>CV path</dt>
                <dd>
                  {detail.cv ? (
                    <button type="button" className="rb-link" onClick={() => showCv(detail)}>
                      {fileName(detail.cv)}
                    </button>
                  ) : (
                    "No CV attached"
                  )}
                </dd>
              </div>
              <div>
                <dt>Hired employee</dt>
                <dd>{detail.hired_employee__employee_code || "Not linked"}</dd>
              </div>
            </dl>
            <div>
              <h3 className="rb-detail-notes-title">Notes</h3>
              <p className="rb-detail-notes">{detail.notes || "No notes yet."}</p>
            </div>
          </div>
          <div className="rb-detail-foot">
            <button type="button" className="rb-btn rb-btn-secondary" onClick={closeAll}>
              Close
            </button>
            {detail.stage !== "hired" && (
              <button
                type="button"
                className="rb-btn rb-btn-primary"
                onClick={() => {
                  setForm(toForm(detail));
                  setDetail(null);
                }}
              >
                Edit applicant
              </button>
            )}
          </div>
        </RecruitModal>
      )}
    </div>
>>>>>>> origin/ali-frontend
  );
}
