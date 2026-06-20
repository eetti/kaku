import { randomUUID } from "node:crypto";
import type {
  CreateTodoInput,
  ListTodosQuery,
  Todo,
  UpdateTodoInput,
} from "@kaku/shared";
import { NotFoundError } from "../errors.js";
import type { TodoRepository } from "../repositories/todoRepository.js";

export type Clock = () => Date;

export type TodoServiceDeps = {
  repository: TodoRepository;
  clock?: Clock;
  idFactory?: () => string;
};

export class TodoService {
  private readonly repository: TodoRepository;
  private readonly clock: Clock;
  private readonly idFactory: () => string;

  constructor(deps: TodoServiceDeps) {
    this.repository = deps.repository;
    this.clock = deps.clock ?? (() => new Date());
    this.idFactory = deps.idFactory ?? randomUUID;
  }

  async create(input: CreateTodoInput): Promise<Todo> {
    const now = this.clock().toISOString();
    const todo: Todo = {
      id: this.idFactory(),
      title: input.title,
      description: input.description,
      dueDate: input.dueDate,
      isCompleted: false,
      createdAt: now,
      updatedAt: now,
    };
    return this.repository.create(todo);
  }

  async findById(id: string): Promise<Todo> {
    const existing = await this.repository.findById(id);
    if (!existing) throw new NotFoundError("Todo", id);
    return existing;
  }

  async update(id: string, input: UpdateTodoInput): Promise<Todo> {
    const existing = await this.findById(id);
    const next: Todo = {
      ...existing,
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.dueDate !== undefined ? { dueDate: input.dueDate } : {}),
      updatedAt: this.clock().toISOString(),
    };
    return this.repository.update(next);
  }

  async markCompleted(id: string): Promise<Todo> {
    return this.setCompleted(id, true);
  }

  async markIncomplete(id: string): Promise<Todo> {
    return this.setCompleted(id, false);
  }

  private async setCompleted(id: string, isCompleted: boolean): Promise<Todo> {
    const existing = await this.findById(id);
    if (existing.isCompleted === isCompleted) return existing;
    const next: Todo = {
      ...existing,
      isCompleted,
      updatedAt: this.clock().toISOString(),
    };
    return this.repository.update(next);
  }

  async delete(id: string): Promise<void> {
    const deleted = await this.repository.delete(id);
    if (!deleted) throw new NotFoundError("Todo", id);
  }

  async list(query: ListTodosQuery = {}): Promise<Todo[]> {
    const all = await this.repository.list();
    const filtered = this.applyFilter(all, query);
    return this.applySort(filtered, query);
  }

  private applyFilter(items: Todo[], query: ListTodosQuery): Todo[] {
    if (!query.filter) return items;
    if (query.filter === "completed") return items.filter((t) => t.isCompleted);
    if (query.filter === "incomplete")
      return items.filter((t) => !t.isCompleted);
    const today = formatDate(this.clock());
    return items.filter(
      (t) => !t.isCompleted && t.dueDate !== undefined && t.dueDate < today,
    );
  }

  private applySort(items: Todo[], query: ListTodosQuery): Todo[] {
    const field = query.sort ?? "createdAt";
    const order = query.order ?? "asc";
    const direction = order === "asc" ? 1 : -1;
    return [...items].sort((a, b) => {
      const cmp = compareField(a, b, field);
      if (cmp !== 0) return cmp * direction;
      if (a.createdAt < b.createdAt) return -1;
      if (a.createdAt > b.createdAt) return 1;
      return 0;
    });
  }
}

function compareField(
  a: Todo,
  b: Todo,
  field: "dueDate" | "createdAt" | "title",
): number {
  if (field === "dueDate") {
    const av = a.dueDate ?? "";
    const bv = b.dueDate ?? "";
    if (av === bv) return 0;
    if (av === "") return 1;
    if (bv === "") return -1;
    return av < bv ? -1 : 1;
  }
  const av = a[field];
  const bv = b[field];
  if (av === bv) return 0;
  return av < bv ? -1 : 1;
}

function formatDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
