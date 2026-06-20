# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

All commands run from the repo root unless noted. The repo uses npm workspaces (`shared`, `server`, `web`).

| Task | Command |
|---|---|
| Install everything | `npm install` |
| Dev (Fastify + Vite together) | `npm run dev` — server on `:3000`, Vite on `:5173` proxying `/api` |
| Run all tests | `npm test` |
| Single workspace tests | `npm test -w server` / `-w web` / `-w shared` |
| Single test file | `npm test -w server -- test/unit/todoService.test.ts` |
| Watch a test file | `npm test -w server -- --watch test/integration/todos.routes.test.ts` |
| Build everything | `npm run build` (order: `shared` → `server` → `web`) |
| Production start | `npm start` — single Fastify process serves API + built SPA on `:3000` |
| Docker | `docker build -t kaku . && docker run -p 3000:3000 -v $PWD/data:/app/data kaku` |

Data file lives at `server/data/todos.json` in dev, `/app/data/todos.json` in the container. Mount a volume to persist.

## Architecture

**Three workspaces, one direction of dependency:** `web` and `server` both depend on `shared`; they never depend on each other at the source level.

```
shared/  ──►  Zod schemas + inferred TS types (single source of truth)
                    │
        ┌───────────┴───────────┐
        ▼                       ▼
     server/                  web/
   (Fastify API)           (React SPA)
```

### Server: layered, repository-backed

```
routes/todos.ts         HTTP layer — request validation (Zod via @fastify/type-provider-zod)
        │
services/todoService.ts business logic — filter/sort, "overdue" rule, ID + timestamp assignment
        │
repositories/TodoRepository  interface
        ├── JsonFileTodoRepository    default; atomic writes (tmp file + rename)
        └── InMemoryTodoRepository    used by tests
```

Wiring lives in `app.ts` as a `buildApp({ repository })` factory — this is what makes integration tests fast: they construct an app with `InMemoryTodoRepository` and exercise routes via Fastify's `app.inject()` (no real port binding). `server.ts` is just the production entry point that picks `JsonFileTodoRepository` and calls `listen()`.

Errors flow as domain types (`NotFoundError`, `ValidationError`) and are mapped to HTTP by a single error handler — routes never set status codes for failure paths directly.

### Shared schemas are the contract

Validation, types, and the API contract all come from one Zod schema set in `shared/src/schemas.ts`. The server uses them as Fastify schemas (validates request bodies/queries and types route handlers). The web client uses them to validate forms and to type API responses. **Do not duplicate these shapes** — change `shared` and both sides update together.

### Web: thin client, server state in TanStack Query

- `api/client.ts` — typed `fetch` wrapper; response parsing uses the shared Zod schemas.
- `hooks/useTodos.ts` — TanStack Query owns server state; mutations invalidate the list query.
- Components are presentational; there is no client-side store.

### Production deployment is one process

In production the server registers `@fastify/static` for `web/dist` at `/`. There is no separate web container or CDN step — `npm start` and the Docker image both serve API + SPA from the same Fastify instance on `:3000`.

## Testing notes

- **Vitest everywhere** — same runner in all three workspaces.
- **Server integration tests use `app.inject()`**, not a live HTTP listener. If you find yourself starting a server in a test, you're going against the grain.
- **Frontend smoke tests use MSW** to mock the API at the network layer — they exercise the real `useTodos` hooks, not stubs.
- The "overdue" filter is date-sensitive; tests should pin "today" rather than relying on `new Date()` at call time.

## Conventions

- TypeScript `strict` is on across all workspaces; do not loosen it locally.
- New endpoints: add the schema to `shared` first, then route → service → repository, in that order.
- New repository implementations must satisfy the `TodoRepository` interface and be swappable in `buildApp`.
