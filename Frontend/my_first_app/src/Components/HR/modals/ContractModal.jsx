import React, { useState } from "react";
import Modal from "../parts/Modal";
import { Field, Select, TextInput } from "../parts/Fields";

const CURRENCIES = ["EGP", "USD", "EUR", "GBP", "SAR", "AED"].map((c) => ({ value: c, label: c }));

const makeContractNumber = (startDate) => {
  const year = (startDate || "").slice(0, 4) || new Date().getFullYear();
  return `CTR-${year}-${String(Date.now()).slice(-6)}`;
};

/** Add (contract = null) or edit an employment contract */
export default function ContractModal({ employee, contract, options, onClose, onSave, onDelete }) {
  const editing = Boolean(contract);
  const [form, setForm] = useState({
    contract_number: contract?.contract_number || "",
    contract_type: contract?.contract_type || "",
    position_id: contract?.position_id ? String(contract.position_id) : "",
    start_date: contract?.start_date || "",
    end_date: contract?.end_date || "",
    schedule_id: contract?.schedule_id ? String(contract.schedule_id) : "",
    status: contract?.status || "draft",
    wage: contract?.wage ? String(contract.wage) : "",
    currency: contract?.currency || "EGP",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  const validate = () => {
    const e = {};
    if (!form.contract_type) e.contract_type = "Select a contract type";
    if (!form.start_date) e.start_date = "Start date is required";
    if (form.end_date && form.start_date && form.end_date <= form.start_date) e.end_date = "End date must be after start date";
    if (form.contract_type === "fixed_term" && !form.end_date) e.end_date = "Fixed-term contracts need an end date";
    const wage = Number(form.wage);
    if (form.wage === "" || Number.isNaN(wage) || wage < 0) e.wage = "Enter a valid annual salary";
    if (!form.status) e.status = "Select a status";
    return e;
  };

  const submit = async () => {
    const e = validate();
    setErrors(e);
    setFormError("");
    if (Object.keys(e).length) return;

    const payload = {
      contract_number: form.contract_number.trim() || makeContractNumber(form.start_date),
      employee_id: employee.employee_id,
      contract_type: form.contract_type,
      start_date: form.start_date,
      end_date: form.end_date || null,
      position_id: form.position_id ? Number(form.position_id) : null,
      schedule_id: form.schedule_id ? Number(form.schedule_id) : null,
      wage: Number(form.wage).toFixed(2),
      currency: form.currency,
      status: form.status,
    };
    if (editing) payload.contract_id = contract.contract_id;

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
    if (!window.confirm(`Delete contract ${contract.contract_number}? This can't be undone.`)) return;
    setSaving(true);
    try {
      await onDelete(contract);
    } catch (err) {
      setFormError(err.message);
      setSaving(false);
    }
  };

  const positions = (options.positions || []).map((p) => ({ value: String(p.position_id), label: p.title }));
  const schedules = (options.schedules || []).map((s) => ({ value: String(s.schedule_id), label: s.name }));

  return (
    <Modal
      eyebrow={employee.name}
      title={editing ? "Edit contract" : "Add contract"}
      saving={saving}
      error={formError}
      onClose={onClose}
      onSubmit={submit}
      onDelete={editing ? remove : undefined}
    >
      <div className="hr-form-grid">
        <Field label="Contract type" required error={errors.contract_type}>
          <Select
            value={form.contract_type}
            onChange={set("contract_type")}
            options={options.contract_types || []}
            placeholder="Select contract type"
          />
        </Field>
        <Field label="Position" error={errors.position_id}>
          <Select
            value={form.position_id}
            onChange={set("position_id")}
            options={[{ value: "", label: "No position" }, ...positions]}
          />
        </Field>
        <Field label="Start date" required error={errors.start_date}>
          <TextInput type="date" value={form.start_date} onChange={set("start_date")} />
        </Field>
        <Field label="End date" error={errors.end_date}>
          <TextInput type="date" value={form.end_date} onChange={set("end_date")} />
        </Field>
        <Field label="Work schedule" error={errors.schedule_id}>
          <Select
            value={form.schedule_id}
            onChange={set("schedule_id")}
            options={[{ value: "", label: "No schedule" }, ...schedules]}
          />
        </Field>
        <Field label="Status" required error={errors.status}>
          <Select value={form.status} onChange={set("status")} options={options.contract_statuses || []} />
        </Field>
        <Field label="Annual salary" required error={errors.wage}>
          <TextInput type="number" min="0" step="0.01" value={form.wage} onChange={set("wage")} placeholder="0.00" />
        </Field>
        <Field label="Currency" required error={errors.currency}>
          <Select value={form.currency} onChange={set("currency")} options={CURRENCIES} />
        </Field>
        <Field label="Contract number" full error={errors.contract_number}>
          <TextInput
            value={form.contract_number}
            onChange={set("contract_number")}
            placeholder="Leave empty to generate automatically (e.g. CTR-2025-123456)"
            maxLength={40}
          />
        </Field>
      </div>
    </Modal>
  );
}
