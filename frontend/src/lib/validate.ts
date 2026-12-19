import { NewRequestInput } from "./types";

const SKILLS = ["api", "ui", "data", "security"];

export function validateInput(input: NewRequestInput): Record<string, string> {
  const errors: Record<string, string> = {};
  const title = input.title.trim();

  if (title.length < 3 || title.length > 120) {
    errors.title = "Title must be 3-120 characters.";
  }
  if (![1, 2, 3].includes(input.priority)) {
    errors.priority = "Choose priority 1, 2 or 3.";
  }
  if (!SKILLS.includes(input.skill)) {
    errors.skill = "Choose a skill.";
  }
  if (!Number.isInteger(input.effortPoints) || input.effortPoints < 1 || input.effortPoints > 5) {
    errors.effortPoints = "Effort must be a whole number from 1 to 5.";
  }
  return errors;
}