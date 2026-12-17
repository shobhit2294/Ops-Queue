import { DB } from "./db";
import { runAssignment, compareRequests, compareIds } from "./assignment";
import {
  Agent,
  AgentWithLoad,
  AssignmentSummary,
  NewRequestInput,
  Priority,
  QueueRequest,
  Skill,
  UnassignedReason,
} from "./types";

interface AgentRow {
  id: string;
  name: string;
  skills: string;
  capacity: number;
}

interface RequestRow {
  id: string;
  title: string;
  priority: number;
  skill: string;
  effort_points: number;
  created_at: string;
  assigned_agent_id: string | null;
  unassigned_reason: string | null;
}

function toAgent(row: AgentRow): Agent {
  return {
    id: row.id,
    name: row.name,
    skills: JSON.parse(row.skills) as Skill[],
    capacity: row.capacity,
  };
}

function toRequest(row: RequestRow): QueueRequest {
  return {
    id: row.id,
    title: row.title,
    priority: row.priority as Priority,
    skill: row.skill as Skill,
    effortPoints: row.effort_points,
    createdAt: row.created_at,
    assignedAgentId: row.assigned_agent_id,
    unassignedReason: row.unassigned_reason as UnassignedReason | null,
  };
}

function loadAgents(db: DB): Agent[] {
  const rows = db.prepare("SELECT * FROM agents").all() as AgentRow[];
  return rows.map(toAgent).sort((a, b) => compareIds(a.id, b.id));
}

function loadRequests(db: DB): QueueRequest[] {
  const rows = db.prepare("SELECT * FROM requests").all() as RequestRow[];
  return rows.map(toRequest);
}

export function listAgents(db: DB): AgentWithLoad[] {
  const agents = loadAgents(db);
  const requests = loadRequests(db);
  return agents.map((agent) => {
    const mine = requests.filter((r) => r.assignedAgentId === agent.id).sort(compareRequests);
    const used = mine.reduce((sum, r) => sum + r.effortPoints, 0);
    return {
      ...agent,
      usedCapacity: used,
      remainingCapacity: agent.capacity - used,
      assignedRequestIds: mine.map((r) => r.id),
    };
  });
}

export interface RequestFilters {
  priority?: Priority;
  assignment?: "all" | "assigned" | "unassigned";
  agentId?: string;
}

export function listRequests(db: DB, filters: RequestFilters = {}): QueueRequest[] {
  let list = loadRequests(db);
  if (filters.priority !== undefined) list = list.filter((r) => r.priority === filters.priority);
  if (filters.assignment === "assigned") list = list.filter((r) => r.assignedAgentId !== null);
  if (filters.assignment === "unassigned") list = list.filter((r) => r.assignedAgentId === null);
  if (filters.agentId !== undefined) list = list.filter((r) => r.assignedAgentId === filters.agentId);
  return list.sort(compareRequests);
}

export function getRequest(db: DB, id: string): QueueRequest | undefined {
  const row = db.prepare("SELECT * FROM requests WHERE id = ?").get(id) as RequestRow | undefined;
  return row ? toRequest(row) : undefined;
}


export function createRequest(db: DB, input: NewRequestInput, now: Date = new Date()): QueueRequest {
  const tx = db.transaction((): string => {
    const { maxNum } = db
      .prepare("SELECT MAX(CAST(SUBSTR(id, 2) AS INTEGER)) AS maxNum FROM requests")
      .get() as { maxNum: number | null };
    const id = `R${(maxNum ?? 100) + 1}`;
    db.prepare(
      `INSERT INTO requests (id, title, priority, skill, effort_points, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(id, input.title, input.priority, input.skill, input.effortPoints, now.toISOString());
    return id;
  });
  const id = tx();
  return getRequest(db, id)!;
}


export function runAssignmentOperation(db: DB): AssignmentSummary {
  const tx = db.transaction((): AssignmentSummary => {
    const agents = loadAgents(db);
    const requests = loadRequests(db);
    const processedCount = requests.filter((r) => r.assignedAgentId === null).length;

    const outcome = runAssignment(agents, requests);

    const markAssigned = db.prepare(
      `UPDATE requests SET assigned_agent_id = ?, unassigned_reason = NULL
       WHERE id = ? AND assigned_agent_id IS NULL`
    );
    const markUnassigned = db.prepare(
      "UPDATE requests SET unassigned_reason = ? WHERE id = ? AND assigned_agent_id IS NULL"
    );

    for (const a of outcome.assigned) markAssigned.run(a.agentId, a.requestId);
    for (const u of outcome.unassigned) markUnassigned.run(u.reason, u.requestId);

    return {
      processedCount,
      assignedCount: outcome.assigned.length,
      assigned: outcome.assigned,
      unassignedCount: outcome.unassigned.length,
      unassigned: outcome.unassigned,
      message: buildMessage(processedCount, outcome.assigned.length, outcome.unassigned),
    };
  });
  return tx();
}

function buildMessage(
  processed: number,
  assigned: number,
  unassigned: { requestId: string; reason: UnassignedReason }[]
): string {
  if (processed === 0) return "Nothing to assign: there are no unassigned requests.";
  if (unassigned.length === 0) return `Assigned ${assigned} of ${processed} requests.`;
  const parts = unassigned.map((u) => `${u.requestId} (${u.reason})`).join(", ");
  return `Assigned ${assigned} of ${processed} requests. Left unassigned: ${parts}.`;
}