import { Agent, QueueRequest, UnassignedReason } from "./types";

export interface AssignmentOutcome {
  assigned: { requestId: string; agentId: string }[];
  unassigned: { requestId: string; reason: UnassignedReason }[];
}
\
function idNumber(id: string): number {
  const m = id.match(/\d+/);
  return m ? parseInt(m[0], 10) : Number.NaN;
}

export function compareIds(a: string, b: string): number {
  const na = idNumber(a);
  const nb = idNumber(b);
  if (!Number.isNaN(na) && !Number.isNaN(nb) && na !== nb) return na - nb;
  return a < b ? -1 : a > b ? 1 : 0;
}

export function compareRequests(a: QueueRequest, b: QueueRequest): number {
  if (a.priority !== b.priority) return a.priority - b.priority;
  const ta = Date.parse(a.createdAt);
  const tb = Date.parse(b.createdAt);
  if (ta !== tb) return ta - tb;
  return compareIds(a.id, b.id);
}


export function runAssignment(agents: Agent[], requests: QueueRequest[]): AssignmentOutcome {
  const remaining = new Map<string, number>();
  for (const agent of agents) remaining.set(agent.id, agent.capacity);

  for (const r of requests) {
    if (r.assignedAgentId !== null && remaining.has(r.assignedAgentId)) {
      remaining.set(r.assignedAgentId, remaining.get(r.assignedAgentId)! - r.effortPoints);
    }
  }

  const agentsById = [...agents].sort((a, b) => compareIds(a.id, b.id));
  const queue = requests.filter((r) => r.assignedAgentId === null).sort(compareRequests);

  const outcome: AssignmentOutcome = { assigned: [], unassigned: [] };

  for (const req of queue) {
    const skilled = agentsById.filter((a) => a.skills.includes(req.skill));

    if (skilled.length === 0) {
      outcome.unassigned.push({ requestId: req.id, reason: "no_matching_skill" });
      continue;
    }

    let best: Agent | null = null;
    let bestLeft = -1;
    for (const agent of skilled) {
      const left = remaining.get(agent.id)! - req.effortPoints;
      if (left < 0) continue; 
      if (left > bestLeft) {
        best = agent;
        bestLeft = left;
      }
    }

    if (best === null) {
      outcome.unassigned.push({ requestId: req.id, reason: "no_capacity" });
      continue;
    }

    remaining.set(best.id, bestLeft);
    outcome.assigned.push({ requestId: req.id, agentId: best.id });
  }

  return outcome;
}