import React from "react";
import { SectionHeader } from "../parts/Common";
import { ArrowRightIcon } from "../parts/Icons";
import { formatDate, fullName, labelFor } from "../hrFormat";

export default function HistoryTab({ history, options }) {
  return (
    <div className="hr-page">
      <SectionHeader
        eyebrow="Audit trail"
        title="History"
        description="A read-only timeline of changes to this employee profile."
      />

      <section className="hr-card hr-timeline">
        {history.length === 0 && <div className="hr-empty">No career changes recorded yet.</div>}

        {history.map((h) => {
          const recordedBy = fullName(h.recorded_by__first_name, h.recorded_by__last_name);
          return (
            <article key={h.history_id} className="hr-timeline-item">
              <span className="hr-timeline-date">{formatDate(h.change_date)}</span>
              <span className="hr-timeline-dot" />
              <div className="hr-timeline-body">
                <div className="hr-timeline-top">
                  <span className="hr-chip">{labelFor(options.history_types, h.change_type)}</span>
                  {recordedBy && <span className="hr-timeline-by">Recorded by {recordedBy}</span>}
                </div>
                <p className="hr-change">
                  <span className="hr-change-from">{h.old_value || "—"}</span>
                  <ArrowRightIcon size={14} />
                  <strong>{h.new_value || "—"}</strong>
                </p>
                {h.notes && <p className="hr-timeline-notes">{h.notes}</p>}
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
