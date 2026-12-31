import React, { useEffect, useMemo, useState } from "react";
import RecruitIcon from "./RecruitIcon";

const PAGE_SIZE = 10;

const STATUS_LABEL = {
  draft: "Draft",
  open: "Open",
  closed: "Closed",
  cancelled: "Cancelled",
};

function recruiterName(job) {
  return (
    `${job.recruiter__first_name || ""} ${job.recruiter__last_name || ""}`.trim() ||
    "Unassigned"
  );
}

export default function RecruitmentJobsList({
  jobs,
  jobsState,
  notice,
  onAdd,
  onEdit,
  onRetry,
  onSelect,
  children,
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  const orderedJobs = useMemo(() => {
    return [...jobs].sort(
      (first, second) => Number(first.job_id) - Number(second.job_id)
    );
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orderedJobs.filter((job) => {
      const rawStatus = String(job.status || "").toLowerCase();
      if (statusFilter !== "all" && rawStatus !== statusFilter) {
        return false;
      }

      if (!q) return true;

      const title = String(job.title || "").toLowerCase();
      const department = String(
        job.department__department_name || ""
      ).toLowerCase();
      const position = String(job.position__title || "").toLowerCase();
      const recruiter = recruiterName(job).toLowerCase();
      const statusLabel = (STATUS_LABEL[rawStatus] || rawStatus).toLowerCase();

      return (
        title.includes(q) ||
        department.includes(q) ||
        position.includes(q) ||
        recruiter.includes(q) ||
        statusLabel.includes(q)
      );
    });
  }, [orderedJobs, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const paginatedJobs = useMemo(
    () => filteredJobs.slice(startIndex, startIndex + PAGE_SIZE),
    [filteredJobs, startIndex]
  );

  return (
    <div className="rb-page">
      <main className="rb-main">
        <header className="rb-page-heading">
          <div>
            <p className="rb-eyebrow">Talent acquisition</p>
            <h1 className="rb-title">Recruitment Jobs</h1>
            <p className="rb-page-description">
              View and manage your recruitment job openings.
            </p>
          </div>
          <button
            type="button"
            className="rb-btn rb-btn-primary"
            onClick={onAdd}
          >
            <RecruitIcon name="plus" />
            Add Recruitment Job
          </button>
        </header>

        <section className="rb-jobs-list-card" aria-label="Recruitment jobs">
          {jobsState === "loading" ? (
            <div className="rb-jobs-list-state" role="status">
              Loading recruitment jobs…
            </div>
          ) : jobsState === "error" ? (
            <div className="rb-jobs-list-state" role="alert">
              <p>Recruitment jobs could not be loaded.</p>
              <button
                type="button"
                className="rb-btn rb-btn-secondary"
                onClick={onRetry}
              >
                Try again
              </button>
            </div>
          ) : jobs.length === 0 ? (
            <div className="rb-jobs-list-state" role="status">
              No recruitment jobs yet.
            </div>
          ) : (
            <>
              <div className="rb-jobs-toolbar">
                <input
                  type="text"
                  className="rb-control rb-jobs-search"
                  placeholder="Search by title, department, position, or recruiter..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label="Search recruitment jobs"
                />

                <select
                  className="rb-control rb-jobs-filter"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  aria-label="Filter recruitment jobs by status"
                >
                  <option value="all">All statuses</option>
                  <option value="draft">Draft</option>
                  <option value="open">Open</option>
                  <option value="closed">Closed</option>
                  <option value="cancelled">Cancelled</option>
                </select>

                {(search || statusFilter !== "all") && (
                  <button
                    type="button"
                    className="rb-btn rb-btn-secondary rb-jobs-clear"
                    onClick={() => {
                      setSearch("");
                      setStatusFilter("all");
                    }}
                  >
                    Clear
                  </button>
                )}
              </div>

              {filteredJobs.length === 0 ? (
                <div className="rb-jobs-list-state" role="status">
                  No recruitment jobs match your search.
                </div>
              ) : (
                <>
                  <div className="rb-jobs-table-wrap">
                    <table className="rb-jobs-table">
                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>Title</th>
                          <th>Status</th>
                          <th>Department</th>
                          <th>Position</th>
                          <th>Openings</th>
                          <th>Recruiter</th>
                          <th aria-label="Actions" />
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedJobs.map((job, index) => (
                          <tr
                            key={job.job_id}
                            tabIndex={0}
                            aria-label={`Open ${job.title}`}
                            onClick={() => onSelect(job)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                onSelect(job);
                              }
                            }}
                          >
                            <td>{startIndex + index + 1}</td>
                            <td className="rb-jobs-title">{job.title}</td>
                            <td>
                              <span
                                className={`rb-jobs-status rb-jobs-status-${job.status}`}
                              >
                                {STATUS_LABEL[job.status] || job.status}
                              </span>
                            </td>
                            <td>{job.department__department_name || "—"}</td>
                            <td>{job.position__title || "—"}</td>
                            <td>{Number(job.openings) || 0}</td>
                            <td>{recruiterName(job)}</td>
                            <td className="rb-job-actions">
                              <button
                                type="button"
                                className="rb-job-edit"
                                aria-label={`Edit ${job.title}`}
                                title="Edit Recruitment Job"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  onEdit(job);
                                }}
                                onKeyDown={(event) => event.stopPropagation()}
                              >
                                <RecruitIcon name="edit" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="rb-jobs-pagination">
                    <span className="rb-jobs-page-info">
                      Showing {startIndex + 1}&ndash;
                      {Math.min(startIndex + PAGE_SIZE, filteredJobs.length)} of{" "}
                      {filteredJobs.length}
                    </span>

                    <div className="rb-jobs-page-controls">
                      <button
                        type="button"
                        className="rb-btn rb-btn-secondary rb-jobs-page-btn"
                        disabled={currentPage <= 1}
                        onClick={() =>
                          setPage((prev) => Math.max(1, prev - 1))
                        }
                      >
                        Previous
                      </button>

                      <span className="rb-jobs-page-num">
                        Page {currentPage} of {totalPages}
                      </span>

                      <button
                        type="button"
                        className="rb-btn rb-btn-secondary rb-jobs-page-btn"
                        disabled={currentPage >= totalPages}
                        onClick={() =>
                          setPage((prev) => Math.min(totalPages, prev + 1))
                        }
                      >
                        Next
                      </button>
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </section>
      </main>

      {notice && (
        <div role="status" className="rb-toast">
          <RecruitIcon name="check" className="rb-blue" />
          {notice}
        </div>
      )}
      {children}
    </div>
  );
}