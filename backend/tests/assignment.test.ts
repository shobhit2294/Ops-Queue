import { describe, expect, it } from "vitest";
import { compareIds, runAssignment } from "../src/assignment";
import { Agent, QueueRequest } from "../src/types";

const agent = (id: string, skills: Agent["skills"], capacity: number): Agent => ({
  id,
  name: id,
  skills,
  capacity,
});

let counter = 0;
const req = (over: Partial<QueueRequest> = {}): QueueRequest => {
  counter += 1;
  return {
    id: `R${100 + counter}`,
    title: "Some request",
    priority: 2,
    skill: "api",
    effortPoints: 1,
    createdAt: `2026-11-10T09:${String(counter).padStart(2, "0")}:00.000Z`,
    assignedAgentId: null,
    unassignedReason: null,
    ...over,
  };
};

describe("skill mismatch", () => {
  it("records no_matching_skill when no agent has the skill", () => {
    const out = runAssignment([agent("A1", ["api"], 5)], [req({ id: "R1", skill: "security" })]);
    expect(out.assigned).toEqual([]);
    expect(out.unassigned).toEqual([{ requestId: "R1", reason: "no_matching_skill" }]);
  });

  it("only considers agents who have the skill", () => {
    const out = runAssignment(
      [agent("A1", ["ui"], 5), agent("A2", ["api"], 2)],
      [req({ id: "R1", skill: "api", effortPoints: 2 })]
    );
    expect(out.assigned).toEqual([{ requestId: "R1", agentId: "A2" }]);
  });
});

describe("capacity", () => {
  it("records no_capacity when the skill exists but nobody has room", () => {
    const out = runAssignment([agent("A1", ["api"], 2)], [req({ id: "R1", skill: "api", effortPoints: 3 })]);
    expect(out.unassigned).toEqual([{ requestId: "R1", reason: "no_capacity" }]);
  });

  it("allows an exact fit (remaining capacity == effort)", () => {
    const out = runAssignment([agent("A1", ["api"], 3)], [req({ id: "R1", skill: "api", effortPoints: 3 })]);
    expect(out.assigned).toEqual([{ requestId: "R1", agentId: "A1" }]);
  });

  it("counts effort of ALREADY assigned requests against capacity", () => {
    const existing = req({ id: "R1", effortPoints: 3, assignedAgentId: "A1" });
    const fresh = req({ id: "R2", effortPoints: 2 });
    const out = runAssignment([agent("A1", ["api"], 4)], [existing, fresh]);
    expect(out.unassigned).toEqual([{ requestId: "R2", reason: "no_capacity" }]);
  });

  it("uses capacity consumed earlier in the same run", () => {
    const out = runAssignment(
      [agent("A1", ["api"], 3)],
      [req({ id: "R1", effortPoints: 2, priority: 1 }), req({ id: "R2", effortPoints: 2, priority: 2 })]
    );
    expect(out.assigned).toEqual([{ requestId: "R1", agentId: "A1" }]);
    expect(out.unassigned).toEqual([{ requestId: "R2", reason: "no_capacity" }]);
  });
});

describe("agent choice and tie-breaking", () => {
  it("picks the agent with the most capacity remaining AFTER assignment", () => {
    const out = runAssignment(
      [agent("A1", ["api"], 4), agent("A2", ["api"], 5)],
      [req({ id: "R1", effortPoints: 3 })]
    );
    expect(out.assigned).toEqual([{ requestId: "R1", agentId: "A2" }]);
  });

  it("breaks ties by lowest agent ID", () => {
    const out = runAssignment(
      [agent("A3", ["api"], 4), agent("A1", ["api"], 4), agent("A2", ["api"], 4)],
      [req({ id: "R1", effortPoints: 1 })]
    );
    expect(out.assigned).toEqual([{ requestId: "R1", agentId: "A1" }]);
  });
});

describe("processing order", () => {
  it("sorts by priority, then createdAt, then request ID", () => {
    // one agent with room for exactly one effort-1 request, so the winner reveals the order
    const a = req({ id: "R5", priority: 2, createdAt: "2026-11-10T09:00:00.000Z" });
    const b = req({ id: "R4", priority: 1, createdAt: "2026-11-10T10:00:00.000Z" });
    const out = runAssignment([agent("A1", ["api"], 1)], [a, b]);
    expect(out.assigned).toEqual([{ requestId: "R4", agentId: "A1" }]); // priority wins over age
    expect(out.unassigned).toEqual([{ requestId: "R5", reason: "no_capacity" }]);

    const older = req({ id: "R9", priority: 1, createdAt: "2026-11-10T09:00:00.000Z" });
    const newer = req({ id: "R8", priority: 1, createdAt: "2026-11-10T09:30:00.000Z" });
    const out2 = runAssignment([agent("A1", ["api"], 1)], [newer, older]);
    expect(out2.assigned[0].requestId).toBe("R9"); // createdAt wins over id

    const x = req({ id: "R11", priority: 1, createdAt: "2026-11-10T09:00:00.000Z" });
    const y = req({ id: "R10", priority: 1, createdAt: "2026-11-10T09:00:00.000Z" });
    const out3 = runAssignment([agent("A1", ["api"], 1)], [x, y]);
    expect(out3.assigned[0].requestId).toBe("R10"); // id breaks the final tie
  });

  it("compares IDs numerically (R1000 after R999)", () => {
    expect(compareIds("R999", "R1000")).toBeLessThan(0);
  });

  it("compares createdAt as instants, not strings (with/without milliseconds)", () => {
    const a = req({ id: "R1", createdAt: "2026-11-10T09:00:00Z" });
    const b = req({ id: "R2", createdAt: "2026-11-10T09:00:00.500Z" });
    const out = runAssignment([agent("A1", ["api"], 1)], [b, a]);
    expect(out.assigned[0].requestId).toBe("R1");
  });
});

describe("idempotency and immutability", () => {
  it("never changes an existing assignment", () => {
    const already = req({ id: "R1", assignedAgentId: "A1", effortPoints: 1 });
    const out = runAssignment([agent("A1", ["api"], 5), agent("A2", ["api"], 5)], [already]);
    expect(out.assigned).toEqual([]);
    expect(out.unassigned).toEqual([]);
  });

  it("does not mutate its inputs", () => {
    const agents = [agent("A1", ["api"], 3)];
    const requests = [req({ id: "R1" })];
    const before = JSON.stringify({ agents, requests });
    runAssignment(agents, requests);
    expect(JSON.stringify({ agents, requests })).toBe(before);
  });

  it("a second pass over the resulting state assigns nothing new", () => {
    const agents = [agent("A1", ["api"], 3), agent("A2", ["ui"], 1)];
    let requests = [
      req({ id: "R1", skill: "api", effortPoints: 2 }),
      req({ id: "R2", skill: "api", effortPoints: 2 }),
      req({ id: "R3", skill: "security" }),
    ];
    const first = runAssignment(agents, requests);
    requests = requests.map((r) => {
      const hit = first.assigned.find((a) => a.requestId === r.id);
      return hit ? { ...r, assignedAgentId: hit.agentId } : r;
    });
    const second = runAssignment(agents, requests);
    expect(second.assigned).toEqual([]);
    expect(second.unassigned).toEqual(first.unassigned);
  });
});