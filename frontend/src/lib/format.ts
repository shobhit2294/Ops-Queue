import { Agent, Priority, QueueRequest, Skill, UnassignedReason } from "./types";

export const SKILL_LABEL: Record<Skill, string> = {
  api: "API",
  ui: "UI",
  data: "Data",
  security: "Security",
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  1: "P1 High",
  2: "P2 Medium",
  3: "P3 Low",
};

export const REASON_LABEL: Record<UnassignedReason, string> = {
  no_matching_skill: "No matching skill",
  no_capacity: "No capacity",
};

export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const text = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }).format(d);
  return text + " UTC";
}

export function agentName(agents: Agent[], id: string | null): string {
  if (!id) return "";
  const found = agents.find((a) => a.id === id);
  return found ? found.name : id;
}

export function reasonDetail(request: QueueRequest, agents: Agent[]): string {
  const skillName = SKILL_LABEL[request.skill];
  if (request.unassignedReason === "no_matching_skill") {
    return "No agent has the " + skillName + " skill.";
  }
  if (request.unassignedReason === "no_capacity") {
    const skilled = agents.filter((a) => a.skills.includes(request.skill));
    if (skilled.length === 0) return "Agents with the " + skillName + " skill are out of capacity.";
    const best = Math.max(...skilled.map((a) => a.remainingCapacity));
    return (
      "Needs " + request.effortPoints + " pts, but the " + skillName + " agent with the most room has " + best + " left."
    );
  }
  return "Run assignment to process this request.";
}