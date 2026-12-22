import React, { useEffect, useRef } from "react";
import RecruitIcon from "./RecruitIcon";

/** Dialog from the design: focus trap, Escape / backdrop to close, body scroll lock */
export function RecruitModal({
  title,
  subtitle,
  children,
  onClose,
  variant = "default",
}) {
  const formVariant = variant === "applicant" || variant === "hire";
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const previous = document.activeElement;
    const node = ref.current;
    const getItems = () =>
      Array.from(node.querySelectorAll('button, input, select, textarea, a[href], [tabindex="0"]')).filter(
        (x) => !x.hasAttribute("disabled") && x.getAttribute("type") !== "hidden" && x.offsetParent !== null
      );
    getItems()[0]?.focus();

    const handler = (e) => {
      if (e.key === "Escape") closeRef.current();
      if (e.key === "Tab") {
        const items = getItems();
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };

    document.addEventListener("keydown", handler);
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handler);
      document.body.style.overflow = old;
      previous?.focus?.();
    };
  }, []);

  return (
    <div
      className={`rb-overlay ${formVariant ? "rb-applicant-overlay" : ""}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="rb-modal-title"
        className={`rb-dialog ${formVariant ? "rb-applicant-dialog" : ""}`}
      >
        <div className="rb-dialog-head">
          <div>
            <h2 id="rb-modal-title">{title}</h2>
            <p>{subtitle}</p>
          </div>
          <button type="button" aria-label="Close dialog" className="rb-btn rb-btn-secondary rb-btn-icon" onClick={onClose}>
            <RecruitIcon name="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function RecruitField({ label, required, error, children, full = false }) {
  return (
    <div className={full ? "rb-span-2" : ""}>
      <label className="rb-label">
        <span>
          {label}
          {required && <span className="rb-req">*</span>}
        </span>
        {children}
      </label>
      {error && (
        <p role="alert" className="rb-error">
          {error}
        </p>
      )}
    </div>
  );
}
