"use client";

import { AssignmentFilter, Filters as FilterState, PriorityFilter } from "@/lib/types";

interface Props {
  filters: FilterState;
  onChange: (next: FilterState) => void;
  total: number;
  loading: boolean;
}

const PRIORITY_OPTIONS: { value: PriorityFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "1", label: "P1" },
  { value: "2", label: "P2" },
  { value: "3", label: "P3" },
];

const ASSIGNMENT_OPTIONS: { value: AssignmentFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "assigned", label: "Assigned" },
  { value: "unassigned", label: "Unassigned" },
];

export default function Filters({ filters, onChange, total, loading }: Props) {
  const isFiltered = filters.priority !== "all" || filters.assignment !== "all";

  return (
    <div className="filters" role="group" aria-label="Queue filters">
      <div className="filter-group">
        <span className="filter-label" id="priority-label">Priority</span>
        <div className="segmented" role="group" aria-labelledby="priority-label">
          {PRIORITY_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              className={"seg" + (filters.priority === o.value ? " seg-on" : "")}
              aria-pressed={filters.priority === o.value}
              onClick={() => onChange({ ...filters, priority: o.value })}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <div className="filter-group">
        <span className="filter-label" id="assignment-label">Assignment</span>
        <div className="segmented" role="group" aria-labelledby="assignment-label">
          {ASSIGNMENT_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              className={"seg" + (filters.assignment === o.value ? " seg-on" : "")}
              aria-pressed={filters.assignment === o.value}
              onClick={() => onChange({ ...filters, assignment: o.value })}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <div className="filter-meta">
        <span className="count" aria-live="polite">
          {loading ? "Loading..." : total + (total === 1 ? " request" : " requests")}
        </span>
        {isFiltered && (
          <button
            type="button"
            className="link-btn"
            onClick={() => onChange({ priority: "all", assignment: "all" })}
          >
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}