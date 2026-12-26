import React, { useEffect, useState } from "react";
import { SectionHeader } from "../parts/Common";
import { DotsIcon, PlusIcon } from "../parts/Icons";
import { labelFor } from "../hrFormat";

/** Level 1–4 → progress percentage */
const proficiency = (level) => Math.round((Number(level) / 4) * 100);

export default function SkillsTab({ skills, options, onAdd, onEdit, onRemove }) {
  const [menuFor, setMenuFor] = useState(null);

  useEffect(() => {
    if (!menuFor) return undefined;
    const close = () => setMenuFor(null);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [menuFor]);

  return (
    <div className="hr-page">
      <SectionHeader
        eyebrow="Capabilities"
        title="Skills"
        description="Experience and proficiency across key competencies."
        actions={
          <button type="button" className="hr-btn hr-btn-primary" onClick={onAdd}>
            <PlusIcon size={16} /> Add skill
          </button>
        }
      />

      {skills.length === 0 && <div className="hr-card hr-empty">No skills recorded yet.</div>}

      <div className="hr-skill-grid">
        {skills.map((s) => {
          const pct = proficiency(s.level);
          return (
            <section key={s.employee_skill_id} className="hr-card hr-skill-card">
              <div className="hr-skill-top">
                <span className="hr-chip">{s.skill__skill_category__name}</span>
                <div className="hr-menu-anchor">
                  <button
                    type="button"
                    className="hr-dots-button"
                    aria-label={`Options for ${s.skill__name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuFor(menuFor === s.employee_skill_id ? null : s.employee_skill_id);
                    }}
                  >
                    <DotsIcon size={18} />
                  </button>
                  {menuFor === s.employee_skill_id && (
                    <div className="hr-menu" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuFor(null);
                          onEdit(s);
                        }}
                      >
                        Edit skill
                      </button>
                      <button
                        type="button"
                        className="danger"
                        onClick={() => {
                          setMenuFor(null);
                          onRemove(s);
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <h3>{s.skill__name}</h3>
              <p className="hr-skill-exp">
                {s.years_experience} {Number(s.years_experience) === 1 ? "year" : "years"} experience
              </p>

              <div className="hr-skill-level">
                <span>{labelFor(options.skill_levels, s.level)}</span>
                <span className="hr-skill-pct">{pct}%</span>
              </div>
              <div className="hr-progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                <span style={{ width: `${pct}%` }} />
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
