import React, { useState } from "react";
import { RecruitModal } from "./RecruitModal";
import HireFields, { blankHire, hirePayload, validateHire } from "./HireFields";
import { hireApplicant } from "./recruitApi";

/** Shown when an applicant is moved to "Hired" from the board (drag or card menu) */
export default function HireDialog({ applicant, job, lists, onClose, onHired }) {
  const [hire, setHire] = useState(() => blankHire({ email: applicant.email, phone: applicant.phone }, job));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (saving) return;
    const next = validateHire(hire);
    setErrors(next);
    setFormError("");
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const result = await hireApplicant(applicant.applicant_id, hirePayload(hire));
      onHired(`${applicant.first_name} hired as employee ${result.employee_code}`);
    } catch (err) {
      if (err.message === "SESSION_EXPIRED") return;
      setErrors(err.fields || {});
      setFormError(err.message);
      setSaving(false);
    }
  }

  return (
    <RecruitModal
      title="Hire applicant"
      subtitle={`${applicant.first_name} ${applicant.last_name} · ${applicant.job__title || job?.title || ""}`}
      onClose={onClose}
    >
      <form noValidate onSubmit={submit}>
        <div className="rb-form-grid">
          {formError && (
            <div role="alert" className="rb-span-2 rb-alert">
              {formError}
            </div>
          )}
          <HireFields
            value={hire}
            onChange={(v) => {
              setHire(v);
              setErrors({});
            }}
            errors={errors}
            lists={lists}
          />
        </div>
        <div className="rb-form-foot">
          <span className="rb-hint">* Required fields</span>
          <div className="rb-foot-actions">
            <button type="button" className="rb-btn rb-btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button className="rb-btn rb-btn-primary" disabled={saving}>
              {saving ? "Hiring…" : "Hire applicant"}
            </button>
          </div>
        </div>
      </form>
    </RecruitModal>
  );
}
