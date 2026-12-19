"use client";

import { agentName, formatDate, PRIORITY_LABEL, REASON_LABEL, reasonDetail, SKILL_LABEL } from "@/lib/format";
import { Agent, QueueRequest } from "@/lib/types";

interface Props {
  requests: QueueRequest[];
  agents: Agent[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  hasFilters: boolean;
}

export default function RequestList({ requests, agents, loading, error, onRetry, hasFilters }: Props) {
  if (error) {
    return (
      <div className="state state-error" role="alert">
        <p>{error}</p>
        <button type="button" className="btn btn-secondary" onClick={onRetry}>
          Try again
        </button>
      </div>
    );
  }

  if (loading && requests.length === 0) {
    return (
      <div className="skeletons" aria-busy="true" aria-label="Loading requests">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton" />
        ))}
      </div>
    );
  }

  if (requests.length === 0) {
    return (
      <div className="state">
        <p>{hasFilters ? "No requests match these filters." : "The queue is empty. Add a request to get started."}</p>
      </div>
    );
  }

  return (
    <ul className={"cards" + (loading ? " cards-loading" : "")} aria-busy={loading}>
      {requests.map((r) => {
        const assigned = r.assignedAgentId !== null;
        return (
          <li key={r.id} className={"card " + (assigned ? "card-assigned" : "card-open")}>
            <div className="card-top">
              <span className="req-id">{r.id}</span>
              <span className={"badge badge-p" + r.priority}>{PRIORITY_LABEL[r.priority]}</span>
            </div>

            <h3 className="card-title">{r.title}</h3>

            <div className="chips">
              <span className="chip">{SKILL_LABEL[r.skill]}</span>
              <span className="chip">{r.effortPoints} {r.effortPoints === 1 ? "pt" : "pts"}</span>
              <span className="chip chip-muted">{formatDate(r.createdAt)}</span>
            </div>

            {assigned ? (
              <div className="status status-assigned">
                <span className="status-title">Assigned to {agentName(agents, r.assignedAgentId)}</span>
                <span className="status-detail">Agent {r.assignedAgentId}</span>
              </div>
            ) : r.unassignedReason ? (
              <div className="status status-unassigned">
                <span className="status-title">Unassigned: {REASON_LABEL[r.unassignedReason]}</span>
                <span className="status-detail">{reasonDetail(r, agents)}</span>
              </div>
            ) : (
              <div className="status status-pending">
                <span className="status-title">Not yet processed</span>
                <span className="status-detail">{reasonDetail(r, agents)}</span>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}