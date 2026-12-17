import { describe, expect, it } from "vitest";
import { validateNewRequest } from "../src/validation";

const valid = { title: "Fix login bug", priority: 1, skill: "api", effortPoints: 3 };

describe("validateNewRequest", () => {
  it("accepts a valid body and trims the title", () => {
    const r = validateNewRequest({ ...valid, title: "  Fix login bug  " });
    expect(r).toEqual({ ok: true, value: { ...valid, title: "Fix login bug" } });
  });

  it("accepts boundary values", () => {
    expect(validateNewRequest({ ...valid, title: "abc", effortPoints: 1, priority: 3 }).ok).toBe(true);
    expect(validateNewRequest({ ...valid, title: "x".repeat(120), effortPoints: 5 }).ok).toBe(true);
  });

  it.each([
    ["title too short", { title: "ab" }, "title"],
    ["title too long", { title: "x".repeat(121) }, "title"],
    ["title only whitespace", { title: "     " }, "title"],
    ["title not a string", { title: 123 }, "title"],
    ["priority 0", { priority: 0 }, "priority"],
    ["priority 4", { priority: 4 }, "priority"],
    ["priority as string", { priority: "1" }, "priority"],
    ["unknown skill", { skill: "devops" }, "skill"],
    ["skill wrong case", { skill: "API" }, "skill"],
    ["effort 0", { effortPoints: 0 }, "effortPoints"],
    ["effort 6", { effortPoints: 6 }, "effortPoints"],
    ["effort fractional", { effortPoints: 2.5 }, "effortPoints"],
    ["effort as string", { effortPoints: "3" }, "effortPoints"],
  ])("rejects %s", (_name, patch, field) => {
    const r = validateNewRequest({ ...valid, ...patch });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.map((e) => e.field)).toContain(field);
  });

  it("reports every invalid field at once", () => {
    const r = validateNewRequest({});
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.map((e) => e.field).sort()).toEqual(["effortPoints", "priority", "skill", "title"]);
  });

  it.each([[null], [undefined], ["text"], [42], [[]]])("rejects non-object body %j", (body) => {
    expect(validateNewRequest(body).ok).toBe(false);
  });
});