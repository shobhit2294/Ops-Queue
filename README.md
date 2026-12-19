# Ops Queue

A small request triage and assignment app. I built it for the QuickOps Full Stack Engineer assessment.

## 1. What it does

- Shows a queue of operational requests with priority, skill, effort and status.
- Lets a coordinator add a new request using a form.
- Has a **Run assignment** button that gives requests to agents based on skill and capacity.
- A request that cannot be assigned stays visible and shows the reason.
- Everything is saved in a SQLite file, so the data is still there after a restart.

## 2. Tech used

- **Backend:** Node 22, Express, TypeScript, SQLite (better-sqlite3)
- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, plain CSS
- **Tests:** Vitest and Supertest
- I kept backend and frontend in two separate folders. The frontend only talks to the backend through the HTTP API.

## 3. Project structure

```
ops-queue/
├── README.md
├── backend/
│   ├── data/seed.json          given agents and requests
│   ├── src/
│   │   ├── types.ts            shared types
│   │   ├── validation.ts       checks input for a new request
│   │   ├── assignment.ts       the assignment algorithm (pure function)
│   │   ├── db.ts               tables and one-time seeding
│   │   ├── repository.ts       database reads and writes
│   │   ├── app.ts              routes and error handling
│   │   └── server.ts           starts the server on port 4000
│   └── tests/                  assignment, validation and API tests
└── frontend/
    └── src/
        ├── app/                page, layout, styles
        ├── components/         filters, request cards, form, agents, summary, toast
        └── lib/                api calls, types, labels, form validation
```

## 4. How to set it up and run it

**Needs:** Node 22 LTS.
I first tried Node 26 and `better-sqlite3` would not install because it has no prebuilt file for that version. Node 22 works fine.

**Backend** (first terminal)

1. `cd backend`
2. `npm install`
3. `npm run dev`
4. It runs on http://localhost:4000. The database file is created and filled from `seed.json` on the first start.

**Frontend** (second terminal)

1. `cd frontend`
2. `npm install`
3. `npm run dev`
4. Open http://localhost:3000. The backend must already be running.

**Other notes**

- To use a different API address, set `NEXT_PUBLIC_API_URL` (the default is `http://localhost:4000`).
- To reset the data, stop the backend and delete the `backend/data/opsqueue.db` files. It will be re-seeded on the next start.
- `PORT` and `DB_PATH` can be set as environment variables for the backend.

## 5. Running the tests

1. `cd backend`
2. `npm test`
3. There are 54 tests in 3 files, and all of them pass.

What the tests cover:

- Skill mismatch gives `no_matching_skill`.
- Not enough capacity gives `no_capacity`.
- Exact fit is allowed.
- The agent with the most capacity left is chosen, and ties go to the lowest agent ID.
- Order is priority, then createdAt, then request ID.
- Running twice gives the same state and never changes an existing assignment.
- Validation rules (title length, priority, skill, effort, wrong types).
- Bad JSON and a missing body return a 400.
- The exact result on the seed data.
- Data is still there after reopening the database file (restart test).

## 6. API routes

| Method | Route | What it does |
|---|---|---|
| GET | `/api/health` | Checks the server is up |
| GET | `/api/agents` | Agents with used and remaining capacity and their assigned request IDs |
| GET | `/api/requests` | Requests in queue order. Optional filters: `?priority=1`, `?assignment=assigned` or `unassigned`, `?agentId=A1` |
| GET | `/api/requests/:id` | One request, 404 if it does not exist |
| POST | `/api/requests` | Creates a request from `{ title, priority, skill, effortPoints }` and returns 201 |
| POST | `/api/assignments/run` | Runs the assignment and returns a summary |

