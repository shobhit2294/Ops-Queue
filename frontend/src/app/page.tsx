"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import AgentsPanel from "@/components/AgentsPanel";
import CreateRequestForm, { CreateResult } from "@/components/CreateRequestForm";
import Filters from "@/components/Filters";
import RequestList from "@/components/RequestList";
import RunSummary from "@/components/RunSummary";
import Toast, { ToastData } from "@/components/Toast";
import { ApiError, createRequest, getAgents, getRequests, runAssignment } from "@/lib/api";
import { Agent, Filters as FilterState, NewRequestInput, QueueRequest, RunSummary as Summary } from "@/lib/types";

function messageOf(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  if (e instanceof Error) return e.message;
  return "Something went wrong.";
}

export default function Home() {
  const [filters, setFilters] = useState<FilterState>({ priority: "all", assignment: "all" });
  const [requests, setRequests] = useState<QueueRequest[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);

  const latestLoad = useRef(0);
  const toastCounter = useRef(0);

  const showToast = useCallback((kind: "success" | "error", text: string) => {
    toastCounter.current += 1;
    setToast({ id: toastCounter.current, kind, text });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const refresh = useCallback(async (f: FilterState) => {
    latestLoad.current += 1;
    const mine = latestLoad.current;
    setLoading(true);
    try {
      const [agentList, requestList] = await Promise.all([getAgents(), getRequests(f)]);
      if (mine !== latestLoad.current) return;
      setAgents(agentList);
      setRequests(requestList);
      setLoadError(null);
    } catch (e) {
      if (mine !== latestLoad.current) return;
      setLoadError(messageOf(e));
    } finally {
      if (mine === latestLoad.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh(filters);
  }, [filters, refresh]);

  async function handleCreate(input: NewRequestInput): Promise<CreateResult> {
    try {
      const created = await createRequest(input);
      showToast("success", "Added " + created.id + ": " + created.title);
      await refresh(filters);
      return { ok: true };
    } catch (e) {
      if (e instanceof ApiError && e.code === "VALIDATION_ERROR") {
        showToast("error", "Please fix the highlighted fields.");
        return { ok: false, fieldErrors: e.details };
      }
      showToast("error", messageOf(e));
      return { ok: false };
    }
  }

  async function handleRun() {
    if (running) return;
    setRunning(true);
    try {
      const result = await runAssignment();
      setSummary(result);
      if (result.processedCount === 0) {
        showToast("success", "Nothing to assign. There are no unassigned requests.");
      } else if (result.assignedCount === 0) {
        showToast("success", "Run complete. No new assignments were possible.");
      } else {
        showToast("success", "Assigned " + result.assignedCount + " of " + result.processedCount + " requests.");
      }
      await refresh(filters);
    } catch (e) {
      showToast("error", "Assignment failed: " + messageOf(e));
    } finally {
      setRunning(false);
    }
  }

  const hasFilters = filters.priority !== "all" || filters.assignment !== "all";

  return (
    <main className="page">
      <header className="topbar">
        <div>
          <h1 className="title">Ops Queue</h1>
          <p className="subtitle">Triage requests and assign them to agents by skill and capacity.</p>
        </div>
        <div className="topbar-actions">
          <a href="#add-request" className="btn btn-secondary add-link">Add request</a>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleRun}
            disabled={running}
            aria-busy={running}
          >
            {running ? "Running..." : "Run assignment"}
          </button>
        </div>
      </header>

      {summary && <RunSummary summary={summary} agents={agents} onDismiss={() => setSummary(null)} />}

      <div className="layout">
        <section className="main-col" aria-label="Request queue">
          <Filters filters={filters} onChange={setFilters} total={requests.length} loading={loading} />
          <RequestList
            requests={requests}
            agents={agents}
            loading={loading}
            error={loadError}
            onRetry={() => void refresh(filters)}
            hasFilters={hasFilters}
          />
        </section>

        <aside className="side-col">
          <div id="add-request">
            <CreateRequestForm onCreate={handleCreate} />
          </div>
          <AgentsPanel agents={agents} />
        </aside>
      </div>

      <Toast toast={toast} onDismiss={dismissToast} />
    </main>
  );
}