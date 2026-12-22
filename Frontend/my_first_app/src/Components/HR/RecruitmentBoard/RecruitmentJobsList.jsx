import React from "react";
import RecruitIcon from "./RecruitIcon";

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
  const orderedJobs = [...jobs].sort(
    (first, second) => Number(first.job_id) - Number(second.job_id)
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
                  {orderedJobs.map((job, index) => (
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
                      <td>{index + 1}</td>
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
