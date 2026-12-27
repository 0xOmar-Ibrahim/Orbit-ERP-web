// HR module API client — talks to the Django HR app (/hr/...)
import { authFetch, API } from "../../Services/authFetch";

const HR_URL = `${API}/hr`;

/** Turns a DRF error body into a readable message + per-field errors */
function buildError(data, status) {
  const fields = {};
  let message = data?.error || data?.message || data?.detail || "";

  if (data && typeof data === "object") {
    Object.entries(data).forEach(([key, value]) => {
      if (["error", "message", "detail"].includes(key)) return;
      fields[key] = Array.isArray(value) ? value.join(" ") : String(value);
    });
  }

  if (!message) {
    message = fields.non_field_errors || Object.values(fields)[0] || "Request failed. Please try again.";
  }

  const error = new Error(message);
  error.status = status;
  error.fields = fields;
  return error;
}

async function request(path, { method = "GET", query, body, form } = {}) {
  const url = new URL(`${HR_URL}/${path}`);
  Object.entries(query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, value);
  });

  const options = { method, headers: { Accept: "application/json" } };

  if (form) {
    options.body = form; // browser sets multipart boundary
  } else if (body) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  const res = await authFetch(url.toString(), options);
  const data = await res.json().catch(() => ({}));

  if (!res.ok) throw buildError(data, res.status);
  return data;
}

/** Paginated endpoints return {results}; others return arrays under a key */
const results = (data, key) => (Array.isArray(data?.results) ? data.results : data?.[key] || []);

export const hrApi = {
  // ---- lookups ----
  async employees() {
    const res = await authFetch(`${API}/crm/employees/`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw buildError(data, res.status);
    return data.Employees || [];
  },
  options: () => request("options/"),
  profile: (employeeId) => request("employee-profile/", { query: { employee_id: employeeId } }).then((d) => d.employee),

  // ---- contracts ----
  contracts: (employeeId) =>
    request("contracts/", { query: { employee_id: employeeId, page_size: 100 } }).then((d) => results(d, "contracts")),
  addContract: (payload) => request("contracts/", { method: "POST", body: payload }),
  updateContract: (payload) => request("contracts/", { method: "PATCH", body: payload }),
  deleteContract: (contractId) => request("contracts/", { method: "DELETE", body: { contract_id: contractId } }),

  // ---- documents ----
  documents: (employeeId) => request("documents/", { query: { employee_id: employeeId } }).then((d) => d.documents || []),
  uploadDocument: (form) => request("documents/", { method: "POST", form }),
  deleteDocument: (documentId) => request("documents/", { method: "DELETE", body: { document_id: documentId } }),
  async downloadDocument(document) {
    const res = await authFetch(`${HR_URL}/documents/download/?document_id=${document.document_id}`);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw buildError(data, res.status);
    }
    const blob = await res.blob();
    const disposition = res.headers.get("Content-Disposition") || "";
    const match = disposition.match(/filename="?([^"]+)"?/);
    const link = window.document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = match ? match[1] : document.document_name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  },

  // ---- history ----
  history: (employeeId) => request("history/", { query: { employee_id: employeeId } }).then((d) => d.history || []),

  // ---- skills ----
  employeeSkills: (employeeId) =>
    request("employee-skills/", { query: { employee_id: employeeId } }).then((d) => d.EmployeeSkills || []),
  addEmployeeSkill: (payload) => request("employee-skills/", { method: "POST", body: payload }),
  updateEmployeeSkill: (payload) => request("employee-skills/", { method: "PATCH", body: payload }),
  deleteEmployeeSkill: (id) => request("employee-skills/", { method: "DELETE", body: { employee_skill_id: id } }),

  // ---- attendance ----
  attendance: (employeeId, from, to) =>
    request("attendance/", {
      query: { employee_id: employeeId, attendance_date_from: from, attendance_date_to: to, page_size: 100 },
    }).then((d) => results(d, "attendance")),
  addAttendance: (payload) => request("attendance/", { method: "POST", body: payload }),
  updateAttendance: (payload) => request("attendance/", { method: "PATCH", body: payload }),
  deleteAttendance: (id) => request("attendance/", { method: "DELETE", body: { attendance_id: id } }),
};
