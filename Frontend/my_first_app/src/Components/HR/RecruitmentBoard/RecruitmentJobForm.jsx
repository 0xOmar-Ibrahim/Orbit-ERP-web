import React, { useMemo, useState } from "react";
import { RecruitField } from "./RecruitModal";

const STATUSES = [
  { value: "draft", label: "Draft" },
  { value: "open", label: "Open" },
  { value: "closed", label: "Closed" },
  { value: "cancelled", label: "Cancelled" },
];

const INITIAL_VALUES = {
  title: "",
  departmentId: "",
  positionId: "",
  openings: "1",
  recruiterId: "",
  status: "draft",
  openedAt: "",
  closedAt: "",
  description: "",
};

const FIELD_ERROR_KEYS = {
  departmentId: "department_id",
  positionId: "position_id",
  recruiterId: "recruiter_id",
  openedAt: "opened_at",
  closedAt: "closed_at",
};

function isHrEmployee(employee, departments) {
  const department = departments.find(
    (item) => String(item.department_id) === String(employee.department_id)
  );
  const roleName = employee.role__role_name || employee.role_name || "";
  const departmentName = department?.department_name || "";
  return /\bhr\b|human resources|recruitment/i.test(
    `${roleName} ${departmentName}`
  );
}

function employeeLabel(employee) {
  return (
    `${employee.first_name || ""} ${employee.last_name || ""}`.trim() ||
    employee.employee_code ||
    `Employee ${employee.employee_id}`
  );
}

function dateValue(value) {
  return value ? String(value).slice(0, 10) : "";
}

