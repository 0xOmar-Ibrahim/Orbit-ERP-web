// Recruitment board API — uses the existing Django endpoints exactly as they are:
//   GET            /api/hr/recruitment-jobs/
//   GET/POST/PATCH /api/hr/applicants/        (multipart when a CV file is sent)
//   GET            /api/hr/applicants/cv/     (CV download)
//   POST           /api/hr/applicants/hire/   (creates the employee and marks the applicant hired)
//   GET            /api/hr/departments/, /api/hr/job-positions/, /api/hr/work-schedules/
//   GET            /api/auth/employee/
import { authFetch, API } from "../../../Services/authFetch";
import { hrFetchAll, hrRequest } from "../shared/hrRequest";

export const STAGES = ["new", "screening", "interview", "offer", "hired", "refused"];
export const STAGE_LABEL = {
  new: "New",
  screening: "Screening",
  interview: "Interview",
  offer: "Offer",
  hired: "Hired",
  refused: "Refused",
};

// The backend has no roles/branches endpoint; same values the Add Employee page uses
export const ROLES = [
  { id: 1, name: "Admin" },
  { id: 2, name: "HR Manager" },
  { id: 3, name: "Accountant" },
  { id: 4, name: "Sales Representative" },
  { id: 5, name: "Regular Staff" },
  { id: 6, name: "Project Manager" },
  { id: 7, name: "Inventory Specialist" },
];
const BRANCH_NAMES = { 1: "Cairo Headquarters", 2: "Alexandria Branch" };

export const fetchJobs = () => hrFetchAll("recruitment-jobs/");
export const createRecruitmentJob = (job) =>
  hrRequest("recruitment-jobs/", { method: "POST", body: job });
export const updateRecruitmentJob = (job) =>
  hrRequest("recruitment-jobs/", { method: "PATCH", body: job });
export const fetchApplicants = (jobId) => hrFetchAll("applicants/", { job_id: jobId });
export const fetchDepartments = () => hrFetchAll("departments/");
export const fetchPositions = () => hrFetchAll("job-positions/");
export const fetchSchedules = () => hrFetchAll("work-schedules/");

export async function fetchEmployees() {
  const rows = [];
  let next = `${API}/api/auth/employee/?page_size=100`;
  while (next) {
    const res = await authFetch(next, { headers: { Accept: "application/json" } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || data.detail || "Couldn't load employees.");
    rows.push(...(Array.isArray(data.results) ? data.results : []));
    next = data.next || null;
  }
  return rows;
}

/** Branch ids come from the employees list (no branches endpoint) */
export function branchesFrom(employees) {
  const ids = new Set(Object.keys(BRANCH_NAMES).map(Number));
  employees.forEach((e) => e.branch_id && ids.add(e.branch_id));
  return [...ids].sort((a, b) => a - b).map((id) => ({ id, name: BRANCH_NAMES[id] || `Branch ${id}` }));
}

function toError(data, status) {
  const fields = {};
  let message = "";
  if (data && typeof data === "object") {
    message = data.message || data.error || data.detail || "";
    Object.entries(data).forEach(([key, value]) => {
      if (["message", "error", "detail"].includes(key)) return;
      if (value && typeof value === "object" && !Array.isArray(value)) {
        Object.entries(value).forEach(([k, v]) => {
          fields[k] = Array.isArray(v) ? v.join(" ") : String(v);
        });
      } else {
        fields[key] = Array.isArray(value) ? value.join(" ") : String(value);
      }
    });
  }
  if (!message || message === "Employee data is invalid.") {
    message =
      fields.non_field_errors ||
      (Object.keys(fields).length ? "Please check the highlighted fields." : "") ||
      message ||
      (status >= 500 ? "Server error. Please try again." : "Request failed. Please try again.");
  }
  const error = new Error(message);
  error.status = status;
  error.fields = fields;
  return error;
}

/** Create (POST) or update (PATCH) an applicant. A chosen CV file is sent as multipart. */
export async function saveApplicant(payload, { id, file, removeCv } = {}) {
  const body = { ...payload };
  if (id) body.applicant_id = id;
  if (removeCv && !file) body.remove_cv = true;

  if (file && id) {
    // Fields first (JSON keeps empty values such as a cleared interview date), then the file
    await sendApplicant({ method: "PATCH", json: body });
    return sendApplicant({ method: "PATCH", form: { applicant_id: id }, file });
  }
  if (file) return sendApplicant({ method: "POST", form: body, file });
  return sendApplicant({ method: id ? "PATCH" : "POST", json: body });
}

async function sendApplicant({ method, json, form, file }) {
  let options;
  if (form) {
    const data = new FormData();
    Object.entries(form).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") data.append(key, value);
    });
    data.append("cv_file", file);
    options = { method, headers: { Accept: "application/json" }, body: data };
  } else {
    options = {
      method,
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(json),
    };
  }

  let res;
  try {
    res = await authFetch(`${API}/api/hr/applicants/`, options);
  } catch (err) {
    if (err.message === "SESSION_EXPIRED") throw err;
    throw toError({ message: "Can't reach the server. Check your connection and try again." }, 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw toError(data, res.status);
  return data;
}

export const moveApplicant = (id, stage) =>
  hrRequest("applicants/", { method: "PATCH", body: { applicant_id: id, stage } });

export async function hireApplicant(id, employee) {
  let res;
  try {
    res = await authFetch(`${API}/api/hr/applicants/hire/`, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ applicant_id: id, ...employee }),
    });
  } catch (err) {
    if (err.message === "SESSION_EXPIRED") throw err;
    throw toError({ message: "Can't reach the server. Check your connection and try again." }, 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw toError(data, res.status);
  return data;
}

/** Opens the applicant's CV in a new tab (authenticated download) */
export async function openCv(applicant) {
  const url = applicant.cv_download_url || `${API}/api/hr/applicants/cv/?applicant_id=${applicant.applicant_id}`;
  const tab = window.open("", "_blank");
  try {
    const res = await authFetch(`${url}&inline=1`);
    if (!res.ok) throw new Error();
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    if (tab) tab.location.href = objectUrl;
    else window.location.href = objectUrl;
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
  } catch (err) {
    if (tab) tab.close();
    throw new Error("The CV couldn't be opened.");
  }
}
