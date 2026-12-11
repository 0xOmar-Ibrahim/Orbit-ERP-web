import React, { useEffect, useRef, useState } from "react";
import RecruitIcon from "./RecruitIcon";
import { RecruitField } from "./RecruitModal";
import HireFields, { blankHire, hirePayload, validateHire } from "./HireFields";
import { STAGES, STAGE_LABEL, hireApplicant, saveApplicant } from "./recruitApi";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_CV = 10 * 1024 * 1024;

const FIELD_MAP = {
  first_name: "first",
  last_name: "last",
  job_id: "job",
  interview_date: "interview",
  cv_file: "cv",
};

const fileName = (path) => (path || "").split(/[\\/]/).pop();

/** Add / edit applicant form from the design, saved to /api/hr/applicants/ */
export default function ApplicantForm({ initial, jobs, currentJob, lists, onSaved, onCancel }) {
  const [form, setForm] = useState(initial);
  const [hire, setHire] = useState(() => blankHire({ email: initial.email, phone: initial.phone }, currentJob));
  const [errors, setErrors] = useState({});
  const [hireErrors, setHireErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [progress, setProgress] = useState(100);
  const [over, setOver] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);
  const savedId = useRef(initial.id);

  // Jobs the applicant can be filed under: open jobs, plus the job they already belong to
  const choices = jobs.filter((j) => j.status === "open" || j.job_id === initial.jobId);
  const titles = [...new Set(choices.map((j) => j.title))];

  const change = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: "" }));
    if (key === "stage" && value === "hired") {
      setHire((h) => ({
        ...h,
        work_email: h.work_email || form.email.trim(),
        phone: h.phone || form.phone.trim(),
      }));
    }
  };

  useEffect(() => {
    if (progress >= 100) return undefined;
    const timer = window.setTimeout(() => setProgress((p) => Math.min(100, p + 25)), 150);
    return () => window.clearTimeout(timer);
  }, [progress]);

  function fileChosen(file) {
    if (!file) return;
    if (!/\.(pdf|doc|docx)$/i.test(file.name) || file.size > MAX_CV) {
      setErrors((e) => ({ ...e, cv: "Choose a PDF, DOC or DOCX file under 10 MB." }));
      return;
    }
    setErrors((e) => ({ ...e, cv: "" }));
    setForm((f) => ({ ...f, file, removeCv: false }));
    setProgress(0);
  }

  function removeCv() {
    setForm((f) => ({ ...f, file: null, removeCv: !!f.cv }));
    if (fileRef.current) fileRef.current.value = "";
  }

  function jobFor(title) {
    const matches = choices.filter((j) => j.title === title.trim());
    return matches.find((j) => j.job_id === initial.jobId) || matches.find((j) => j.job_id === currentJob?.job_id) || matches[0];
  }

  async function submit(e) {
    e.preventDefault();
    if (saving) return;

    const next = {};
    const job = jobFor(form.job);
    if (!job) next.job = "Select a job from the list.";
    if (!form.first.trim()) next.first = "First name is required.";
    if (!form.last.trim()) next.last = "Last name is required.";
    if (!EMAIL.test(form.email.trim())) next.email = "Enter a valid email address.";
    if (form.stage === "interview" && !form.interview) next.interview = "Select an interview date and time.";
    const nextHire = form.stage === "hired" ? validateHire(hire) : {};
    setErrors(next);
    setHireErrors(nextHire);
    setFormError("");
    if (Object.keys(next).length || Object.keys(nextHire).length) return;

    const payload = {
      job_id: job.job_id,
      first_name: form.first.trim(),
      last_name: form.last.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim(),
      // datetime-local is local time; send it with its timezone so the server stores the same moment
      interview_date: form.interview ? new Date(form.interview).toISOString() : null,
      notes: form.notes,
    };
    // "Hired" is set by the hire endpoint, never by a plain save
    if (form.stage !== "hired") payload.stage = form.stage;

    setSaving(true);
    try {
      const result = await saveApplicant(payload, {
        id: savedId.current,
        file: form.file,
        removeCv: form.removeCv,
      });
      if (!savedId.current) savedId.current = result.applicant_id;

      if (form.stage === "hired") {
        try {
          const hired = await hireApplicant(savedId.current, hirePayload(hire));
          onSaved(
            `${form.first.trim()} hired as employee ${hired.employee_code}`,
            job.job_id
          );
        } catch (err) {
          // The applicant itself is saved; only the hire step failed
          setForm((f) => ({ ...f, id: savedId.current, file: null, removeCv: false }));
          setHireErrors(err.fields || {});
          setFormError(`Applicant saved, but hiring failed: ${err.message}`);
          setSaving(false);
          return;
        }
      } else {
        onSaved(initial.id ? "Applicant updated" : "Applicant added", job.job_id);
      }
    } catch (err) {
      if (err.message === "SESSION_EXPIRED") return;
      const fieldErrors = {};
      Object.entries(err.fields || {}).forEach(([key, value]) => {
        fieldErrors[FIELD_MAP[key] || key] = value;
      });
      setErrors(fieldErrors);
      setFormError(err.message);
      setSaving(false);
    }
  }

  const shownCv = form.file ? form.file.name : form.removeCv ? "" : fileName(form.cv);

  return (
    <form noValidate onSubmit={submit}>
      <div className="rb-form-grid">
        {formError && (
          <div role="alert" className="rb-span-2 rb-alert">
            {formError}
          </div>
        )}
        <RecruitField label="Job" required full error={errors.job}>
          <input
            className="rb-control"
            list="rb-jobs"
            value={form.job}
            onChange={(e) => change("job", e.target.value)}
            placeholder="Search jobs…"
            aria-invalid={!!errors.job}
          />
          <datalist id="rb-jobs">
            {titles.map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
        </RecruitField>
        <RecruitField label="First name" required error={errors.first}>
          <input
            className="rb-control"
            autoComplete="given-name"
            value={form.first}
            onChange={(e) => change("first", e.target.value)}
            placeholder="e.g. Karim"
            aria-invalid={!!errors.first}
          />
        </RecruitField>
        <RecruitField label="Last name" required error={errors.last}>
          <input
            className="rb-control"
            autoComplete="family-name"
            value={form.last}
            onChange={(e) => change("last", e.target.value)}
            placeholder="e.g. Nabil"
            aria-invalid={!!errors.last}
          />
        </RecruitField>
        <RecruitField label="Email" required error={errors.email}>
          <input
            type="email"
            className="rb-control"
            value={form.email}
            onChange={(e) => change("email", e.target.value)}
            placeholder="name@example.com"
            aria-invalid={!!errors.email}
          />
        </RecruitField>
        <RecruitField label="Phone" error={errors.phone}>
          <input
            type="tel"
            className="rb-control"
            value={form.phone}
            onChange={(e) => change("phone", e.target.value)}
            placeholder="+20 100 000 0000"
          />
        </RecruitField>

        <div className="rb-span-2">
          <p className="rb-label-text">CV</p>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              fileChosen(e.dataTransfer.files[0]);
            }}
            className={`rb-drop ${over ? "over" : ""}`}
          >
            <input
              aria-label="Upload CV"
              ref={fileRef}
              type="file"
              accept=".pdf,.doc,.docx"
              className="rb-hidden"
              onChange={(e) => fileChosen(e.target.files?.[0])}
            />
            {shownCv ? (
              <div>
                <div className="rb-file-row">
                  <RecruitIcon name="file" className="rb-blue" />
                  <div className="rb-file-info">
                    <p className="rb-file-name">{shownCv}</p>
                    <p className="rb-file-meta">
                      {form.file
                        ? `${(form.file.size / 1024).toFixed(0)} KB · ${
                            progress < 100 ? `Preparing ${progress}%` : "Ready to upload"
                          }`
                        : "Uploaded"}
                    </p>
                  </div>
                  <button type="button" aria-label="Remove CV" className="rb-btn rb-btn-secondary rb-btn-icon" onClick={removeCv}>
                    <RecruitIcon name="close" />
                  </button>
                </div>
                <div
                  role="progressbar"
                  aria-label="CV preparation"
                  aria-valuenow={form.file ? progress : 100}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="rb-progress"
                >
                  <div style={{ width: `${form.file ? progress : 100}%` }} />
                </div>
              </div>
            ) : (
              <div className="rb-drop-empty">
                <button type="button" className="rb-btn rb-btn-secondary" onClick={() => fileRef.current?.click()}>
                  <RecruitIcon name="upload" />
                  Choose file
                </button>
                <div>
                  <p className="rb-drop-title">or drag and drop here</p>
                  <p className="rb-file-meta">PDF, DOC, DOCX · Up to 10 MB</p>
                </div>
              </div>
            )}
          </div>
          <p className="rb-hint rb-hint-gap">The file is uploaded when you save the applicant.</p>
          {errors.cv && (
            <p role="alert" className="rb-error rb-error-gap">
              {errors.cv}
            </p>
          )}
        </div>

        <RecruitField label="Stage" error={errors.stage}>
          <select className="rb-control" value={form.stage} onChange={(e) => change("stage", e.target.value)}>
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {STAGE_LABEL[s].toUpperCase()}
              </option>
            ))}
          </select>
        </RecruitField>
        {form.stage === "interview" && (
          <RecruitField label="Interview date" required error={errors.interview}>
            <input
              type="datetime-local"
              className="rb-control rb-date"
              value={form.interview}
              onChange={(e) => change("interview", e.target.value)}
            />
          </RecruitField>
        )}
        {form.stage === "hired" && (
          <HireFields
            value={hire}
            onChange={(v) => {
              setHire(v);
              setHireErrors({});
            }}
            errors={hireErrors}
            lists={lists}
          />
        )}
        <RecruitField label="Notes" full error={errors.notes}>
          <textarea
            className="rb-control rb-textarea"
            value={form.notes}
            onChange={(e) => change("notes", e.target.value)}
            placeholder="Add a note about this applicant…"
          />
        </RecruitField>
      </div>
      <div className="rb-form-foot">
        <span className="rb-hint">* Required fields</span>
        <div className="rb-foot-actions">
          <button type="button" className="rb-btn rb-btn-secondary" onClick={onCancel}>
            Cancel
          </button>
          <button className="rb-btn rb-btn-primary" disabled={progress < 100 || saving}>
            {saving ? "Saving…" : "Save applicant"}
          </button>
        </div>
      </div>
    </form>
  );
}
