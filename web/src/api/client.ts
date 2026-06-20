import {
  CreateTodoInputSchema,
  ListTodosQuerySchema,
  TodoSchema,
  UpdateTodoInputSchema,
  type CreateTodoInput,
  type ListTodosQuery,
  type Todo,
  type UpdateTodoInput,
} from "@kaku/shared";
import { z } from "zod";

const TodoListSchema = z.array(TodoSchema);

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly issues?: Array<{ path: string; message: string }>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(
  url: string,
  init: RequestInit | undefined,
  parser: (raw: unknown) => T,
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const message =
      (body && typeof body.error === "string" && body.error) ||
      `Request failed with status ${res.status}`;
    throw new ApiError(res.status, message, body?.issues);
  }
  return parser(body);
}

export const api = {
  list(query: ListTodosQuery = {}): Promise<Todo[]> {
    const parsed = ListTodosQuerySchema.parse(query);
    const params = new URLSearchParams();
    if (parsed.filter) params.set("filter", parsed.filter);
    if (parsed.sort) params.set("sort", parsed.sort);
    if (parsed.order) params.set("order", parsed.order);
    const qs = params.toString();
    return request(`/api/todos${qs ? `?${qs}` : ""}`, undefined, (raw) =>
      TodoListSchema.parse(raw),
    );
  },

  get(id: string): Promise<Todo> {
    return request(`/api/todos/${id}`, undefined, (raw) =>
      TodoSchema.parse(raw),
    );
  },

  create(input: CreateTodoInput): Promise<Todo> {
    const body = CreateTodoInputSchema.parse(input);
    return request(
      "/api/todos",
      { method: "POST", body: JSON.stringify(body) },
      (raw) => TodoSchema.parse(raw),
    );
  },

  update(id: string, input: UpdateTodoInput): Promise<Todo> {
    const body = UpdateTodoInputSchema.parse(input);
    return request(
      `/api/todos/${id}`,
      { method: "PUT", body: JSON.stringify(body) },
      (raw) => TodoSchema.parse(raw),
    );
  },

  setCompleted(id: string, isCompleted: boolean): Promise<Todo> {
    const action = isCompleted ? "complete" : "incomplete";
    return request(
      `/api/todos/${id}/${action}`,
      { method: "PATCH" },
      (raw) => TodoSchema.parse(raw),
    );
  },

  delete(id: string): Promise<void> {
    return request(`/api/todos/${id}`, { method: "DELETE" }, () => undefined);
  },
};
