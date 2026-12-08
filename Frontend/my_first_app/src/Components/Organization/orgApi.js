// Organization page API — uses the existing Django endpoints as they are:
//   GET/POST/PATCH  /api/hr/departments/
//   GET/POST/PATCH  /api/hr/job-positions/
//   GET             /api/auth/employee/   (names for the Manager field)
import { authFetch, API } from "../../Services/authFetch";
import { hrFetchAll, hrRequest } from "../HR/shared/hrRequest";

export const fetchDepartments = () => hrFetchAll("departments/");
export const fetchPositions = () => hrFetchAll("job-positions/");

export const saveDepartment = (payload, id) =>
  id
    ? hrRequest("departments/", { method: "PATCH", body: { department_id: id, ...payload } })
    : hrRequest("departments/", { method: "POST", body: payload });

export const savePosition = (payload, id) =>
  id
    ? hrRequest("job-positions/", { method: "PATCH", body: { position_id: id, ...payload } })
    : hrRequest("job-positions/", { method: "POST", body: payload });

/** Every employee (all pages) for the Manager picker */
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
