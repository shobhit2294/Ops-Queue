import {
  Agent,
  FieldError,
  Filters,
  NewRequestInput,
  QueueRequest,
  RunSummary,
} from "./types";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export class ApiError extends Error {
  status: number;
  code: string;
  details: FieldError[];

  constructor(status: number, code: string, message: string, details: FieldError[] = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "NETWORK", "Cannot reach the API at " + API_URL + ". Is the backend running?");
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string; details?: FieldError[] } } | null)?.error;
    throw new ApiError(
      res.status,
      err?.code ?? "HTTP_ERROR",
      err?.message ?? "Request failed with status " + res.status,
      Array.isArray(err?.details) ? err.details : []
    );
  }

  return data as T;
}

export async function getAgents(): Promise<Agent[]> {
  const data = await call<{ agents: Agent[] }>("/api/agents");
  return data.agents;
}

export async function getRequests(filters: Filters): Promise<QueueRequest[]> {
  const params = new URLSearchParams();
  if (filters.priority !== "all") params.set("priority", filters.priority);
  if (filters.assignment !== "all") params.set("assignment", filters.assignment);
  const query = params.toString();
  const data = await call<{ requests: QueueRequest[] }>("/api/requests" + (query ? "?" + query : ""));
  return data.requests;
}

export async function createRequest(input: NewRequestInput): Promise<QueueRequest> {
  const data = await call<{ request: QueueRequest }>("/api/requests", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data.request;
}

export async function runAssignment(): Promise<RunSummary> {
  return call<RunSummary>("/api/assignments/run", { method: "POST" });
}