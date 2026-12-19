"use client";

import { FormEvent, useState } from "react";
import { SKILL_LABEL } from "@/lib/format";
import { FieldError, NewRequestInput } from "@/lib/types";
import { validateInput } from "@/lib/validate";

export type CreateResult = { ok: true } | { ok: false; fieldErrors?: FieldError[] };

interface Props {
  onCreate: (input: NewRequestInput) => Promise<CreateResult>;
}

export default function CreateRequestForm({ onCreate }: Props) {
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("2");
  const [skill, setSkill] = useState("api");
  const [effort, setEffort] = useState("1");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;

    const input: NewRequestInput = {
      title: title.trim(),
      priority: Number(priority),
      skill,
      effortPoints: Number(effort),
    };

    const found = validateInput(input);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    const result = await onCreate(input);
    setSubmitting(false);

    if (result.ok) {
      setTitle("");
      setErrors({});
    } else if (result.fieldErrors) {
      const mapped: Record<string, string> = {};
      for (const fe of result.fieldErrors) mapped[fe.field] = fe.message;
      setErrors(mapped);
    }
  }

  return (
    <section className="panel" aria-labelledby="form-heading">
      <h2 id="form-heading" className="panel-title">Add a request</h2>
      <form onSubmit={handleSubmit} noValidate className="form">
        <div className="field">
          <label htmlFor="title">Title</label>
          <input
            id="title"
            name="title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Checkout page returns 500"
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={errors.title ? "title-error" : "title-hint"}
            autoComplete="off"
          />
          {errors.title ? (
            <p id="title-error" className="field-error">{errors.title}</p>
          ) : (
            <p id="title-hint" className="hint">{title.trim().length}/120 characters (min 3)</p>
          )}
        </div>

        <div className="row">
          <div className="field">
            <label htmlFor="priority">Priority</label>
            <select id="priority" value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="1">1 High</option>
              <option value="2">2 Med</option>
              <option value="3">3 Low</option>
            </select>
            {errors.priority && <p className="field-error">{errors.priority}</p>}
          </div>

          <div className="field">
            <label htmlFor="skill">Skill</label>
            <select id="skill" value={skill} onChange={(e) => setSkill(e.target.value)}>
              {Object.entries(SKILL_LABEL).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            {errors.skill && <p className="field-error">{errors.skill}</p>}
          </div>

          <div className="field">
            <label htmlFor="effort">Effort</label>
            <select id="effort" value={effort} onChange={(e) => setEffort(e.target.value)}>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>{n} {n === 1 ? "pt" : "pts"}</option>
              ))}
            </select>
            {errors.effortPoints && <p className="field-error">{errors.effortPoints}</p>}
          </div>
        </div>

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? "Adding..." : "Add request"}
        </button>
      </form>
    </section>
  );
}