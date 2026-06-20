import type { Todo } from "@kaku/shared";
import type { TodoRepository } from "./todoRepository.js";

export class InMemoryTodoRepository implements TodoRepository {
  private readonly items = new Map<string, Todo>();

  constructor(seed: Todo[] = []) {
    for (const todo of seed) this.items.set(todo.id, todo);
  }

  async list(): Promise<Todo[]> {
    return Array.from(this.items.values());
  }

  async findById(id: string): Promise<Todo | null> {
    return this.items.get(id) ?? null;
  }

  async create(todo: Todo): Promise<Todo> {
    this.items.set(todo.id, todo);
    return todo;
  }

  async update(todo: Todo): Promise<Todo> {
    this.items.set(todo.id, todo);
    return todo;
  }

  async delete(id: string): Promise<boolean> {
    return this.items.delete(id);
  }
}
