import cors from "cors";
import express, { NextFunction, Request, Response } from "express";
import { DB } from "./db";
import {
  createRequest,
  getRequest,
  listAgents,
  listRequests,
  RequestFilters,
  runAssignmentOperation,
} from "./repository";
import { Priority } from "./types";
import { validateNewRequest } from "./validation";

class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown
  ) {
    super(message);
  }
}

export function createApp(db: DB) {
  const app = express();

  app.use(cors()); 
  app.use(express.json({ limit: "10kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/agents", (_req, res) => {
    res.json({ agents: listAgents(db) });
  });

  app.get("/api/requests", (req, res) => {
    const filters: RequestFilters = {};

    const { priority, assignment, agentId } = req.query;

    if (priority !== undefined && priority !== "") {
      if (priority !== "1" && priority !== "2" && priority !== "3") {
        throw new HttpError(400, "INVALID_FILTER", "priority filter must be 1, 2, or 3");
      }
      filters.priority = Number(priority) as Priority;
    }

    if (assignment !== undefined && assignment !== "") {
      if (assignment !== "all" && assignment !== "assigned" && assignment !== "unassigned") {
        throw new HttpError(400, "INVALID_FILTER", "assignment filter must be all, assigned, or unassigned");
      }
      filters.assignment = assignment;
    }

    if (typeof agentId === "string" && agentId !== "") filters.agentId = agentId;

    res.json({ requests: listRequests(db, filters) });
  });

  app.get("/api/requests/:id", (req, res) => {
    const found = getRequest(db, req.params.id);
    if (!found) throw new HttpError(404, "NOT_FOUND", `Request ${req.params.id} not found`);
    res.json({ request: found });
  });

  app.post("/api/requests", (req, res) => {
    const result = validateNewRequest(req.body);
    if (!result.ok) {
      throw new HttpError(400, "VALIDATION_ERROR", "Invalid request", result.errors);
    }
    const created = createRequest(db, result.value);
    res.status(201).json({ request: created });
  });

  app.post("/api/assignments/run", (_req, res) => {
    res.json(runAssignmentOperation(db));
  });

  app.use("/api", (_req, _res, next) => {
    next(new HttpError(404, "NOT_FOUND", "Route not found"));
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({
        error: { code: err.code, message: err.message, details: err.details },
      });
      return;
    }
   
    
    const e = err as { status?: number; type?: string };
    if (e.type === "entity.parse.failed") {
      res.status(400).json({ error: { code: "MALFORMED_JSON", message: "Request body is not valid JSON" } });
      return;
    }
    if (e.type === "entity.too.large") {
      res.status(413).json({ error: { code: "PAYLOAD_TOO_LARGE", message: "Request body too large" } });
      return;
    }
    console.error(err);
    res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Something went wrong" } });
  });

  return app;
}