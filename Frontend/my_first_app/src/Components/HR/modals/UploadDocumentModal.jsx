import React, { useRef, useState } from "react";
import Modal from "../parts/Modal";
import { Field, Select, TextInput } from "../parts/Fields";
import { UploadIcon } from "../parts/Icons";

const ACCEPT = [".pdf", ".jpg", ".jpeg", ".png"];
const MAX_BYTES = 10 * 1024 * 1024;

export default function UploadDocumentModal({ employee, options, onClose, onSave }) {
  const [type, setType] = useState("");
  const [name, setName] = useState("");
  const [expiry, setExpiry] = useState("");
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);

  const pick = (f) => {
    if (!f) return;
    const ext = `.${f.name.split(".").pop().toLowerCase()}`;
    if (!ACCEPT.includes(ext)) {
      setErrors((e) => ({ ...e, file: "Only PDF, JPG or PNG files are allowed" }));
      return;
    }
    if (f.size > MAX_BYTES) {
      setErrors((e) => ({ ...e, file: "File is larger than 10 MB" }));
      return;
    }
    setErrors(({ file: _ignored, ...rest }) => rest);
    setFile(f);
    if (!name) setName(f.name.replace(/\.[^.]+$/, ""));
  };

  const submit = async () => {
    const e = {};
    if (!type) e.document_type = "Select a document type";
    if (!name.trim()) e.document_name = "Document name is required";
    if (!file) e.file = "Choose a file to upload";
    setErrors(e);
    setFormError("");
    if (Object.keys(e).length) return;

    const form = new FormData();
    form.append("employee_id", employee.employee_id);
    form.append("document_type", type);
    form.append("document_name", name.trim());
    if (expiry) form.append("expiry_date", expiry);
    form.append("file", file);

    setSaving(true);
    try {
      await onSave(form);
    } catch (err) {
      setErrors(err.fields || {});
      setFormError(err.message);
      setSaving(false);
    }
  };

  return (
    <Modal
      eyebrow={employee.name}
      title="Upload document"
      submitLabel="Upload & save"
      saving={saving}
      error={formError}
      onClose={onClose}
      onSubmit={submit}
    >
      <div className="hr-form-stack">
        <Field label="Document type" required error={errors.document_type}>
          <Select
            value={type}
            onChange={setType}
            options={options.document_types || []}
            placeholder="Select document type"
          />
        </Field>
        <Field label="Document name" required error={errors.document_name}>
          <TextInput value={name} onChange={setName} placeholder="e.g. National ID – front & back" maxLength={200} />
        </Field>
        <Field label="Expiry date" error={errors.expiry_date}>
          <TextInput type="date" value={expiry} onChange={setExpiry} />
        </Field>

        <div
          className={`hr-dropzone${dragging ? " hr-is-dragging" : ""}${errors.file ? " hr-has-error" : ""}`}
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            pick(e.dataTransfer.files[0]);
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && fileRef.current?.click()}
        >
          <UploadIcon size={20} />
          <strong>{file ? file.name : "Choose a file"}</strong>
          <small>
            {file
              ? `${(file.size / 1024 / 1024).toFixed(2)} MB · click to replace`
              : "or drag and drop PDF, JPG or PNG · max 10 MB"}
          </small>
          <input
            ref={fileRef}
            type="file"
            accept={ACCEPT.join(",")}
            hidden
            onChange={(e) => pick(e.target.files?.[0])}
          />
        </div>
        {errors.file && <span className="hr-field-error">{errors.file}</span>}
      </div>
    </Modal>
  );
}
