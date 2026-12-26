// Formatting helpers for the HR module

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "2024-08-12" → Date at local midnight (avoids the UTC day shift) */
export function parseDay(value) {
  if (!value) return null;
  const [y, m, d] = String(value).slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

/** "2024-08-12" → "Aug 12, 2024" */
export function formatDate(value) {
  const date = parseDay(value);
  if (!date) return "—";
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

/** ISO datetime → "Aug 12, 2024" (local time) */
export function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

/** "2025-06-02" → "Mon, Jun 2" */
export function formatDayLabel(value) {
  const date = parseDay(value);
  if (!date) return "—";
  return `${DAYS[date.getDay()]}, ${MONTHS[date.getMonth()]} ${date.getDate()}`;
}

/** ISO datetime → "08:54" in local time */
export function formatTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

/** ISO datetime → "08:54" for <input type="time"> */
export const toTimeInput = (value) => (value ? formatTime(value) : "");

/** 518 → "8h 38m" */
export function formatMinutes(minutes) {
  const total = Number(minutes) || 0;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

/** "128000.00" → "128,000" */
export function formatMoney(value) {
  const number = Number(value);
  if (Number.isNaN(number)) return String(value ?? "—");
  return number.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

/** "fixed_term" → "Fixed term" using the backend choices list when available */
export function labelFor(options, value) {
  const found = (options || []).find((o) => String(o.value) === String(value));
  if (found) return found.label.charAt(0) + found.label.slice(1).toLowerCase();
  if (!value) return "—";
  const text = String(value).replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const fullName = (first, last) => [first, last].filter(Boolean).join(" ").trim();

export const initials = (first, last) =>
  `${(first || "").charAt(0)}${(last || "").charAt(0)}`.toUpperCase() || "—";

/** Combines "2025-06-02" + "08:54" (local) → ISO string for the API */
export function combineDateTime(day, time) {
  if (!day || !time) return null;
  const [h, m] = time.split(":").map(Number);
  const date = parseDay(day);
  if (!date) return null;
  date.setHours(h, m, 0, 0);
  return date.toISOString();
}

/** Local "YYYY-MM-DD" for a Date */
export const isoDay = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** Last `count` months, newest first: [{ key: "2025-06", label: "June 2025", from, to }] */
export function recentMonths(count = 12) {
  const names = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const now = new Date();
  return Array.from({ length: count }, (_, i) => {
    const first = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
    return {
      key: `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, "0")}`,
      label: `${names[first.getMonth()]} ${first.getFullYear()}`,
      from: isoDay(first),
      to: isoDay(last),
    };
  });
}

/** Days until a date (negative = past) */
export function daysUntil(value) {
  const date = parseDay(value);
  if (!date) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((date - today) / 86400000);
}
