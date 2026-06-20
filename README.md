# Kaku — Todo App

A small to-do list application built as a TypeScript monorepo: a Fastify REST API
backed by JSON-file persistence, with a React + Vite SPA on top. The focus is on
architecture, separation of concerns, and a tight test suite — not visual polish.

## Quickstart

```bash
npm install              # install all three workspaces
npm test                 # run all Vitest suites (server + web)
npm run dev              # Fastify on :3000, Vite on :5173 (proxies /api → :3000)
```

Open <http://localhost:5173>. The dev server proxies `/api/*` to the Fastify server.

### Production build

```bash
npm run build            # build shared → server → web in order
npm start                # one Fastify process serves the API and the built SPA on :3000
```

### Docker

```bash
docker build -t kaku .
docker run --rm -p 3000:3000 -v "$PWD/data:/app/data" kaku
```

The container persists todos to `/app/data/todos.json`; mount a host directory to
preserve them across runs.

## Architecture

```
shared/   Zod schemas + inferred TS types — single source of truth
   │
   ├─► server/   Fastify routes → service → repository (JSON file or in-memory)
   └─► web/      React SPA — TanStack Query hooks call /api/todos
```

The server is layered intentionally:

- **`routes/todos.ts`** — HTTP concerns only. Validates input via Zod schemas from
  `@kaku/shared` (using `fastify-type-provider-zod`), and returns the result of
  service calls.
- **`services/todoService.ts`** — business rules (id and timestamp assignment,
  the "overdue" definition, filter/sort). Uses an injected `clock` so date
  behaviour is deterministic in tests.
- **`repositories/TodoRepository`** — the storage interface. Two
  implementations: `JsonFileTodoRepository` (default, with atomic writes via
  `tmp` + rename) and `InMemoryTodoRepository` (used by tests). The interface is
  what enables swapping to a real database later without touching routes or the
  service.

`app.ts` exposes a `buildApp({ repository, clock, ... })` factory. Integration
tests exercise the full HTTP stack by injecting an in-memory repository and
calling Fastify's `app.inject()` — no real port is ever bound.

The SPA imports the same Zod schemas from `@kaku/shared` so types and validation
on the client and server can never drift apart.

## REST API

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/todos` | Create a todo |
| `GET` | `/api/todos` | List todos. Query: `filter=completed\|incomplete\|overdue`, `sort=createdAt\|dueDate\|title`, `order=asc\|desc` |
| `GET` | `/api/todos/:id` | Fetch a single todo |
| `PUT` | `/api/todos/:id` | Update title, description, and/or dueDate |
| `PATCH` | `/api/todos/:id/complete` | Mark a todo complete |
| `PATCH` | `/api/todos/:id/incomplete` | Mark a todo incomplete |
| `DELETE` | `/api/todos/:id` | Delete a todo (returns `204`) |
| `GET` | `/api/health` | Liveness probe |

Validation errors return `400` with a structured `{ error, issues }` body.
Unknown ids return `404`.

### Example

```bash
curl -X POST http://localhost:3000/api/todos \
  -H 'Content-Type: application/json' \
  -d '{"title":"Buy milk","dueDate":"2026-06-25"}'

curl 'http://localhost:3000/api/todos?filter=incomplete&sort=dueDate'
```

## Tests

```bash
npm test                                 # all workspaces
npm test -w server                       # server unit + integration
npm test -w web                          # SPA smoke test (RTL + MSW)
npm test -w server -- test/unit/...      # a single file
```

- **Server unit tests** exercise `TodoService` with the in-memory repository
  and a pinned clock so "overdue" boundaries are deterministic.
- **Server integration tests** drive the real routes via `app.inject()`,
  covering happy paths, 400 on invalid input, and 404 on unknown ids.
- **Web smoke test** mounts `<App />` with a real `QueryClient` and a real
  `useTodos` hook — only the network layer is mocked (MSW). Covers
  create → complete → delete end-to-end.

## Data model

```ts
type Todo = {
  id: string;            // uuid v4, generated server-side
  title: string;         // required, trimmed, 1–200 chars
  description?: string;  // optional, ≤2000 chars
  dueDate?: string;      // YYYY-MM-DD (validated as a real date)
  isCompleted: boolean;  // defaults to false on create
  createdAt: string;     // ISO 8601
  updatedAt: string;     // ISO 8601 — bumped on every mutation
};
```

The persistence file is JSON with shape `{ version: 1, todos: Todo[] }`. The
repository validates the file with Zod on load, so a corrupt or out-of-shape
file fails loudly instead of silently mis-typed.

## Environment variables

| Var | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `HOST` | `0.0.0.0` | Bind host |
| `DATA_FILE` | `./server/data/todos.json` | Path to the JSON store |
| `STATIC_DIR` | `../web/dist` | Static SPA directory (production only) |
| `NODE_ENV` | — | When `production`, the server registers `@fastify/static` and serves the SPA |
