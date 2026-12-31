
const API_BASE_URL = "http://localhost:8000/api";
<<<<<<< HEAD

function formatApiError(data, status) {
  const formatValue = (value) => {
    if (Array.isArray(value)) return value.map(formatValue).join(", ");
    if (value && typeof value === "object") {
      return Object.values(value).map(formatValue).join(", ");
    }
    return String(value);
  };

  if (data && typeof data === "object") {
    const message = data.detail || data.error || data.message;
    const fieldErrors = Object.entries(data)
      .filter(([field]) => !["detail", "error", "message"].includes(field))
      .map(([field, value]) => `${field}: ${formatValue(value)}`)
      .filter((entry) => !entry.endsWith(": "));

    const details = [
      message ? formatValue(message) : "",
      ...fieldErrors,
    ].filter(Boolean);

    if (details.length) return `${details.join(" ")} (HTTP ${status})`;
  } else if (typeof data === "string" && data.trim()) {
    return `${data} (HTTP ${status})`;
  }

  return `Request failed. Please try again. (HTTP ${status})`;
}
=======
>>>>>>> 33c593e9096ad7512b103d8ef8c4418a414ee463

// A shared function for sending API requests
export async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem("access_token");

  const headers = {
    Accept: "application/json",
    ...options.headers,
  };

  // Do not send an old token with a new login request
if (token && endpoint !== "/auth/login/") {
  headers.Authorization = `Bearer ${token}`;
}

  // Set JSON content type when sending a JSON body
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers["Content-Type"]
  ) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(
    `${API_BASE_URL}${endpoint}`,
    {
      ...options,
      headers,
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(formatApiError(data, response.status));

    error.status = response.status;
    throw error;
  }

  return data;
}

// Normal email and password login
export async function loginUser(email, password) {
  return apiRequest("/auth/login/", {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });
}
