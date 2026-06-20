import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { TodoSchema, type Todo } from "@kaku/shared";
import { z } from "zod";
import type { TodoRepository } from "./todoRepository.js";

const FileSchema = z.object({
  version: z.literal(1),
  todos: z.array(TodoSchema),
});

type FileShape = z.infer<typeof FileSchema>;

export class JsonFileTodoRepository implements TodoRepository {
  private cache: Map<string, Todo> | null = null;
  private writeChain: Promise<unknown> = Promise.resolve();

  constructor(private readonly filePath: string) {}

  private async load(): Promise<Map<string, Todo>> {
    if (this.cache) return this.cache;
    try {
      const raw = await readFile(this.filePath, "utf8");
      const parsed = FileSchema.parse(JSON.parse(raw));
      this.cache = new Map(parsed.todos.map((t) => [t.id, t]));
    } catch (err: unknown) {
      if (isNodeError(err) && err.code === "ENOENT") {
        this.cache = new Map();
      } else {
        throw err;
      }
    }
    return this.cache;
  }

  private async flush(): Promise<void> {
    const items = this.cache ? Array.from(this.cache.values()) : [];
    const payload: FileShape = { version: 1, todos: items };
    const dir = path.dirname(this.filePath);
    await mkdir(dir, { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.tmp`;
    await writeFile(tmp, JSON.stringify(payload, null, 2), "utf8");
    await rename(tmp, this.filePath);
  }

  private enqueueWrite(): Promise<void> {
    const next = this.writeChain.then(() => this.flush());
    this.writeChain = next.catch(() => undefined);
    return next;
  }

  async list(): Promise<Todo[]> {
    const items = await this.load();
    return Array.from(items.values());
  }

  async findById(id: string): Promise<Todo | null> {
    const items = await this.load();
    return items.get(id) ?? null;
  }

  async create(todo: Todo): Promise<Todo> {
    const items = await this.load();
    items.set(todo.id, todo);
    await this.enqueueWrite();
    return todo;
  }

  async update(todo: Todo): Promise<Todo> {
    const items = await this.load();
    items.set(todo.id, todo);
    await this.enqueueWrite();
    return todo;
  }

  async delete(id: string): Promise<boolean> {
    const items = await this.load();
    const existed = items.delete(id);
    if (existed) await this.enqueueWrite();
    return existed;
  }
}

function isNodeError(e: unknown): e is NodeJS.ErrnoException {
  return e instanceof Error && "code" in e;
}