- Errors always look like `{ "error": { "code", "message", "details" } }`.
- Error codes: `VALIDATION_ERROR` (400, lists each bad field), `MALFORMED_JSON` (400), `INVALID_FILTER` (400), `NOT_FOUND` (404), `PAYLOAD_TOO_LARGE` (413), `INTERNAL_ERROR` (500).
- The run summary has `processedCount`, `assignedCount`, `assigned`, `unassignedCount`, `unassigned` (with reasons) and a short `message`.

## 7. How the assignment works

1. Take only the requests that have no agent yet.
2. Sort them by priority (1 first), then oldest `createdAt`, then request ID.
3. Work out each agent's remaining capacity. Effort of all already-assigned requests counts.
4. For each request, keep only agents who have the skill and have enough capacity left.
5. Pick the agent who will have the most capacity left after taking it. If tied, pick the lowest agent ID.
6. If no agent has the skill, save `no_matching_skill`.
7. If agents have the skill but none has room, save `no_capacity`.
8. Requests that are already assigned are never touched. Running it again gives the same result.

## 8. Result on the seed data

| Result | Requests |
|---|---|
| Assigned (6) | R101 to Dev, R103 to Mira, R102 to Anika, R107 to Anika, R104 to Dev, R109 to Dev |
| `no_matching_skill` | R105 (nobody has the security skill) |
| `no_capacity` | R106 and R108 |

R109 is the tie case: Dev and Mira would both have 0 points left, so Dev wins because A2 comes after A1 but Mira is A3.

## 9. Frontend notes

- Request cards show ID, priority badge, skill, effort, created time (UTC) and assignment status.
- Assigned cards show the agent name. Unassigned cards show the reason and a short explanation. New requests show "Not yet processed".
- Priority and assignment filters call the API with query parameters. There is a "Clear filters" button.
- The add-request form checks the input in the browser first and also shows errors that come back from the API.
- Run assignment shows a result panel (how many assigned, which ones are left and why) and a toast message.
- There are loading placeholders, an empty state, and an error state with a "Try again" button when the backend is down.
- The layout is one column on a phone and two columns on a wide screen. Light and dark mode both work.

## Design Notes

**Data model**

- Two tables: `agents` (id, name, skills, capacity) and `requests` (id, title, priority, skill, effort points, created time, assigned agent, unassigned reason).
- The database also has CHECK rules for priority, skill, effort and title length, so bad data cannot get in even if the API is skipped.
- I do not store used capacity. It is always the sum of effort of the agent's assigned requests, so it can never get out of sync.
- A `meta` table has a `seeded` flag so the seed data is loaded only once.

**Algorithm**

- The assignment logic is one pure function in `assignment.ts`. It has no database code, so it is easy to test.
- The repository loads the data, calls the function, and saves the result inside one SQLite transaction.
- better-sqlite3 is synchronous, so two runs can never mix together.
- Dates are compared as real times, not as text. IDs are compared by their number, so R1000 comes after R999.

**Assumptions**

- A new request has no reason until the first run looks at it, so the screen shows "Not yet processed".
- Reasons are worked out again on every run for requests that are still unassigned.
- New request IDs continue the seed pattern (R110, R111, and so on).
- The server makes the ID and `createdAt`. Any value sent by the client is ignored.
- The title is trimmed before the length check. Priority and effort must be whole numbers, so the text "2" is rejected.
- Agents come only from the seed file. There is no screen to add or edit agents.
- Created times are shown in UTC.

**One improvement with more time**

- Add a table that records every assignment run (when it ran, which request went to which agent, and why others were skipped). The UI could then show a history, and it would help with debugging and audits.

## 10. What is not finished or not done

- The frontend has no automated tests. I checked it by hand in the browser.
- No deployment. It only runs locally.
- No login, as the brief said it was not needed.
- Only one backend process is supported, because the database is a local SQLite file.
- No screens for editing or deleting a request, or for manual assignment, as the brief did not ask for them.

## 11. Time spent

- About [FILL IN] hours in total.

## 12. Screenshot

![Ops Queue screenshot](docs/screenshot.png)