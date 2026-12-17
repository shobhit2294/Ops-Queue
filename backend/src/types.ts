export const SKILLS = ["api", "ui", "data", "security"] as const;
export type Skill = (typeof SKILLS)[number];

export const PRIORITIES = [1, 2, 3] as const;
export type Priority = (typeof PRIORITIES)[number];

export type UnassignedReason = "no_matching_skill" | "no_capacity";

export interface Agent {
  id: string;
  name: string;
  skills: Skill[];
  capacity: number;
}

export interface QueueRequest {
  id: string;
  title: string;
  priority: Priority;
  skill: Skill;
  effortPoints: number;
  /** ISO-8601 UTC timestamp */
  createdAt: string;
  assignedAgentId: string | null;
  unassignedReason: UnassignedReason | null;
}

export interface AgentWithLoad extends Agent {
  usedCapacity: number;
  remainingCapacity: number;
  assignedRequestIds: string[];
}

export interface AssignmentSummary {
  
  processedCount: number;
  assignedCount: number;
  assigned: { requestId: string; agentId: string }[];
  unassignedCount: number;
  unassigned: { requestId: string; reason: UnassignedReason }[];
  message: string;
}

export interface NewRequestInput {
  title: string;
  priority: Priority;
  skill: Skill;
  effortPoints: number;
}