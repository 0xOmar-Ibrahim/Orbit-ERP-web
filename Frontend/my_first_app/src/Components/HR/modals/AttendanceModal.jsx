import React, { useState } from "react";
import Modal from "../parts/Modal";
import { Field, Select, TextArea, TextInput } from "../parts/Fields";
import { combineDateTime, isoDay, toTimeInput } from "../hrFormat";

const NO_TIME_STATUSES = ["absent", "on_leave", "holiday"];

/** Add (record = null) or edit an attendance record */
export default function AttendanceModal({ employee, record, options, onClose, onSave, onDelete }) {
  const editing = Boolean(record);
  const [date, setDate] = useState(record?.attendance_date || isoDay(new Date()));
  const [checkIn, setCheckIn] = useState(toTimeInput(record?.check_in));
  const [checkOut, setCheckOut] = useState(toTimeInput(record?.check_out));
  const [status, setStatus] = useState(record?.status || "");
  const [notes, setNotes] = useState(record?.notes || "");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const needsTime = !NO_TIME_STATUSES.includes(status);

  const submit = async () => {
    const e = {};
    if (!date) e.attendance_date = "Date is required";
    if (!status) e.status = "Select a status";
    if (needsTime && !checkIn) e.check_in = "Enter a check-in time";
    if (checkOut && !checkIn) e.check_in = "Check-in is required when check-out is set";
    if (checkIn && checkOut && checkOut <= checkIn) e.check_out = "Must be after check in";
    setErrors(e);
    setFormError("");
    if (Object.keys(e).length) return;

    const payload = {
      employee_id: employee.employee_id,
      attendance_date: date,
      check_in: checkIn ? combineDateTime(date, checkIn) : null,
      check_out: checkOut ? combineDateTime(date, checkOut) : null,
      status,
      notes: notes.trim(),
    };
    if (editing) payload.attendance_id = record.attendance_id;

    setSaving(true);
    try {
      await onSave(payload, editing);
    } catch (err) {
      setErrors(err.fields || {});
      setFormError(err.message);
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm("Delete this attendance record? This can't be undone.")) return;
    setSaving(true);
    try {
      await onDelete(record);
    } catch (err) {
      setFormError(err.message);
      setSaving(false);
    }
  };

  return (
    <Modal
      eyebrow={employee.name}
      title={editing ? "Edit attendance" : "Add attendance"}
      saving={saving}
      error={formError}
      onClose={onClose}
      onSubmit={submit}
      onDelete={editing ? remove : undefined}
    >
      <div className="hr-form-grid">
        <Field label="Date" required error={errors.attendance_date}>
          <TextInput type="date" value={date} onChange={setDate} />
        </Field>
        <Field label="Status" required error={errors.status}>
          <Select
            value={status}
            onChange={setStatus}
            options={options.attendance_statuses || []}
            placeholder="Select status"
          />
        </Field>
        <Field label="Check in" required={needsTime} error={errors.check_in}>
          <TextInput type="time" value={checkIn} onChange={setCheckIn} />
        </Field>
        <Field label="Check out" error={errors.check_out}>
          <TextInput type="time" value={checkOut} onChange={setCheckOut} />
        </Field>
        <Field label="Notes (optional)" full error={errors.notes}>
          <TextArea value={notes} onChange={setNotes} placeholder="Add any context about this attendance record..." />
        </Field>
      </div>
    </Modal>
  );
}
