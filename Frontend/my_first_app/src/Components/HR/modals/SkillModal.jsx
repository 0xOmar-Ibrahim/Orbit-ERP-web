import React, { useMemo, useState } from "react";
import Modal from "../parts/Modal";
import { Field, Select, TextInput } from "../parts/Fields";

/** Add (employeeSkill = null) or edit an employee skill */
export default function SkillModal({ employee, employeeSkill, existingSkillIds, options, onClose, onSave }) {
  const editing = Boolean(employeeSkill);
  const [skillId, setSkillId] = useState(employeeSkill ? String(employeeSkill.skill_id) : "");
  const [categoryId, setCategoryId] = useState("");
  const [level, setLevel] = useState(employeeSkill ? String(employeeSkill.level) : "");
  const [years, setYears] = useState(employeeSkill ? String(employeeSkill.years_experience) : "");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // Skills grouped by category, filtered by the chosen category, hiding ones the employee already has
  const skillOptions = useMemo(() => {
    const groups = {};
    (options.skills || [])
      .filter((s) => !categoryId || String(s.skill_category_id) === categoryId)
      .filter((s) => editing || !existingSkillIds.includes(s.skill_id))
      .forEach((s) => {
        const group = s.skill_category__name || "Other";
        (groups[group] = groups[group] || []).push({ value: String(s.skill_id), label: s.name });
      });
    return Object.entries(groups).map(([group, opts]) => ({ group, options: opts }));
  }, [options.skills, categoryId, editing, existingSkillIds]);

  const categories = (options.skill_categories || []).map((c) => ({
    value: String(c.skill_category_id),
    label: c.name,
  }));
  const levels = (options.skill_levels || []).map((l) => ({ value: String(l.value), label: l.label }));

  const submit = async () => {
    const e = {};
    if (!skillId) e.skill = "Select a skill";
    if (!level) e.level = "Select a level";
    const y = Number(years);
    if (years === "" || Number.isNaN(y) || y < 0 || y > 60) e.years_experience = "Enter years of experience (0–60)";
    setErrors(e);
    setFormError("");
    if (Object.keys(e).length) return;

    const payload = {
      employee: employee.employee_id,
      skill: Number(skillId),
      level: Number(level),
      years_experience: y,
    };
    if (editing) payload.employee_skill_id = employeeSkill.employee_skill_id;

    setSaving(true);
    try {
      await onSave(payload, editing);
    } catch (err) {
      const fields = err.fields || {};
      if (fields.non_field_errors) fields.skill = "This employee already has this skill";
      setErrors(fields);
      setFormError(fields.non_field_errors ? "This employee already has this skill." : err.message);
      setSaving(false);
    }
  };

  return (
    <Modal
      eyebrow={employee.name}
      title={editing ? "Edit skill" : "Add skill"}
      saving={saving}
      error={formError}
      onClose={onClose}
      onSubmit={submit}
    >
      <div className="hr-form-grid">
        {!editing && (
          <Field label="Category" full>
            <Select
              value={categoryId}
              onChange={(v) => {
                setCategoryId(v);
                setSkillId("");
              }}
              options={[{ value: "", label: "All categories" }, ...categories]}
            />
          </Field>
        )}
        <Field label="Skill name" required full error={errors.skill}>
          <Select
            value={skillId}
            onChange={setSkillId}
            options={skillOptions}
            placeholder={skillOptions.length ? "Search and select a skill" : "No skills available — add skills in the HR settings first"}
          />
        </Field>
        <Field label="Level" required error={errors.level}>
          <Select value={level} onChange={setLevel} options={levels} placeholder="Select level" />
        </Field>
        <Field label="Years of experience" required error={errors.years_experience}>
          <TextInput type="number" min="0" max="60" value={years} onChange={setYears} placeholder="0" />
        </Field>
      </div>
    </Modal>
  );
}
