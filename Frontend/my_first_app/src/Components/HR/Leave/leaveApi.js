// Leave Request API client — talks directly to existing Django HR endpoints (/api/hr/...).
// Zero backend modifications required.
import { hrRequest, hrFetchAll } from "../shared/hrRequest";
import { authFetch, API } from "../../../Services/authFetch";

/**
 * Fetch available leave types.
 * Backend: GET /api/hr/leave-types/ -> { leave_types: [...] }
 */
export async function fetchLeaveTypes(includeInactive = false) {
  const data = await hrRequest("leave-types/", {
    query: includeInactive ? { include_inactive: "true" } : undefined,
  });
  return Array.isArray(data.leave_types) ? data.leave_types : [];
}

/**
 * Fetch leave balances for an employee on a given date (YYYY-MM-DD).
 * Backend: GET /api/hr/leave-balances/?employee_id=&date=&leave_type_id=
 */
export async function fetchLeaveBalances({ employeeId, date, leaveTypeId } = {}) {
  const data = await hrRequest("leave-balances/", {
    query: {
      employee_id: employeeId,
      date,
      leave_type_id: leaveTypeId,
    },
  });
  return Array.isArray(data.balances) ? data.balances : [];
}

/**
 * Preview counted working days (excluding weekends & public holidays),
 * overlap check, and balance check without writing anything.
 * Backend: GET /api/hr/leave-requests/preview/
 */
export function previewLeaveRequest({
  employeeId,
  leaveTypeId,
  dateFrom,
  dateTo,
  requestedAmount,
  leaveId,
}) {
  return hrRequest("leave-requests/preview/", {
    query: {
      employee_id: employeeId,
      leave_type_id: leaveTypeId,
      date_from: dateFrom,
      date_to: dateTo,
      requested_amount: requestedAmount,
      leave_id: leaveId,
    },
  });
}

/**
 * Fetch leave requests (all pages loaded, max 100 per page).
 * Backend: GET /api/hr/leave-requests/
 */
export function fetchLeaveRequests(query = {}) {
  return hrFetchAll("leave-requests/", query);
}

/**
 * Create a new leave request (status: "DRAFT" or "SUBMITTED").
 * Backend: POST /api/hr/leave-requests/
 */
export function createLeaveRequest(payload) {
  return hrRequest("leave-requests/", {
    method: "POST",
    body: payload,
  });
}

/**
 * Update a leave request's fields and/or status transition.
 * Backend: PATCH /api/hr/leave-requests/
 */
export function updateLeaveRequest(payload) {
  return hrRequest("leave-requests/", {
    method: "PATCH",
    body: payload,
  });
}

/**
 * Delete a DRAFT leave request.
 * Backend: DELETE /api/hr/leave-requests/
 */
export function deleteLeaveRequest(leaveId) {
  return hrRequest("leave-requests/", {
    method: "DELETE",
    body: { leave_id: leaveId },
  });
}

/**
 * Fetch employees for the searchable Employee & Approver inputs.
 * Uses the existing CRM lookup endpoint (/api/crm/employees/).
 */
export async function fetchEmployeesLookup() {
  try {
    const res = await authFetch(`${API}/api/crm/employees/`);
    if (!res.ok) return [];
    const data = await res.json().catch(() => ({}));
    const list = data.Employees || data.employees || data.results || [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
