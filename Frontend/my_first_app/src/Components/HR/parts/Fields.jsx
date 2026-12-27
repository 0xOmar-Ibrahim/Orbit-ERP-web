import React from "react";
import { ChevronDownIcon } from "./Icons";

export function Field({ label, required, error, full, children }) {
  return (
    <label className={`hr-field${full ? " hr-field-full" : ""}${error ? " hr-has-error" : ""}`}>
      <span className="hr-field-label">
        {label}
        {required && <span className="hr-req"> *</span>}
      </span>
      {children}
      {error && <span className="hr-field-error">{error}</span>}
    </label>
  );
}

export function TextInput({ value, onChange, placeholder, type = "text", ...rest }) {
  return (
    <input
      className="hr-input"
      type={type}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      {...rest}
    />
  );
}

/**
 * options: [{ value, label }] or [{ group, options: [{value,label}] }]
 */
export function Select({ value, onChange, options, placeholder }) {
  const renderOption = (o) => (
    <option key={o.value} value={o.value}>
      {o.label}
    </option>
  );

  return (
    <span className="hr-select-wrap">
      <select
        className={`hr-input hr-select${value === "" || value === null || value === undefined ? " hr-is-placeholder" : ""}`}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((o) =>
          o.group ? (
            <optgroup key={o.group} label={o.group}>
              {o.options.map(renderOption)}
            </optgroup>
          ) : (
            renderOption(o)
          ),
        )}
      </select>
      <ChevronDownIcon size={16} className="hr-select-chevron" />
    </span>
  );
}

export function TextArea({ value, onChange, placeholder }) {
  return (
    <textarea
      className="hr-input hr-textarea"
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
