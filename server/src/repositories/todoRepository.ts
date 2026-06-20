import type { Todo } from "@kaku/shared";

export interface TodoRepository {
  list(): Promise<Todo[]>;
  findById(id: string): Promise<Todo | null>;
  create(todo: Todo): Promise<Todo>;
  update(todo: Todo): Promise<Todo>;
  delete(id: string): Promise<boolean>;
}
