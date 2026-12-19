export type Skill = "api" | "ui" | "data" | "security";
export type Priority = 1 | 2 | 3;
export type UnassignedReason = "no_matching_skill" | "no_capacity";

export interface Agent {
  id: string;
  name: string;
  skills: Skill[];
  capacity: number;
  usedCapacity: number;
  remainingCapacity: number;
  assignedRequestIds: string[];
}

export interface QueueRequest {
  id: string;
  title: string;
  priority: Priority;
  skill: Skill;
  effortPoints: number;
  createdAt: string;
  assignedAgentId: string | null;
  unassignedReason: UnassignedReason | null;
}

export interface RunSummary {
  processedCount: number;
  assignedCount: number;
  assigned: { requestId: string; agentId: string }[];
  unassignedCount: number;
  unassigned: { requestId: string; reason: UnassignedReason }[];
  message: string;
}

export interface NewRequestInput {
  title: string;
  priority: number;
  skill: string;
  effortPoints: number;
}

export interface FieldError {
  field: string;
  message: string;
}

export type PriorityFilter = "all" | "1" | "2" | "3";
export type AssignmentFilter = "all" | "assigned" | "unassigned";

export interface Filters {
  priority: PriorityFilter;
  assignment: AssignmentFilter;
}