import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { DB, openDatabase } from "../src/db";

let db: DB;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  db = openDatabase(":memory:");
  app = createApp(db);
});
afterEach(() => db.close());

const newReq = (over = {}) => ({ title: "New request", priority: 2, skill: "api", effortPoints: 1, ...over });

describe("seed + listing", () => {
  it("loads 3 agents and 9 unassigned requests on first run", async () => {
    const agents = await request(app).get("/api/agents");
    expect(agents.status).toBe(200);
    expect(agents.body.agents).toHaveLength(3);

    const reqs = await request(app).get("/api/requests");
    expect(reqs.body.requests).toHaveLength(9);
    expect(reqs.body.requests.every((r: any) => r.assignedAgentId === null)).toBe(true);
  });

  it("returns requests in queue order", async () => {
    const { body } = await request(app).get("/api/requests");
    expect(body.requests.map((r: any) => r.id)).toEqual([
      "R101", "R103", "R105", "R102", "R106", "R107", "R108", "R104", "R109",
    ]);
  });
});

describe("POST /api/requests", () => {
  it("creates a request with server-generated id and createdAt", async () => {
    const res = await request(app).post("/api/requests").send(newReq({ id: "HACK", createdAt: "2000-01-01" }));
    expect(res.status).toBe(201);
    expect(res.body.request.id).toBe("R110");
    expect(res.body.request.createdAt).not.toBe("2000-01-01");
    expect(Date.now() - Date.parse(res.body.request.createdAt)).toBeLessThan(5000);
    expect(res.body.request.assignedAgentId).toBeNull();
  });

  it("generates unique, increasing ids", async () => {
    const a = await request(app).post("/api/requests").send(newReq());
    const b = await request(app).post("/api/requests").send(newReq());
    expect(a.body.request.id).toBe("R110");
    expect(b.body.request.id).toBe("R111");
  });

  it("returns 400 with field details for invalid input", async () => {
    const res = await request(app).post("/api/requests").send({ title: "x", priority: 9, skill: "x", effortPoints: 0 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.details).toHaveLength(4);
  });

  it("returns 400 for malformed JSON", async () => {
    const res = await request(app).post("/api/requests").set("Content-Type", "application/json").send("{not json");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("MALFORMED_JSON");
  });

  it("returns 400 (not a crash) when body is missing", async () => {
    const res = await request(app).post("/api/requests");
    expect(res.status).toBe(400);
  });

  it("does not store anything when validation fails", async () => {
    await request(app).post("/api/requests").send({ title: "x" });
    const { body } = await request(app).get("/api/requests");
    expect(body.requests).toHaveLength(9);
  });
});

describe("filters", () => {
  it("filters by priority", async () => {
    const { body } = await request(app).get("/api/requests?priority=1");
    expect(body.requests.map((r: any) => r.id)).toEqual(["R101", "R103", "R105"]);
  });

  it("filters by assignment state after a run", async () => {
    await request(app).post("/api/assignments/run");
    const assigned = await request(app).get("/api/requests?assignment=assigned");
    const unassigned = await request(app).get("/api/requests?assignment=unassigned");
    expect(assigned.body.requests).toHaveLength(6);
    expect(unassigned.body.requests.map((r: any) => r.id).sort()).toEqual(["R105", "R106", "R108"]);
  });

  it("rejects bad filter values with 400", async () => {
    expect((await request(app).get("/api/requests?priority=7")).status).toBe(400);
    expect((await request(app).get("/api/requests?assignment=maybe")).status).toBe(400);
  });
});

describe("POST /api/assignments/run on the seed data", () => {
  it("assigns 6 and leaves R105, R106, R108 with the right reasons", async () => {
    const res = await request(app).post("/api/assignments/run");
    expect(res.status).toBe(200);
    expect(res.body.processedCount).toBe(9);
    expect(res.body.assignedCount).toBe(6);
    expect(res.body.unassignedCount).toBe(3);
    expect(res.body.unassigned).toEqual([
      { requestId: "R105", reason: "no_matching_skill" },
      { requestId: "R106", reason: "no_capacity" },
      { requestId: "R108", reason: "no_capacity" },
    ]);
    expect(res.body.assigned).toEqual([
      { requestId: "R101", agentId: "A2" },
      { requestId: "R103", agentId: "A3" },
      { requestId: "R102", agentId: "A1" },
      { requestId: "R107", agentId: "A1" },
      { requestId: "R104", agentId: "A2" },
      { requestId: "R109", agentId: "A2" }, 
    ]);
  });

  it("stores the reasons and assignments on the requests", async () => {
    await request(app).post("/api/assignments/run");
    const { body } = await request(app).get("/api/requests");
    const byId = Object.fromEntries(body.requests.map((r: any) => [r.id, r]));
    expect(byId.R101.assignedAgentId).toBe("A2");
    expect(byId.R105.unassignedReason).toBe("no_matching_skill");
    expect(byId.R105.assignedAgentId).toBeNull();
    expect(byId.R106.unassignedReason).toBe("no_capacity");
  });

  it("reports agent load and never exceeds capacity", async () => {
    await request(app).post("/api/assignments/run");
    const { body } = await request(app).get("/api/agents");
    for (const a of body.agents) {
      expect(a.usedCapacity).toBeLessThanOrEqual(a.capacity);
      expect(a.remainingCapacity).toBe(a.capacity - a.usedCapacity);
    }
    const a2 = body.agents.find((a: any) => a.id === "A2");
    expect(a2.assignedRequestIds).toEqual(["R101", "R104", "R109"]);
    expect(a2.usedCapacity).toBe(5);
  });
});

describe("idempotent reruns", () => {
  it("a second run with no changes assigns nothing and leaves state identical", async () => {
    await request(app).post("/api/assignments/run");
    const before = (await request(app).get("/api/requests")).body;

    const second = await request(app).post("/api/assignments/run");
    expect(second.body.assignedCount).toBe(0);
    expect(second.body.unassignedCount).toBe(3);

    const after = (await request(app).get("/api/requests")).body;
    expect(after).toEqual(before);
  });

  it("a run after adding a request only touches the new request", async () => {
    await request(app).post("/api/assignments/run");
    const before = (await request(app).get("/api/requests")).body.requests;

    
    const created = await request(app).post("/api/requests").send(newReq({ skill: "data", effortPoints: 1 }));
    const run = await request(app).post("/api/assignments/run");
    expect(run.body.assigned).toEqual([{ requestId: created.body.request.id, agentId: "A3" }]);

    const after = (await request(app).get("/api/requests")).body.requests;
    for (const old of before) {
      const same = after.find((r: any) => r.id === old.id);
      expect(same).toEqual(old);
    }
  });

  it("running with an empty queue is a safe no-op", async () => {
    await request(app).post("/api/assignments/run");
    // only the 3 unassigned remain; nothing can change, call again many times
    for (let i = 0; i < 3; i++) {
      const res = await request(app).post("/api/assignments/run");
      expect(res.status).toBe(200);
      expect(res.body.assignedCount).toBe(0);
    }
  });
});

describe("routing errors", () => {
  it("404 for unknown route and unknown request id", async () => {
    expect((await request(app).get("/api/nope")).status).toBe(404);
    expect((await request(app).get("/api/requests/R999")).status).toBe(404);
  });
});

describe("persistence across restart", () => {
  it("keeps new requests and assignments after reopening the database file", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "opsqueue-"));
    const file = path.join(dir, "test.db");
    try {
      const db1 = openDatabase(file);
      const app1 = createApp(db1);
      await request(app1).post("/api/requests").send(newReq({ title: "Persisted request" }));
      await request(app1).post("/api/assignments/run");
      db1.close();

      const db2 = openDatabase(file);
      const app2 = createApp(db2);
      const { body } = await request(app2).get("/api/requests");

      expect(body.requests).toHaveLength(10); 
      expect(body.requests.find((r: any) => r.title === "Persisted request")).toBeDefined();
      expect(body.requests.find((r: any) => r.id === "R101").assignedAgentId).toBe("A2");

      const rerun = await request(app2).post("/api/assignments/run");
      expect(rerun.body.assignedCount).toBe(0);
      db2.close();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});