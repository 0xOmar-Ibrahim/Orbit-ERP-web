import React from "react";
import { StatusPill, contractTone } from "../parts/Common";
import { BriefcaseIcon } from "../parts/Icons";
import { formatDate, formatMoney, labelFor } from "../hrFormat";

/** Contract rows for the Overview table card */
export function ContractTableRows({ contracts, grid, options }) {
  return contracts.map((c) => (
    <div key={c.contract_id} className="hr-table-row" style={{ gridTemplateColumns: grid }}>
      <span className="hr-cell-with-icon">
        <span className="hr-row-icon">
          <BriefcaseIcon size={14} />
        </span>
        <strong>{c.contract_number}</strong>
      </span>
      <span>{labelFor(options.contract_types, c.contract_type)}</span>
      <span>{formatDate(c.start_date)}</span>
      <span>
        {formatMoney(c.wage)} {c.currency}
      </span>
      <span>{c.schedule__name || "—"}</span>
      <span>
        <StatusPill tone={contractTone(c.status)} label={labelFor(options.contract_statuses, c.status)} />
      </span>
    </div>
  ));
}
