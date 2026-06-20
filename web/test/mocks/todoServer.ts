import { HttpResponse, http } from "msw";
import { setupServer } from "msw/node";
import type { Todo } from "@kaku/shared";

type TodoStore = Map<string, Todo>;

let store: TodoStore = new Map();
let counter = 0;

export function resetTodoStore(): void {
  store = new Map();
  counter = 0;
}

function nextId(): string {
  counter += 1;
  return `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`;
}

function nowIso(): string {
  return new Date("2026-06-20T12:00:00.000Z").toISOString();
}

export const todoHandlers = [
  http.get("/api/todos", () => {
    return HttpResponse.json(Array.from(store.values()));
  }),

  http.get("/api/todos/:id", ({ params }) => {
    const id = params.id as string;
    const existing = store.get(id);
    if (!existing) return HttpResponse.json({ error: "not found" }, { status: 404 });
    return HttpResponse.json(existing);
  }),

  http.put("/api/todos/:id", async ({ params, request }) => {
    const id = params.id as string;
    const existing = store.get(id);
    if (!existing) return HttpResponse.json({ error: "not found" }, { status: 404 });
    const body = (await request.json()) as Partial<
      Pick<Todo, "title" | "description" | "dueDate">
    >;
    const next: Todo = {
      ...existing,
      ...(body.title !== undefined ? { title: body.title } : {}),
      ...(body.description !== undefined
        ? { description: body.description }
        : {}),
      ...(body.dueDate !== undefined ? { dueDate: body.dueDate } : {}),
      updatedAt: nowIso(),
    };
    store.set(id, next);
    return HttpResponse.json(next);
  }),

  http.post("/api/todos", async ({ request }) => {
    const body = (await request.json()) as {
      title: string;
      description?: string;
      dueDate?: string;
    };
    const todo: Todo = {
      id: nextId(),
      title: body.title,
      description: body.description,
      dueDate: body.dueDate,
      isCompleted: false,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    store.set(todo.id, todo);
    return HttpResponse.json(todo, { status: 201 });
  }),

  http.patch("/api/todos/:id/complete", ({ params }) => {
    const id = params.id as string;
    const existing = store.get(id);
    if (!existing) return HttpResponse.json({ error: "not found" }, { status: 404 });
    const next: Todo = { ...existing, isCompleted: true, updatedAt: nowIso() };
    store.set(id, next);
    return HttpResponse.json(next);
  }),

  http.patch("/api/todos/:id/incomplete", ({ params }) => {
    const id = params.id as string;
    const existing = store.get(id);
    if (!existing) return HttpResponse.json({ error: "not found" }, { status: 404 });
    const next: Todo = { ...existing, isCompleted: false, updatedAt: nowIso() };
    store.set(id, next);
    return HttpResponse.json(next);
  }),

  http.delete("/api/todos/:id", ({ params }) => {
    const id = params.id as string;
    if (!store.delete(id)) {
      return HttpResponse.json({ error: "not found" }, { status: 404 });
    }
    return new HttpResponse(null, { status: 204 });
  }),
];

export const server = setupServer(...todoHandlers);
