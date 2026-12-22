"""
Query logic for the HR dashboard.

Nothing in this module touches request/response objects, so every function can
be unit-tested and reused (reports, exports, scheduled emails).

Conventions
-----------
* "Headcount" = employees whose hire_date <= day and who have not left yet.
  termination_date is the LAST working day, so an employee is still counted on
  that day when we ask "who is employed today" (through_last_day=True) but is
  counted as gone for a month-end snapshot that falls on that day, which keeps
  headcount(M) = headcount(M-1) + hires(M) - exits(M).
* All month buckets are keyed "YYYY-MM" and always returned in full (months
  with no rows are zero-filled).
* Money is returned as strings with two decimals, never floats.
"""
import calendar
from datetime import date, datetime, timedelta
from decimal import Decimal

from django.db.models import Count, Exists, OuterRef, Q, Sum
from django.db.models.functions import TruncMonth

from apps.accounts.models import Employee, RegistrationRequest
from apps.hr.models import (
    Applicant,
    Appraisal,
    Attendance,
    EmployeeDocument,
    EmploymentContract,
    LeaveRequest,
    Payroll,
    PublicHoliday,
    RecruitmentJob,
    WorkScheduleLine,
)

DOCUMENT_WARNING_DAYS = 30
CONTRACT_WARNING_DAYS = 45
ZERO = Decimal("0.00")


# ---- date helpers -----------------------------------------------------------
def month_end(d):
    return date(d.year, d.month, calendar.monthrange(d.year, d.month)[1])


