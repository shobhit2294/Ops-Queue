import { NewRequestInput, PRIORITIES, Priority, SKILLS, Skill } from "./types";

export interface FieldError {
  field: string;
  message: string;
}

export type ValidationResult =
  | { 
    ok: true; value: NewRequestInput 
  }
  | { 
    ok: false; errors: FieldError[] 
  };


export function validateNewRequest(body: unknown): ValidationResult {
  const errors: FieldError[] = [];

  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return {
      ok: false,
      errors: [{ field: "body", message: "Request body must be a JSON object" }],
    };
  }

  const b = body as Record<string, unknown>;

  let title = "";
  if (typeof b.title !== "string") {
    errors.push({ field: "title", message: "title is required and must be a string" });
  } else {
    title = b.title.trim();
    if (title.length < 3 || title.length > 120) {
      errors.push({ field: "title", message: "title must be 3-120 characters" });
    }
  }

  if (!Number.isInteger(b.priority) || !(PRIORITIES as readonly number[]).includes(b.priority as number)) {
    errors.push({ field: "priority", message: "priority must be 1, 2, or 3" });
  }

  if (typeof b.skill !== "string" || !(SKILLS as readonly string[]).includes(b.skill)) {
    errors.push({ field: "skill", message: `skill must be one of: ${SKILLS.join(", ")}` });
  }

  if (!Number.isInteger(b.effortPoints) || (b.effortPoints as number) < 1 || (b.effortPoints as number) > 5) {
    errors.push({ field: "effortPoints", message: "effortPoints must be an integer from 1 to 5" });
  }

  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    value: {
      title,
      priority: b.priority as Priority,
      skill: b.skill as Skill,
      effortPoints: b.effortPoints as number,
    },
  };
}