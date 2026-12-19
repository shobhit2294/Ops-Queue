"use client";

import { SKILL_LABEL } from "@/lib/format";
import { Agent } from "@/lib/types";

interface Props {
  agents: Agent[];
}

export default function AgentsPanel({ agents }: Props) {
  return (
    <section className="panel" aria-labelledby="agents-heading">
      <h2 id="agents-heading" className="panel-title">Agents</h2>
      {agents.length === 0 ? (
        <p className="muted">No agents loaded.</p>
      ) : (
        <ul className="agents">
          {agents.map((a) => {
            const pct = a.capacity > 0 ? Math.round((a.usedCapacity / a.capacity) * 100) : 0;
            return (
              <li key={a.id} className="agent">
                <div className="agent-head">
                  <span className="agent-name">{a.name}</span>
                  <span className="agent-id">{a.id}</span>
                </div>
                <div className="chips">
                  {a.skills.map((s) => (
                    <span key={s} className="chip">{SKILL_LABEL[s]}</span>
                  ))}
                </div>
                <div
                  className="meter"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={a.capacity}
                  aria-valuenow={a.usedCapacity}
                  aria-label={a.name + " capacity used"}
                >
                  <div className="meter-fill" style={{ width: pct + "%" }} />
                </div>
                <div className="agent-foot">
                  <span>{a.usedCapacity} / {a.capacity} pts used</span>
                  <span>{a.remainingCapacity} left</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}