def add_months(d, n):
    """First day of the month that is `n` months away from d's month."""
    total = d.year * 12 + (d.month - 1) + n
    return date(total // 12, total % 12 + 1, 1)


def last_n_months(ref, n):
    """First days of the n months ending with ref's month, oldest first."""
    first = add_months(ref, -(n - 1))
    return [add_months(first, i) for i in range(n)]


def month_key(d):
    return d.strftime("%Y-%m")


def model_weekday(d):
    """WorkScheduleLine.Weekday uses Saturday=0, Sunday=1 ... Friday=6.
    Python's date.weekday() uses Monday=0 ... Sunday=6."""
    return (d.weekday() + 2) % 7


def is_public_holiday(day):
    return PublicHoliday.objects.filter(
        Q(date=day) | Q(is_recurring=True, date__month=day.month, date__day=day.day)
    ).exists()


# ---- employee querysets ----------------------------------------------------
def employees(branch_id=None):
    qs = Employee.objects.all()
    return qs.filter(branch_id=branch_id) if branch_id else qs


def current_staff(branch_id=None):
    """Everyone who is not terminated (active, on leave, suspended)."""
    return employees(branch_id).exclude(
        employment_status=Employee.EmploymentStatus.TERMINATED
    )


def _employed_q(day, through_last_day):
    end_lookup = "termination_date__gte" if through_last_day else "termination_date__gt"
    return Q(hire_date__lte=day) & (
        Q(termination_date__isnull=True) | Q(**{end_lookup: day})
    )


def employed_on(qs, day, through_last_day=True):
    return qs.filter(_employed_q(day, through_last_day))


def headcount_series(months, ref, branch_id=None):
    """Headcount at the end of each month, in ONE query. The month that
    contains `ref` is measured at `ref` itself, never in the future."""
    aggs = {}
    for i, m in enumerate(months):
        end = min(month_end(m), ref)
        aggs[f"m{i}"] = Count("pk", filter=_employed_q(end, end == ref))
    row = employees(branch_id).aggregate(**aggs)
    return [row[f"m{i}"] for i in range(len(months))]


def monthly_counts(qs, field, months, ref):
    """Rows per month for a date field (hire_date / termination_date)."""
    upper = min(month_end(months[-1]), ref)
    rows = (
        qs.filter(**{f"{field}__gte": months[0], f"{field}__lte": upper})
        .annotate(m=TruncMonth(field))
        .values("m")
        .annotate(c=Count("pk"))
        .order_by()
    )
    found = {}
    for r in rows:
        m = r["m"].date() if isinstance(r["m"], datetime) else r["m"]
        found[m] = r["c"]
    return [found.get(m, 0) for m in months]


# ---- attendance --------------------------------------------------------------
def attendance_summary(day, branch_id=None):
    """Donut + legend. Employees with no attendance row are only counted as
    absent when they are scheduled to work that weekday, it is not a public
    holiday and they are not on approved leave. Employees without a schedule
    are never counted absent (we cannot know whether they should be in)."""
    S = Attendance.AttendanceStatus
    staff = employed_on(employees(branch_id), day)
    total = staff.count()
    rows = Attendance.objects.filter(attendance_date=day, employee__in=staff)
    by_status = {
        r["status"]: r["c"]
        for r in rows.values("status").annotate(c=Count("pk")).order_by()
    }
    checked_in = rows.filter(check_in__isnull=False).count()

    holiday = is_public_holiday(day)
    absent_no_row = on_leave_no_row = 0
    if not holiday:
        scheduled = WorkScheduleLine.objects.filter(
            schedule_id=OuterRef("schedule_id"), weekday=model_weekday(day)
        )
        has_row = Attendance.objects.filter(
            employee_id=OuterRef("pk"), attendance_date=day
        )
        on_leave = LeaveRequest.objects.filter(
            employee_id=OuterRef("pk"),
            status=LeaveRequest.LeaveStatus.APPROVED,
            date_from__lte=day,
            date_to__gte=day,
        )
        pending = staff.annotate(
            scheduled=Exists(scheduled),
            has_row=Exists(has_row),
            on_leave_today=Exists(on_leave),
        ).filter(scheduled=True, has_row=False)
        on_leave_no_row = pending.filter(on_leave_today=True).count()
        absent_no_row = pending.filter(on_leave_today=False).count()

    return {
        "date": day.isoformat(),
        "is_public_holiday": holiday,
        "total_employees": total,
        "checked_in": checked_in,
        "rate": round(checked_in / total * 100, 1) if total else None,
        "breakdown": {
            "present": by_status.get(S.PRESENT, 0) + by_status.get(S.HALF_DAY, 0),
            "late": by_status.get(S.LATE, 0),
            "on_leave": by_status.get(S.ON_LEAVE, 0) + on_leave_no_row,
            "absent": by_status.get(S.ABSENT, 0) + absent_no_row,
            "holiday": by_status.get(S.HOLIDAY, 0),
        },
    }


def attendance_daily(day, days, branch_id=None):
    """The last `days` dates (up to `day`) that have attendance rows. Using
    real data instead of a calendar means weekends and holidays never show
    up as empty bars."""
    base = Attendance.objects.filter(attendance_date__lte=day)
    if branch_id:
        base = base.filter(employee__branch_id=branch_id)
    dates = sorted(
        base.order_by("-attendance_date")
        .values_list("attendance_date", flat=True)
        .distinct()[:days]
    )
    if not dates:
        return []
    checked = dict(
        base.filter(attendance_date__in=dates, check_in__isnull=False)
        .values_list("attendance_date")
        .annotate(c=Count("pk"))
        .order_by()
    )
    aggs = {f"d{i}": Count("pk", filter=_employed_q(d, True)) for i, d in enumerate(dates)}
    employed = employees(branch_id).aggregate(**aggs)
    out = []
    for i, d in enumerate(dates):
        n, e = checked.get(d, 0), employed[f"d{i}"]
        out.append({
            "date": d.isoformat(),
            "checked_in": n,
            "employed": e,
            "rate": round(n / e * 100, 1) if e else None,
        })
    return out


# ---- hires / exits / turnover ------------------------------------------------
def hires_exits(n, ref, branch_id=None):
    months = last_n_months(ref, n)
    qs = employees(branch_id)
    hires = monthly_counts(qs, "hire_date", months, ref)
    exits = monthly_counts(qs, "termination_date", months, ref)
    return {
        "months": [month_key(m) for m in months],
        "hires": hires,
        "exits": exits,
        "totals": {"hires": sum(hires), "exits": sum(exits), "net": sum(hires) - sum(exits)},
    }


def _turnover(last_month, ref, branch_id):
    """Exits in the 12 months ending at `last_month` divided by the average of
    the opening and closing headcount of that window."""
    months = last_n_months(last_month, 12)
    exits = sum(monthly_counts(employees(branch_id), "termination_date", months, ref))
    opening, closing = headcount_series(
        [add_months(months[0], -1), months[-1]], ref, branch_id
    )
    avg = (opening + closing) / 2
    return (round(exits / avg * 100, 1) if avg else None), exits


# ---- payroll -------------------------------------------------------------------
def _payroll_qs(months, ref, branch_id):
    qs = Payroll.objects.exclude(status=Payroll.PayrollStatus.CANCELLED).filter(
        period_end__gte=months[0], period_end__lte=min(month_end(months[-1]), month_end(ref))
    )
    if branch_id:
        qs = qs.filter(employee__branch_id=branch_id)
    return qs


def _payroll_totals(months, ref, currency, branch_id):
    qs = _payroll_qs(months, ref, branch_id).filter(currency=currency)
    rows = (
        qs.annotate(m=TruncMonth("period_end"))
        .values("m")
        .annotate(total=Sum("net_pay"))
        .order_by()
    )
    found = {}
    for r in rows:
        m = r["m"].date() if isinstance(r["m"], datetime) else r["m"]
        found[m] = r["total"] or ZERO
    return [found.get(m, ZERO) for m in months]


def payroll_trend(n, ref, currency, branch_id=None):
    months = last_n_months(ref, n)
    totals = _payroll_totals(months, ref, currency, branch_id)
    current = _payroll_qs(months[-1:], ref, branch_id).filter(currency=currency)
    status_counts = {
        r["status"]: r["c"]
        for r in current.values("status").annotate(c=Count("pk")).order_by()
    }
    mixed = _payroll_qs(months, ref, branch_id).exclude(currency=currency).exists()
    return {
        "currency": currency,
        "months": [month_key(m) for m in months],
        "totals": [f"{t:.2f}" for t in totals],
        "current": {
            "month": month_key(months[-1]),
            "total": f"{totals[-1]:.2f}",
            "status_counts": status_counts,
        },
        # True when other currencies exist in the same period and were NOT added.
        "other_currencies_present": mixed,
    }


# ---- workforce mix / departments ------------------------------------------------
def _choice_label(choices, value):
    try:
        return choices(value).label
    except ValueError:
        return value


def _group(qs, field, choices):
    rows = qs.values(field).annotate(c=Count("pk")).order_by("-c")
    return [
        {"key": r[field], "label": _choice_label(choices, r[field]), "count": r["c"]}
        for r in rows
    ]


def workforce_mix(branch_id=None):
    qs = current_staff(branch_id)
    branches = (
        qs.values("branch_id", "branch__branch_name")
        .annotate(c=Count("pk"))
        .order_by("-c")
    )
    return {
        "total": qs.count(),
        "employment_type": _group(qs, "employment_type", Employee.EmploymentType),
        "gender": _group(qs, "gender", Employee.Gender),
        "status": _group(qs, "employment_status", Employee.EmploymentStatus),
        "branch": [
            {
                "key": r["branch_id"],
                "label": r["branch__branch_name"] or "Unassigned",
                "count": r["c"],
            }
            for r in branches
        ],
    }


def headcount_by_department(branch_id=None):
    rows = (
        current_staff(branch_id)
        .values("department_id", "department__department_name")
        .annotate(c=Count("pk"))
        .order_by("-c", "department__department_name")
    )
    items = [
        {
            "key": r["department_id"],
            "label": r["department__department_name"] or "Unassigned",
            "count": r["c"],
        }
        for r in rows
    ]
    return {"total": sum(i["count"] for i in items), "items": items}


# ---- recruitment ---------------------------------------------------------------------
FUNNEL_STAGES = ("new", "screening", "interview", "offer", "hired")


def hiring_pipeline():
    """Candidates of OPEN jobs. RecruitmentJob has no branch, so this block
    ignores the branch filter. Refused candidates are not part of the funnel."""
    jobs = RecruitmentJob.objects.filter(status=RecruitmentJob.JobStatus.OPEN)
    counts = {
        r["stage"]: r["c"]
        for r in Applicant.objects.filter(job__in=jobs)
        .values("stage")
        .annotate(c=Count("pk"))
        .order_by()
    }
    stages = [
        {"key": s, "label": s.capitalize(), "count": counts.get(s, 0)}
        for s in FUNNEL_STAGES
    ]
    return {
        "open_jobs": jobs.count(),
        "open_positions": jobs.aggregate(n=Sum("openings"))["n"] or 0,
        "candidates": sum(s["count"] for s in stages),
        "stages": stages,
    }


# ---- needs your attention --------------------------------------------------------
def attention(today, branch_id=None):
    """Counts only. The frontend turns each key into a row and links it to the
    matching list page (same filters as below)."""
    TERMINATED = Employee.EmploymentStatus.TERMINATED
    docs = EmployeeDocument.objects.filter(
        expiry_date__gte=today,
        expiry_date__lte=today + timedelta(days=DOCUMENT_WARNING_DAYS),
    ).exclude(employee__employment_status=TERMINATED)
    contracts = EmploymentContract.objects.filter(
        status=EmploymentContract.ContractStatus.RUNNING,
        end_date__gte=today,
        end_date__lte=today + timedelta(days=CONTRACT_WARNING_DAYS),
    )
    appraisals = Appraisal.objects.filter(status=Appraisal.AppraisalStatus.IN_PROGRESS)
    payrolls = Payroll.objects.filter(status=Payroll.PayrollStatus.DRAFT)
    if branch_id:
        docs = docs.filter(employee__branch_id=branch_id)
        contracts = contracts.filter(employee__branch_id=branch_id)
        appraisals = appraisals.filter(employee__branch_id=branch_id)
        payrolls = payrolls.filter(employee__branch_id=branch_id)
    # RegistrationRequest has no branch, so it ignores the branch filter.
    data = {
        "registration_requests_pending": RegistrationRequest.objects.filter(
            status=RegistrationRequest.Status.PENDING
        ).count(),
        "documents_expiring": docs.count(),
        "contracts_ending": contracts.count(),
        "appraisals_in_progress": appraisals.count(),
        "payroll_drafts": payrolls.count(),
    }
    data["total"] = sum(data.values())
    return data


# ---- KPI tiles ---------------------------------------------------------------------------
def kpis(ref, n, currency, branch_id=None):
    months = last_n_months(ref, n)
    ref_month = ref.replace(day=1)

    # Headcount: one extra leading point so we can show "+X this month".
    hc = headcount_series([add_months(months[0], -1)] + months, ref, branch_id)
    headcount = {"value": hc[-1], "delta_month": hc[-1] - hc[-2], "series": hc[1:]}

    # Attendance today versus the average of the previous days in the window.
    today = attendance_summary(ref, branch_id)
    daily = attendance_daily(ref, 6, branch_id)
    previous = [
        d["rate"] for d in daily if d["date"] != ref.isoformat() and d["rate"] is not None
    ]
    delta_pts = None
    if today["rate"] is not None and previous:
        delta_pts = round(today["rate"] - sum(previous) / len(previous), 1)
    attendance = {
        "rate": today["rate"],
        "checked_in": today["checked_in"],
        "total_employees": today["total_employees"],
        "delta_pts": delta_pts,
        "series": [d["rate"] for d in daily],
    }

    # Turnover over the last 12 months versus the 12 months before.
    rate, exits = _turnover(ref_month, ref, branch_id)
    prev_rate, _ = _turnover(add_months(ref_month, -12), ref, branch_id)
    turnover = {
        "rate": rate,
        "exits": exits,
        "delta_pts": round(rate - prev_rate, 1) if None not in (rate, prev_rate) else None,
    }

    # Payroll of the reference month versus the month before.
    pay_months = last_n_months(ref, max(n, 2))
    totals = _payroll_totals(pay_months, ref, currency, branch_id)
    current = _payroll_qs(pay_months[-1:], ref, branch_id).filter(currency=currency)
    statuses = sorted(set(current.values_list("status", flat=True)))
    delta_pct = None
    if totals[-2] > 0:
        delta_pct = round(float((totals[-1] - totals[-2]) / totals[-2] * 100), 1)
    payroll = {
        "currency": currency,
        "month": month_key(pay_months[-1]),
        "total": f"{totals[-1]:.2f}",
        "delta_pct": delta_pct,
        "statuses": statuses,
        "series": [f"{t:.2f}" for t in totals[-n:]],
    }
    return {"headcount": headcount, "attendance": attendance, "turnover": turnover, "payroll": payroll}


# ---- everything in one response -------------------------------------------------------
def overview(ref, n, days, currency, branch_id=None):
    return {
        "as_of": ref.isoformat(),
        "range": n,
        "branch": branch_id,
        "kpis": kpis(ref, n, currency, branch_id),
        "attendance": {
            **attendance_summary(ref, branch_id),
            "daily": attendance_daily(ref, days, branch_id),
        },
        "attention": attention(ref, branch_id),
        "hires_exits": hires_exits(n, ref, branch_id),
        "workforce_mix": workforce_mix(branch_id),
        "headcount_by_department": headcount_by_department(branch_id),
        "payroll_trend": payroll_trend(n, ref, currency, branch_id),
        "hiring_pipeline": hiring_pipeline(),
    }