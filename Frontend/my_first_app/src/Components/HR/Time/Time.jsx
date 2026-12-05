import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FiCalendar,
  FiChevronDown,
  FiChevronRight,
  FiClock,
  FiGlobe,
  FiSearch,
} from "react-icons/fi";
import { hrFetchAll, hrRequest } from "../shared/hrRequest";
import "./Time.css";

const ATTENDANCE_STATUSES = [
  { value: "present", label: "Present" },
  { value: "late", label: "Late" },
  { value: "half_day", label: "Half day" },
  { value: "absent", label: "Absent" },
  { value: "on_leave", label: "On leave" },
  { value: "holiday", label: "Holiday" },
];

const pad = (value) => String(value).padStart(2, "0");

function todayKey() {
  const date = new Date();
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}`;
}

function employeeName(record) {
  return (
    `${record.employee__first_name || ""} ${
      record.employee__last_name || ""
    }`.trim() ||
    record.employee__employee_code ||
    `Employee ${record.employee_id}`
  );
}

function initials(name) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "?"
  );
}

function formatAttendanceDate(value) {
  if (!value) return "—";
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
  });
}

function formatClock(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDuration(value) {
  const minutes = Math.max(0, Number(value) || 0);
  return `${Math.floor(minutes / 60)}h ${pad(minutes % 60)}m`;
}

function formatOvertime(value) {
  const minutes = Number(value) || 0;
  if (minutes <= 0) return "—";
  return minutes < 60 ? `${minutes}m` : formatDuration(minutes);
}

function formatScheduleTime(value) {
  return value ? String(value).slice(0, 5) : "—";
}

function formatHolidayDate(value) {
  if (!value) return { month: "TBD", day: "—" };
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return {
    month: date.toLocaleDateString("en-US", { month: "short" }).toUpperCase(),
    day: pad(date.getDate()),
  };
}

function statusTone(status) {
  if (status === "late" || status === "half_day") return "late";
  if (status === "absent") return "absent";
  if (status === "on_leave" || status === "holiday") return "muted";
  return "present";
}

function statusText(status) {
  return ATTENDANCE_STATUSES.find((item) => item.value === status)?.label || status;
}

export default function Time() {
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [autoSelectLatestAttendance, setAutoSelectLatestAttendance] =
    useState(true);
  const [attendance, setAttendance] = useState([]);
  const [attendanceLoading, setAttendanceLoading] = useState(true);
  const [attendanceError, setAttendanceError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [schedules, setSchedules] = useState([]);
  const [scheduleLoading, setScheduleLoading] = useState(true);
  const [scheduleError, setScheduleError] = useState("");
  const [holidays, setHolidays] = useState([]);
  const [holidaysLoading, setHolidaysLoading] = useState(true);
  const [holidaysError, setHolidaysError] = useState("");
  const [showFullWeek, setShowFullWeek] = useState(false);

  const loadAttendance = useCallback(async () => {
    setAttendanceLoading(true);
    setAttendanceError("");
    try {
      let rows = await hrFetchAll("attendance/", {
        attendance_date: selectedDate,
      });
      if (autoSelectLatestAttendance && !rows.length) {
        const latestResponse = await hrRequest("attendance/", {
          query: {
            attendance_date_to: selectedDate,
            page_size: 1,
          },
        });
        const latestDate = latestResponse.results?.[0]?.attendance_date;
        setAutoSelectLatestAttendance(false);
        if (latestDate && latestDate !== selectedDate) {
          rows = await hrFetchAll("attendance/", {
            attendance_date: latestDate,
          });
          setSelectedDate(latestDate);
        }
      }
      setAttendance(rows);
    } catch (error) {
      console.error("Failed to load attendance overview:", error);
      setAttendance([]);
      if (error.message !== "SESSION_EXPIRED") {
        setAttendanceError(
          error.message || "Unable to load attendance for this date."
        );
      }
    } finally {
      setAttendanceLoading(false);
    }
  }, [autoSelectLatestAttendance, selectedDate]);

  const loadSchedules = useCallback(async () => {
    setScheduleLoading(true);
    setScheduleError("");
    try {
      setSchedules(await hrFetchAll("work-schedules/", { active: "true" }));
    } catch (error) {
      console.error("Failed to load work schedules:", error);
      setSchedules([]);
      if (error.message !== "SESSION_EXPIRED") {
        setScheduleError(error.message || "Unable to load work schedules.");
      }
    } finally {
      setScheduleLoading(false);
    }
  }, []);

  const loadHolidays = useCallback(async () => {
    setHolidaysLoading(true);
    setHolidaysError("");
    try {
      const year = selectedDate.slice(0, 4);
      const response = await hrRequest("public-holidays/", {
        query: { year },
      });
      setHolidays(Array.isArray(response.results) ? response.results : []);
    } catch (error) {
      console.error("Failed to load public holidays:", error);
      setHolidays([]);
      if (error.message !== "SESSION_EXPIRED") {
        setHolidaysError(error.message || "Unable to load public holidays.");
      }
    } finally {
      setHolidaysLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  useEffect(() => {
    loadSchedules();
  }, [loadSchedules]);

  useEffect(() => {
    loadHolidays();
  }, [loadHolidays]);

  const filteredAttendance = useMemo(() => {
    const query = search.trim().toLowerCase();
    return attendance.filter((record) => {
      const name = employeeName(record).toLowerCase();
      const matchesSearch =
        !query ||
        name.includes(query) ||
        String(record.employee__employee_code || "")
          .toLowerCase()
          .includes(query);
      return (
        matchesSearch && (!statusFilter || record.status === statusFilter)
      );
    });
  }, [attendance, search, statusFilter]);

  const schedule = schedules.reduce((best, current) => {
    if (!best) return current;
    const bestDays = best.lines?.length || 0;
    const currentDays = current.lines?.length || 0;
    if (currentDays !== bestDays) {
      return currentDays > bestDays ? current : best;
    }
    return Number(current.hours_per_week) > Number(best.hours_per_week)
      ? current
      : best;
  }, null);
  const scheduleLines = schedule?.lines || [];
  const visibleScheduleLines = showFullWeek
    ? scheduleLines
    : scheduleLines.slice(0, 3);
  const hoursPerWeek = Number(schedule?.hours_per_week) || 0;
  const workWeekLabel =
    Number.isInteger(hoursPerWeek) ? hoursPerWeek : hoursPerWeek.toFixed(1);

  return (
    <main className="hr-time-page">
      <header className="hr-time-heading">
        <div>
          <p className="hr-time-eyebrow">
            Your team, in sync
          </p>
          <h1>Time</h1>
          <p className="hr-time-description">
            Attendance, work schedules and public holidays.
          </p>
        </div>
        <label className="hr-time-date-picker">
          <FiCalendar aria-hidden="true" />
          <span className="hr-time-visually-hidden">Attendance date</span>
          <input
            type="date"
            value={selectedDate}
            onChange={(event) => {
              if (event.target.value) {
                setAutoSelectLatestAttendance(false);
                setSelectedDate(event.target.value);
              }
            }}
          />
        </label>
      </header>

      <section className="hr-time-card hr-time-attendance-card">
        <div className="hr-time-attendance-heading">
          <div className="hr-time-section-title">
            <h2>Attendance</h2>
            <span className="hr-time-count">
              {filteredAttendance.length}{" "}
              {filteredAttendance.length === 1 ? "employee" : "employees"}
            </span>
          </div>
          <div className="hr-time-table-controls">
            <label className="hr-time-search">
              <FiSearch aria-hidden="true" />
              <span className="hr-time-visually-hidden">Search employee</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search employee"
              />
            </label>
            <label className="hr-time-status-filter">
              <span className="hr-time-visually-hidden">Filter by status</span>
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="">All statuses</option>
                {ATTENDANCE_STATUSES.map((status) => (
                  <option key={status.value} value={status.value}>
                    {status.label}
                  </option>
                ))}
              </select>
              <FiChevronDown aria-hidden="true" />
            </label>
          </div>
        </div>

        <div className="hr-time-table-scroll">
          <table className="hr-time-attendance-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Date</th>
                <th>Check in</th>
                <th>Check out</th>
                <th>Worked</th>
                <th>Overtime</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {attendanceLoading ? (
                <tr>
                  <td colSpan="7" className="hr-time-table-message">
                    Loading attendance...
                  </td>
                </tr>
              ) : attendanceError ? (
                <tr>
                  <td colSpan="7" className="hr-time-table-message error">
                    {attendanceError}
                    <button type="button" onClick={loadAttendance}>
                      Try again
                    </button>
                  </td>
                </tr>
              ) : filteredAttendance.length ? (
                filteredAttendance.map((record) => {
                  const name = employeeName(record);
                  const hasTimes = record.check_in && record.check_out;
                  return (
                    <tr key={record.attendance_id}>
                      <td>
                        <div className="hr-time-employee">
                          <span className="hr-time-avatar">{initials(name)}</span>
                          <span className="hr-time-employee-copy">
                            <strong>{name}</strong>
                            <small>
                              {record.employee__employee_code || "Team member"}
                            </small>
                          </span>
                        </div>
                      </td>
                      <td>{formatAttendanceDate(record.attendance_date)}</td>
                      <td>{formatClock(record.check_in)}</td>
                      <td>{formatClock(record.check_out)}</td>
                      <td>{hasTimes ? formatDuration(record.worked_minutes) : "—"}</td>
                      <td className="hr-time-overtime">
                        {formatOvertime(record.overtime_minutes)}
                      </td>
                      <td>
                        <span
                          className={`hr-time-status ${statusTone(record.status)}`}
                        >
                          <i />
                          {statusText(record.status)}
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="7" className="hr-time-table-message">
                    {attendance.length
                      ? "No employees match your search or status."
                      : "No attendance records for this date."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <footer className="hr-time-card-footer">
          <span>
            Showing {filteredAttendance.length} of {attendance.length} employees
          </span>
          <span className="hr-time-daily-label">
            <i aria-hidden="true" />
            Daily overview
          </span>
        </footer>
      </section>

      <div className="hr-time-lower-grid">
        <section className="hr-time-card hr-time-schedule-card">
          {scheduleLoading ? (
            <p className="hr-time-section-message">Loading work schedules...</p>
          ) : scheduleError ? (
            <p className="hr-time-section-message error">
              {scheduleError}
              <button type="button" onClick={loadSchedules}>
                Try again
              </button>
            </p>
          ) : schedule ? (
            <>
              <header className="hr-time-schedule-header">
                <div className="hr-time-schedule-title">
                  <FiClock aria-hidden="true" />
                  <strong>{schedule.name}</strong>
                </div>
                <span className="hr-time-schedule-type">
                  {hoursPerWeek >= 35 ? "Full time" : "Part time"}
                </span>
              </header>
              <p className="hr-time-schedule-meta">
                <span>
                  <FiGlobe aria-hidden="true" />
                  {schedule.timezone_name || "Africa/Cairo"}
                </span>
                <i aria-hidden="true">·</i>
                <span>{workWeekLabel} hours per week</span>
              </p>
              {visibleScheduleLines.length ? (
                <div className="hr-time-week-list">
                  {visibleScheduleLines.map((line) => (
                    <div className="hr-time-week-row" key={line.line_id}>
                      <span>{line.weekday_label}</span>
                      <span className="hr-time-week-hours">
                        {formatScheduleTime(line.start_time)}–
                        {formatScheduleTime(line.end_time)}
                        <i />
                        {line.break_minutes
                          ? `${line.break_minutes} min break`
                          : "No break"}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="hr-time-section-message">
                  No work days are configured for this schedule.
                </p>
              )}
              {scheduleLines.length > 3 && (
                <button
                  type="button"
                  className="hr-time-week-toggle"
                  onClick={() => setShowFullWeek((current) => !current)}
                  aria-expanded={showFullWeek}
                >
                  {showFullWeek ? "Show fewer days" : "View full work week"}
                  {showFullWeek ? <FiChevronDown /> : <FiChevronRight />}
                </button>
              )}
            </>
          ) : (
            <div className="hr-time-section-empty">
              <div className="hr-time-schedule-title">
                <FiClock aria-hidden="true" />
                <strong>Work schedule</strong>
              </div>
              <p>No active work schedule is available.</p>
            </div>
          )}
        </section>

        <section className="hr-time-card hr-time-holidays-card">
          <header className="hr-time-holidays-header">
            <div className="hr-time-schedule-title">
              <FiCalendar aria-hidden="true" />
              <h2>Public holidays</h2>
            </div>
            <p>A little time to recharge.</p>
          </header>
          {holidaysLoading ? (
            <p className="hr-time-section-message">Loading public holidays...</p>
          ) : holidaysError ? (
            <p className="hr-time-section-message error">
              {holidaysError}
              <button type="button" onClick={loadHolidays}>
                Try again
              </button>
            </p>
          ) : holidays.length ? (
            <div className="hr-time-holiday-list">
              {holidays.map((holiday) => {
                const date = formatHolidayDate(holiday.occurs_on || holiday.date);
                return (
                  <div className="hr-time-holiday-row" key={holiday.holiday_id}>
                    <span className="hr-time-holiday-date">
                      <small>{date.month}</small>
                      <strong>{date.day}</strong>
                    </span>
                    <strong className="hr-time-holiday-name">
                      {holiday.name}
                    </strong>
                    <span
                      className={`hr-time-holiday-badge ${
                        holiday.is_recurring ? "recurring" : "yearly"
                      }`}
                    >
                      <i />
                      {holiday.is_recurring ? "Recurring" : "Added yearly"}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="hr-time-section-message">
              No public holidays are listed for this year.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
