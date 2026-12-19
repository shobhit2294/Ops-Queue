"use client";

import { agentName, REASON_LABEL } from "@/lib/format";
import { Agent, RunSummary as Summary } from "@/lib/types";

interface Props {
  summary: Summary;
  agents: Agent[];
  onDismiss: () => void;
}

export default function RunSummary({ summary, agents, onDismiss }: Props) {
  const nothingNew = summary.assignedCount === 0;

  return (
    <section className="panel summary" aria-labelledby="summary-heading">
      <div className="summary-head">
        <h2 id="summary-heading" className="panel-title">Assignment result</h2>
        <button type="button" className="link-btn" onClick={onDismiss}>Dismiss</button>
      </div>

      <p className="summary-main">
        <strong>{summary.assignedCount}</strong> assigned,{" "}
        <strong>{summary.unassignedCount}</strong> left unassigned
        <span className="muted"> (of {summary.processedCount} processed)</span>
      </p>

      {nothingNew && summary.processedCount > 0 && (
        <p className="muted">No changes were made. Existing assignments are never moved.</p>
      )}
      {summary.processedCount === 0 && <p className="muted">There were no unassigned requests to process.</p>}

      {summary.assigned.length > 0 && (
        <div className="summary-block">
          <h3 className="summary-sub">Assigned</h3>
          <ul className="summary-list">
            {summary.assigned.map((a) => (
              <li key={a.requestId}>
                <span className="req-id">{a.requestId}</span>
                <span className="arrow" aria-hidden="true">to</span>
                <span>{agentName(agents, a.agentId)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {summary.unassigned.length > 0 && (
        <div className="summary-block">
          <h3 className="summary-sub">Still unassigned</h3>
          <ul className="summary-list">
            {summary.unassigned.map((u) => (
              <li key={u.requestId}>
                <span className="req-id">{u.requestId}</span>
                <span className={"reason reason-" + u.reason}>{REASON_LABEL[u.reason]}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}