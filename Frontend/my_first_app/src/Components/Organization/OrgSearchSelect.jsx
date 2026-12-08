import React, { useState } from "react";
import OrgIcon from "./OrgIcon";

/** The design's SearchSelect: type to filter, pick from the list */
export default function OrgSearchSelect({ label, value, onChange, options, placeholder, error }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const listId = `options-${label}`;
  const matches = options.filter((o) => o.label.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="org-select">
      <label className="org-label">{label}</label>
      <div className="org-select-box">
        <input
          aria-label={label}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-invalid={!!error}
          className="org-input org-input-select"
          placeholder={placeholder}
          value={open ? query : options.find((o) => o.value === value)?.label || ""}
          onFocus={() => {
            setOpen(true);
            setQuery("");
          }}
          onChange={(e) => setQuery(e.target.value)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              setOpen(false);
            }
            if (e.key === "Enter" && open) {
              e.preventDefault();
              if (matches[0]) onChange(matches[0].value);
              setOpen(false);
            }
          }}
        />
        <OrgIcon name="chevron" className="org-select-chevron" />
      </div>
      {open && (
        <div id={listId} role="listbox" className="org-options">
          {matches.map((o) => (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected={value === o.value}
              className="org-option"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange(o.value);
                setOpen(false);
              }}
            >
              {o.label}
              {value === o.value && <OrgIcon name="check" />}
            </button>
          ))}
          {!matches.length && <p className="org-no-matches">No matches found.</p>}
        </div>
      )}
      {error && <p className="org-select-error">{error}</p>}
    </div>
  );
}
