import React, { useState } from "react";
import { ContractTableRows } from "./shared";
import { SectionHeader, TableCard } from "../parts/Common";
import { ArrowRightIcon, BriefcaseIcon, CheckIcon, ClockIcon, FileIcon, UsersIcon } from "../parts/Icons";
import { daysUntil, formatDate, labelFor } from "../hrFormat";

const match = (q, ...fields) => {
  const term = q.trim().toLowerCase();
  return !term || fields.some((f) => String(f ?? "").toLowerCase().includes(term));
};

const contractGrid = "1.65fr 1fr 1.25fr 1.25fr 1.25fr 1fr";
const skillGrid = "2.4fr 1.65fr 1.65fr 1.65fr";
const historyGrid = "2.2fr 3.6fr 1.5fr";

export default function OverviewTab({ contracts, skills, documents, history, options, onViewDocuments }) {
  const [qContracts, setQContracts] = useState("");
  const [qSkills, setQSkills] = useState("");
  const [qHistory, setQHistory] = useState("");

  const running = contracts.find((c) => c.status === "running");
  const expiringSoon = documents.filter((d) => {
    const days = daysUntil(d.expiry_date);
    return days !== null && days >= 0 && days <= 90;
  }).length;

  const fContracts = contracts.filter((c) =>
    match(qContracts, c.contract_number, c.contract_type, c.start_date, c.wage, c.schedule__name, c.status),
  );
  const fSkills = skills.filter((s) =>
    match(qSkills, s.skill__name, s.skill__skill_category__name, labelFor(options.skill_levels, s.level)),
  );
  const fHistory = history.filter((h) => match(qHistory, h.change_type, h.old_value, h.new_value, h.change_date));

  return (
    <div className="hr-page">
      <SectionHeader
        eyebrow="Employee records"
        accent
        title="Overview"
        description="Summary of contract, skills and career history."
        actions={
          <button type="button" className="hr-btn hr-btn-primary" onClick={onViewDocuments}>
            <FileIcon size={16} /> View documents
          </button>
        }
      />

      <div className="hr-stat-grid">
        <section className="hr-card hr-stat-card">
          <span className="hr-stat-icon">
            <BriefcaseIcon size={17} />
          </span>
          <div>
            <span className="hr-stat-label">Current contract</span>
            <strong className="hr-stat-value">{running ? "Running" : "None"}</strong>
          </div>
        </section>
        <section className="hr-card hr-stat-card">
          <span className="hr-stat-icon">
            <UsersIcon size={17} />
          </span>
          <div>
            <span className="hr-stat-label">Skills</span>
            <strong className="hr-stat-value">{skills.length}</strong>
          </div>
        </section>
        <section className="hr-card hr-stat-card">
          <span className="hr-stat-icon hr-stat-icon-amber">
            <FileIcon size={17} />
          </span>
          <div>
            <span className="hr-stat-label">Documents</span>
            <strong className="hr-stat-value">{documents.length}</strong>
            {expiringSoon > 0 && <span className="hr-stat-note">{expiringSoon} expiring soon</span>}
          </div>
        </section>
      </div>

      <TableCard
        title="Contracts"
        search={qContracts}
        onSearch={setQContracts}
        searchPlaceholder="Search contract..."
        columns={["Number", "Type", "Start date", "Wage", "Schedule", "Status"]}
        grid={contractGrid}
        footer={`Showing ${fContracts.length} contracts`}
        emptyText={fContracts.length === 0 ? (contracts.length ? "No contracts match your search." : "No contracts yet.") : ""}
      >
        <ContractTableRows contracts={fContracts} grid={contractGrid} options={options} />
      </TableCard>

      <TableCard
        title="Skills"
        search={qSkills}
        onSearch={setQSkills}
        searchPlaceholder="Search skills..."
        columns={["Skill", "Category", "Level", "Experience"]}
        grid={skillGrid}
        footer={`Showing ${fSkills.length} skills`}
        emptyText={fSkills.length === 0 ? (skills.length ? "No skills match your search." : "No skills recorded yet.") : ""}
      >
        {fSkills.map((s) => (
          <div key={s.employee_skill_id} className="hr-table-row" style={{ gridTemplateColumns: skillGrid }}>
            <span className="hr-cell-with-icon">
              <span className="hr-row-icon">
                <CheckIcon size={14} />
              </span>
              <strong>{s.skill__name}</strong>
            </span>
            <span>{s.skill__skill_category__name}</span>
            <span>
              <span className="hr-chip">{labelFor(options.skill_levels, s.level)}</span>
            </span>
            <span>
              {s.years_experience} {Number(s.years_experience) === 1 ? "year" : "years"}
            </span>
          </div>
        ))}
      </TableCard>

      <TableCard
        title="Career history"
        search={qHistory}
        onSearch={setQHistory}
        searchPlaceholder="Search history..."
        columns={["Type", "Change", "Date"]}
        grid={historyGrid}
        footer={`Showing ${fHistory.length} changes`}
        emptyText={fHistory.length === 0 ? (history.length ? "No changes match your search." : "No career changes recorded yet.") : ""}
      >
        {fHistory.map((h) => (
          <div key={h.history_id} className="hr-table-row" style={{ gridTemplateColumns: historyGrid }}>
            <span className="hr-cell-with-icon">
              <span className="hr-row-icon">
                <ClockIcon size={14} />
              </span>
              <span className="hr-chip">{labelFor(options.history_types, h.change_type)}</span>
            </span>
            <span className="hr-change">
              <span className="hr-change-from">{h.old_value || "—"}</span>
              <ArrowRightIcon size={13} />
              <strong>{h.new_value || "—"}</strong>
            </span>
            <span>{formatDate(h.change_date)}</span>
          </div>
        ))}
      </TableCard>
    </div>
  );
}