export default function RecruitmentJobForm({
  lists,
  onCancel,
  onSave,
  job = null,
}) {
  const [values, setValues] = useState(() =>
    job
      ? {
          title: job.title || "",
          departmentId: job.department_id ? String(job.department_id) : "",
          positionId: job.position_id ? String(job.position_id) : "",
          openings: String(job.openings || 1),
          recruiterId: job.recruiter_id ? String(job.recruiter_id) : "",
          status: job.status || "draft",
          openedAt: dateValue(job.opened_at),
          closedAt: dateValue(job.closed_at),
          description: job.description || "",
        }
      : INITIAL_VALUES
  );
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const hrEmployees = useMemo(
    () => lists.employees.filter((employee) => isHrEmployee(employee, lists.departments)),
    [lists.departments, lists.employees]
  );
  const positions = useMemo(
    () => {
      const availablePositions = job
        ? lists.positions
        : lists.positions.filter((position) => position.active !== false);
      return job
        ? availablePositions
        : availablePositions.filter(
            (position) =>
              !values.departmentId ||
              !position.department_id ||
              String(position.department_id) === values.departmentId
          );
    },
    [job, lists.positions, values.departmentId]
  );

  const update = (key, value) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      const errorKey = FIELD_ERROR_KEYS[key] || key;
      if (!current[errorKey]) return current;
      const next = { ...current };
      delete next[errorKey];
      return next;
    });
    setFormError("");
  };

  const changeDepartment = (departmentId) => {
    const positionIsAvailable = lists.positions.some(
      (position) =>
        String(position.position_id) === values.positionId &&
        (!departmentId ||
          !position.department_id ||
          String(position.department_id) === departmentId)
    );
    setValues((current) => ({
      ...current,
      departmentId,
      positionId: positionIsAvailable ? current.positionId : "",
    }));
    setErrors((current) => {
      const next = { ...current };
      delete next.department_id;
      delete next.position_id;
      return next;
    });
    setFormError("");
  };

  const changePosition = (positionId) => {
    const position = lists.positions.find(
      (item) => String(item.position_id) === positionId
    );
    if (!position?.department_id) {
      update("positionId", positionId);
      return;
    }

    setValues((current) => ({
      ...current,
      positionId,
      departmentId: String(position.department_id),
    }));
    setErrors((current) => {
      const next = { ...current };
      delete next.department_id;
      delete next.position_id;
      return next;
    });
    setFormError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    const openings = Number(values.openings);

    if (!values.title.trim()) nextErrors.title = "Job title is required.";
    if (!Number.isInteger(openings) || openings < 1 || openings > 32767) {
      nextErrors.openings = "Enter a whole number from 1 to 32767.";
    }
    if (
      values.openedAt &&
      values.closedAt &&
      values.closedAt < values.openedAt
    ) {
      nextErrors.closed_at = "Closing date cannot be before the opening date.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSaving(true);
    setFormError("");
    try {
      await onSave({
        title: values.title.trim(),
        department_id: values.departmentId ? Number(values.departmentId) : null,
        position_id: values.positionId ? Number(values.positionId) : null,
        openings,
        recruiter_id: values.recruiterId ? Number(values.recruiterId) : null,
        status: values.status,
        opened_at: values.openedAt || null,
        closed_at: values.closedAt || null,
        description: values.description.trim(),
      });
    } catch (error) {
      if (error.message !== "SESSION_EXPIRED") {
        setErrors(error.fields || {});
        setFormError(error.message || "The recruitment job could not be saved.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form noValidate onSubmit={submit}>
      <div className="rb-form-grid">
        {formError && (
          <div role="alert" className="rb-span-2 rb-alert">
            {formError}
          </div>
        )}

        <RecruitField label="Title" required error={errors.title}>
          <input
            className="rb-control"
            maxLength={200}
            value={values.title}
            onChange={(event) => update("title", event.target.value)}
            placeholder="e.g. Senior Designer"
            disabled={saving}
          />
        </RecruitField>

        <RecruitField label="Department" error={errors.department_id}>
          <select
            className="rb-control"
            value={values.departmentId}
            onChange={(event) => changeDepartment(event.target.value)}
            disabled={saving}
          >
            <option value="">Select department</option>
            {lists.departments.map((department) => (
              <option
                key={department.department_id}
                value={department.department_id}
              >
                {department.department_name}
              </option>
            ))}
          </select>
        </RecruitField>

        <RecruitField label="Position" error={errors.position_id}>
          <select
            className="rb-control"
            value={values.positionId}
            onChange={(event) => changePosition(event.target.value)}
            disabled={saving}
          >
            <option value="">Select position</option>
            {positions.map((position) => (
              <option key={position.position_id} value={position.position_id}>
                {position.title}
              </option>
            ))}
          </select>
        </RecruitField>

        <RecruitField label="Openings" required error={errors.openings}>
          <input
            type="number"
            className="rb-control"
            min="1"
            max="32767"
            step="1"
            inputMode="numeric"
            value={values.openings}
            onChange={(event) => update("openings", event.target.value)}
            disabled={saving}
          />
        </RecruitField>

        <RecruitField label="Recruiter" error={errors.recruiter_id}>
          <select
            className="rb-control"
            value={values.recruiterId}
            onChange={(event) => update("recruiterId", event.target.value)}
            disabled={saving || !hrEmployees.length}
          >
            <option value="">
              {hrEmployees.length
                ? "Select recruiter"
                : "No HR employees available"}
            </option>
            {hrEmployees.map((employee) => (
              <option
                key={employee.employee_id}
                value={employee.employee_id}
              >
                {employeeLabel(employee)}
              </option>
            ))}
          </select>
        </RecruitField>

        <RecruitField label="Status" required error={errors.status}>
          <select
            className="rb-control"
            value={values.status}
            onChange={(event) => update("status", event.target.value)}
            disabled={saving}
          >
            {STATUSES.map((status) => (
              <option key={status.value} value={status.value}>
                {status.label}
              </option>
            ))}
          </select>
        </RecruitField>

        <RecruitField label="Opened at" error={errors.opened_at}>
          <input
            type="date"
            className="rb-control rb-date"
            max={values.closedAt || undefined}
            value={values.openedAt}
            onChange={(event) => update("openedAt", event.target.value)}
            disabled={saving}
          />
        </RecruitField>

        <RecruitField label="Closed at" error={errors.closed_at}>
          <input
            type="date"
            className="rb-control rb-date"
            min={values.openedAt || undefined}
            value={values.closedAt}
            onChange={(event) => update("closedAt", event.target.value)}
            disabled={saving}
          />
        </RecruitField>

        <RecruitField label="Description" full error={errors.description}>
          <textarea
            className="rb-control rb-textarea"
            value={values.description}
            onChange={(event) => update("description", event.target.value)}
            placeholder="Describe the role and responsibilities"
            disabled={saving}
          />
        </RecruitField>
      </div>

      <div className="rb-form-foot">
        <div className="rb-foot-actions">
          <button
            type="button"
            className="rb-btn rb-btn-secondary"
            onClick={onCancel}
            disabled={saving}
          >
            Cancel
          </button>
          <button className="rb-btn rb-btn-primary" disabled={saving}>
            {saving ? "Saving…" : job ? "Save Changes" : "Add Recruitment Job"}
          </button>
        </div>
      </div>
    </form>
  );
}
