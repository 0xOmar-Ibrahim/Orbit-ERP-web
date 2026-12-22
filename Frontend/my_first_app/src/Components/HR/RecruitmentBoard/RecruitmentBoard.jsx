import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useLocation } from "react-router-dom";
import "./RecruitmentBoard.css";
import RecruitIcon from "./RecruitIcon";
import { RecruitModal } from "./RecruitModal";
import RecruitmentJobForm from "./RecruitmentJobForm";
import RecruitmentJobsList from "./RecruitmentJobsList";
import ApplicantForm from "./ApplicantForm";
import HireDialog from "./HireDialog";
import {
  STAGES,
  STAGE_LABEL,
  branchesFrom,
  createRecruitmentJob,
  updateRecruitmentJob,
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
  const location = useLocation();

  // Detect whether the board is opened from HR or the main Recruitment module
  const isHRRecruitment = location.pathname.startsWith(
    "/hr/recruitment-board"
  );

  const recruitmentBasePath = isHRRecruitment
    ? "/hr/recruitment-board"
    : "/recruitment";

  const [jobs, setJobs] = useState([]);
  const [jobsState, setJobsState] = useState("loading"); // loading | ready | error
  const [applicants, setApplicants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [form, setForm] = useState(null);
  const [jobFormOpen, setJobFormOpen] = useState(false);
  const [jobToEdit, setJobToEdit] = useState(null);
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
          positions: value(positions),
          schedules: value(schedules).filter((s) => s.active !== false),
          employees: value(employees),
          branches: branchesFrom(value(employees)),
        });
      }
    );
  }, [loadJobs]);

  // No job in the URL → open the first open job (or the newest one)
  useEffect(() => {
    if (
      jobId ||
      isHRRecruitment ||
      jobsState !== "ready" ||
      !jobs.length
    ) return;
    const first = jobs.find((j) => j.status === "open") || jobs[0];
    navigate(`${recruitmentBasePath}/${first.job_id}`, {
      replace: true,
    });
  }, [isHRRecruitment, jobId, jobs, jobsState, navigate, recruitmentBasePath]);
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
    jobId: job && job.status === "open" ? job.job_id : null,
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
    if (savedJobId && String(savedJobId) !== String(jobId)) {
      navigate(`${recruitmentBasePath}/${savedJobId}`);
    }
    else loadApplicants({ quiet: true });
  }

  async function saveNewRecruitmentJob(payload) {
    const result = await createRecruitmentJob(payload);
    closeRecruitmentJobForm();

    const rows = await loadJobs();
    if (!rows) {
      setNotice("Recruitment job added, but the job list could not be refreshed.");
      return;
    }

    setNotice("Recruitment job added.");
    if (result.job_id && (!isHRRecruitment || jobId)) {
      navigate(`${recruitmentBasePath}/${result.job_id}`);
    }
  }

  function closeRecruitmentJobForm() {
    setJobFormOpen(false);
    setJobToEdit(null);
  }

  async function saveEditedRecruitmentJob(payload, editingJob) {
    await updateRecruitmentJob({ job_id: editingJob.job_id, ...payload });
    closeRecruitmentJobForm();

    const rows = await loadJobs();
    if (!rows) {
      setNotice("Recruitment job updated, but the job list could not be refreshed.");
      return;
    }

    setNotice("Recruitment job updated.");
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

  const backToJobs = jobId ? (
    <div className="rb-back-row">
      <Link to={recruitmentBasePath} className="rb-back-to-jobs">
        <span className="rb-back-icon" aria-hidden="true">«</span>
        Back to Recruitment Jobs
      </Link>
    </div>
  ) : null;

  const pageHeading = (
    <header className="rb-page-heading">
      <div>
        <p className="rb-eyebrow">Talent acquisition</p>
        <h1 className="rb-title">Recruitment</h1>
        <p className="rb-page-description">
          Manage job openings and move applicants through the hiring process.
        </p>
      </div>
      <div className="rb-page-heading-actions">
        {job && (
          <>
            <div className="rb-job-switch" ref={jobMenuRef}>
              <button
                type="button"
                className="rb-job-picker"
                aria-haspopup="listbox"
                aria-expanded={jobMenu}
                aria-label={`${job.title}. Switch job`}
                onClick={() => setJobMenu((v) => !v)}
              >
                {job.title}
                <RecruitIcon name="down" className="rb-icon-xs" />
              </button>
              {jobMenu && (
                <div
                  className="rb-menu rb-job-menu"
                  role="listbox"
                  aria-label="Recruitment jobs"
                >
                  {jobs.map((j) => (
                    <button
                      key={j.job_id}
                      type="button"
                      role="option"
                      aria-selected={j.job_id === job.job_id}
                      className={`rb-menu-item ${
                        j.job_id === job.job_id ? "selected" : ""
                      }`}
                      onClick={() => {
                        setJobMenu(false);
                        navigate(`${recruitmentBasePath}/${j.job_id}`);
                      }}
                    >
                      <span className="rb-job-title">{j.title}</span>
                      <span className="rb-job-status">
                        {STATUS_LABEL[j.status] || j.status}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              type="button"
              className="rb-btn rb-btn-primary"
              onClick={() => setForm(blank())}
            >
              <RecruitIcon name="plus" />
              Add Applicant
            </button>
          </>
        )}
      </div>
    </header>
  );

  const recruitmentJobModal = jobFormOpen ? (
    <RecruitModal
      title={jobToEdit ? "Edit Recruitment Job" : "Add Recruitment Job"}
      subtitle={
        jobToEdit
          ? "Update the job opening and its hiring details."
          : "Create a job opening and assign its hiring team."
      }
      onClose={closeRecruitmentJobForm}
      variant="applicant"
    >
      <RecruitmentJobForm
        key={jobToEdit ? jobToEdit.job_id : "new"}
        lists={lists}
        job={jobToEdit}
        onCancel={closeRecruitmentJobForm}
        onSave={(payload) =>
          jobToEdit
            ? saveEditedRecruitmentJob(payload, jobToEdit)
            : saveNewRecruitmentJob(payload)
        }
      />
    </RecruitModal>
  ) : null;

  if (isHRRecruitment && !jobId) {
    return (
      <RecruitmentJobsList
        jobs={jobs}
        jobsState={jobsState}
        notice={notice}
        onAdd={() => {
          setJobToEdit(null);
          setJobFormOpen(true);
        }}
        onEdit={(selectedJob) => {
          setJobToEdit(selectedJob);
          setJobFormOpen(true);
        }}
        onRetry={loadJobs}
        onSelect={(selectedJob) =>
          navigate(`${recruitmentBasePath}/${selectedJob.job_id}`)
        }
      >
        {recruitmentJobModal}
      </RecruitmentJobsList>
    );
  }

  // No job to show yet (loading / failed / none exist / unknown id)
  if (!job) {
    let message = "Loading recruitment jobs…";
    if (jobsState === "error") message = "Recruitment jobs could not be loaded.";
    else if (jobsState === "ready" && !jobs.length) message = "No recruitment jobs yet.";
    else if (jobsState === "ready" && jobId) message = "This recruitment job was not found.";
    return (
      <div className="rb-page">
        <main className="rb-main">
          {backToJobs}
          {pageHeading}
          <div className="rb-state" role={jobsState === "error" ? "alert" : "status"}>
            <RecruitIcon name="case" className="rb-blue" />
            <p>{message}</p>
            {jobsState === "error" && (
              <button type="button" className="rb-btn rb-btn-secondary" onClick={loadJobs}>
                Try again
              </button>
            )}
            {jobsState === "ready" && jobId && jobs.length > 0 && (
              <Link
              className="rb-btn rb-btn-secondary"
              to={recruitmentBasePath}
            >
              Open recruitment
            </Link>
            )}
          </div>
        </main>
        {recruitmentJobModal}
      </div>
    );
  }

  return (
    <div className="rb-page">
      <main className="rb-main">
        {backToJobs}
        {pageHeading}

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
                      aria-label={`Add Applicant to ${STAGE_LABEL[stage]}`}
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

      {recruitmentJobModal}

      {form && (
        <RecruitModal
          title={form.id ? "Edit Applicant" : "Add Applicant"}
          subtitle="A new connection. A potential great hire."
          onClose={cancelForm}
          variant="applicant"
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
  );
}