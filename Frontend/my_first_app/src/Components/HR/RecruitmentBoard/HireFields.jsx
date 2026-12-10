import React from "react";
import { RecruitField } from "./RecruitModal";
import { ROLES } from "./recruitApi";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Employee details the backend needs to hire an applicant (POST /api/hr/applicants/hire/) */
export function blankHire(applicant = {}, job = null) {
  return {
    work_email: applicant.email || "",
    phone: applicant.phone || "",
    national_id: "",
    gender: "",
    date_of_birth: "",
    role: "",
    department_id: job?.department_id ? String(job.department_id) : "",
    position_id: job?.position_id ? String(job.position_id) : "",
    schedule_id: "",
    branch_id: "",
    manager_id: "",
    employment_type: "full_time",
    password: "",
  };
}

export function validateHire(h) {
  const e = {};
  if (!EMAIL.test(h.work_email.trim())) e.work_email = "Enter a valid work email.";
  if (!h.phone.trim()) e.phone = "Phone is required to create the employee.";
  if (!h.national_id.trim()) e.national_id = "National ID is required.";
  if (!h.gender) e.gender = "Select a gender.";
  if (!h.date_of_birth) e.date_of_birth = "Select a date of birth.";
  else if (h.date_of_birth >= new Date().toISOString().slice(0, 10)) e.date_of_birth = "Date of birth must be in the past.";
  if (!h.role) e.role = "Select a role.";
  if (!h.department_id) e.department_id = "Select a department.";
  if (!h.position_id) e.position_id = "Select a job position.";
  if (!h.schedule_id) e.schedule_id = "Select a work schedule.";
  if (!h.branch_id) e.branch_id = "Select a branch.";
  if (!h.manager_id) e.manager_id = "Select a manager.";
  if (h.password.length < 8) e.password = "Use at least 8 characters.";
  return e;
}

export function hirePayload(h) {
  return {
    work_email: h.work_email.trim().toLowerCase(),
    phone: h.phone.trim(),
    national_id: h.national_id.trim(),
    gender: h.gender,
    date_of_birth: h.date_of_birth,
    role: Number(h.role),
    department_id: Number(h.department_id),
    position_id: Number(h.position_id),
    schedule_id: Number(h.schedule_id),
    branch_id: Number(h.branch_id),
    manager_id: Number(h.manager_id),
    employment_type: h.employment_type,
    password: h.password,
  };
}

const personName = (e) => `${e.first_name || ""} ${e.last_name || ""}`.trim() || e.employee_code;

export default function HireFields({ value, onChange, errors = {}, lists }) {
  const set = (key) => (e) => {
    const v = e.target.value;
    if (key === "department_id") onChange({ ...value, department_id: v, position_id: "" });
    else onChange({ ...value, [key]: v });
  };
  const positions = lists.positions.filter((p) => !value.department_id || String(p.department_id) === value.department_id);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <div className="rb-span-2 rb-hire-head">
        <p className="rb-hire-title">Hired employee</p>
        <p className="rb-hint">Hiring creates the employee record from these details.</p>
      </div>
      <RecruitField label="Work email" required error={errors.work_email}>
        <input type="email" className="rb-control" value={value.work_email} onChange={set("work_email")} placeholder="name@company.com" aria-invalid={!!errors.work_email} />
      </RecruitField>
      <RecruitField label="Phone" required error={errors.phone}>
        <input type="tel" className="rb-control" value={value.phone} onChange={set("phone")} placeholder="+20 100 000 0000" aria-invalid={!!errors.phone} />
      </RecruitField>
      <RecruitField label="National ID" required error={errors.national_id}>
        <input className="rb-control" value={value.national_id} onChange={set("national_id")} placeholder="e.g. 29801011234567" aria-invalid={!!errors.national_id} />
      </RecruitField>
      <RecruitField label="Date of birth" required error={errors.date_of_birth}>
        <input type="date" max={today} className="rb-control rb-date" value={value.date_of_birth} onChange={set("date_of_birth")} aria-invalid={!!errors.date_of_birth} />
      </RecruitField>
      <RecruitField label="Gender" required error={errors.gender}>
        <select className="rb-control" value={value.gender} onChange={set("gender")} aria-invalid={!!errors.gender}>
          <option value="">Select gender</option>
          <option value="male">Male</option>
          <option value="female">Female</option>
        </select>
      </RecruitField>
      <RecruitField label="Role" required error={errors.role}>
        <select className="rb-control" value={value.role} onChange={set("role")} aria-invalid={!!errors.role}>
          <option value="">Select role</option>
          {ROLES.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </RecruitField>
      <RecruitField label="Department" required error={errors.department_id}>
        <select className="rb-control" value={value.department_id} onChange={set("department_id")} aria-invalid={!!errors.department_id}>
          <option value="">Select department</option>
          {lists.departments.map((d) => (
            <option key={d.department_id} value={d.department_id}>
              {d.department_name}
            </option>
          ))}
        </select>
      </RecruitField>
      <RecruitField label="Job position" required error={errors.position_id}>
        <select className="rb-control" value={value.position_id} onChange={set("position_id")} aria-invalid={!!errors.position_id}>
          <option value="">Select job position</option>
          {positions.map((p) => (
            <option key={p.position_id} value={p.position_id}>
              {p.title}
            </option>
          ))}
        </select>
      </RecruitField>
      <RecruitField label="Work schedule" required error={errors.schedule_id}>
        <select className="rb-control" value={value.schedule_id} onChange={set("schedule_id")} aria-invalid={!!errors.schedule_id}>
          <option value="">Select schedule</option>
          {lists.schedules.map((s) => (
            <option key={s.schedule_id} value={s.schedule_id}>
              {s.name}
            </option>
          ))}
        </select>
      </RecruitField>
      <RecruitField label="Branch" required error={errors.branch_id}>
        <select className="rb-control" value={value.branch_id} onChange={set("branch_id")} aria-invalid={!!errors.branch_id}>
          <option value="">Select branch</option>
          {lists.branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </RecruitField>
      <RecruitField label="Manager" required error={errors.manager_id}>
        <select className="rb-control" value={value.manager_id} onChange={set("manager_id")} aria-invalid={!!errors.manager_id}>
          <option value="">Select manager</option>
          {lists.employees.map((e) => (
            <option key={e.employee_id} value={e.employee_id}>
              {personName(e)}
            </option>
          ))}
        </select>
      </RecruitField>
      <RecruitField label="Employment type">
        <select className="rb-control" value={value.employment_type} onChange={set("employment_type")}>
          <option value="full_time">Full time</option>
          <option value="part_time">Part time</option>
          <option value="contract">Contract</option>
          <option value="intern">Intern</option>
        </select>
      </RecruitField>
      <RecruitField label="Password" required full error={errors.password}>
        <input type="password" autoComplete="new-password" className="rb-control" value={value.password} onChange={set("password")} placeholder="At least 8 characters" aria-invalid={!!errors.password} />
      </RecruitField>
    </>
  );
}
