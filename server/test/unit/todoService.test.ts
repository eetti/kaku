import { describe, expect, it } from "vitest";
import { NotFoundError } from "../../src/errors.js";
import { InMemoryTodoRepository } from "../../src/repositories/inMemoryTodoRepository.js";
import { TodoService } from "../../src/services/todoService.js";

function makeService(opts: { now?: Date; idSeed?: string[] } = {}) {
  const repository = new InMemoryTodoRepository();
  const now = opts.now ?? new Date("2026-06-20T12:00:00.000Z");
  let nowRef = now;
  const seed = [...(opts.idSeed ?? [])];
  let counter = 0;
  const service = new TodoService({
    repository,
    clock: () => nowRef,
    idFactory: () => {
      const id = seed[counter] ?? `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`;
      counter += 1;
      return id;
    },
  });
  return {
    repository,
    service,
    setNow: (d: Date) => {
      nowRef = d;
    },
  };
}

describe("TodoService.create", () => {
  it("assigns id, timestamps, and defaults isCompleted to false", async () => {
    const { service } = makeService({ now: new Date("2026-06-20T12:00:00.000Z") });
    const todo = await service.create({ title: "Write tests" });
    expect(todo).toMatchObject({
      title: "Write tests",
      isCompleted: false,
      createdAt: "2026-06-20T12:00:00.000Z",
      updatedAt: "2026-06-20T12:00:00.000Z",
    });
    expect(todo.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("preserves optional description and dueDate", async () => {
    const { service } = makeService();
    const todo = await service.create({
      title: "Prepare review",
      description: "Read the spec",
      dueDate: "2026-07-01",
    });
    expect(todo.description).toBe("Read the spec");
    expect(todo.dueDate).toBe("2026-07-01");
  });
});

describe("TodoService.update", () => {
  it("only mutates allowed fields and bumps updatedAt", async () => {
    const ctx = makeService({ now: new Date("2026-06-20T10:00:00.000Z") });
    const created = await ctx.service.create({
      title: "Original",
      description: "first",
    });
    ctx.setNow(new Date("2026-06-21T08:00:00.000Z"));
    const updated = await ctx.service.update(created.id, { title: "Renamed" });
    expect(updated.title).toBe("Renamed");
    expect(updated.description).toBe("first");
    expect(updated.createdAt).toBe(created.createdAt);
    expect(updated.updatedAt).toBe("2026-06-21T08:00:00.000Z");
  });

  it("throws NotFoundError when the id does not exist", async () => {
    const { service } = makeService();
    await expect(
      service.update("11111111-1111-4111-8111-111111111111", { title: "x" }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("TodoService.markCompleted / markIncomplete", () => {
  it("is idempotent and bumps updatedAt only on real transitions", async () => {
    const ctx = makeService({ now: new Date("2026-06-20T10:00:00.000Z") });
    const created = await ctx.service.create({ title: "Toggle me" });

    ctx.setNow(new Date("2026-06-20T11:00:00.000Z"));
    const completed = await ctx.service.markCompleted(created.id);
    expect(completed.isCompleted).toBe(true);
    expect(completed.updatedAt).toBe("2026-06-20T11:00:00.000Z");

    ctx.setNow(new Date("2026-06-20T12:00:00.000Z"));
    const completedAgain = await ctx.service.markCompleted(created.id);
    expect(completedAgain.isCompleted).toBe(true);
    expect(completedAgain.updatedAt).toBe("2026-06-20T11:00:00.000Z");

    const incomplete = await ctx.service.markIncomplete(created.id);
    expect(incomplete.isCompleted).toBe(false);
    expect(incomplete.updatedAt).toBe("2026-06-20T12:00:00.000Z");
  });
});

describe("TodoService.delete", () => {
  it("throws NotFoundError when the id does not exist", async () => {
    const { service } = makeService();
    await expect(
      service.delete("22222222-2222-4222-8222-222222222222"),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("TodoService.list — filtering", () => {
  it("filters by completed / incomplete", async () => {
    const ctx = makeService({ now: new Date("2026-06-20T10:00:00.000Z") });
    const a = await ctx.service.create({ title: "A" });
    const b = await ctx.service.create({ title: "B" });
    await ctx.service.create({ title: "C" });
    await ctx.service.markCompleted(a.id);
    await ctx.service.markCompleted(b.id);

    const completed = await ctx.service.list({ filter: "completed" });
    expect(completed.map((t) => t.title).sort()).toEqual(["A", "B"]);

    const incomplete = await ctx.service.list({ filter: "incomplete" });
    expect(incomplete.map((t) => t.title)).toEqual(["C"]);
  });

  it("filters overdue: incomplete AND dueDate before today", async () => {
    const ctx = makeService({ now: new Date("2026-06-20T15:00:00.000Z") });
    const overdue = await ctx.service.create({
      title: "Overdue",
      dueDate: "2026-06-19",
    });
    await ctx.service.create({ title: "Today", dueDate: "2026-06-20" });
    await ctx.service.create({ title: "Future", dueDate: "2026-07-01" });
    const done = await ctx.service.create({
      title: "Done past",
      dueDate: "2026-06-01",
    });
    await ctx.service.markCompleted(done.id);
    await ctx.service.create({ title: "No due date" });

    const result = await ctx.service.list({ filter: "overdue" });
    expect(result.map((t) => t.title)).toEqual(["Overdue"]);
    expect(result[0]?.id).toBe(overdue.id);
  });
});

describe("TodoService.list — sorting", () => {
  it("sorts ascending and descending on each field", async () => {
    const ctx = makeService({ now: new Date("2026-06-20T10:00:00.000Z") });
    await ctx.service.create({ title: "Charlie", dueDate: "2026-07-01" });
    ctx.setNow(new Date("2026-06-20T11:00:00.000Z"));
    await ctx.service.create({ title: "Alpha", dueDate: "2026-06-25" });
    ctx.setNow(new Date("2026-06-20T12:00:00.000Z"));
    await ctx.service.create({ title: "Bravo" });

    const byTitleAsc = await ctx.service.list({ sort: "title" });
    expect(byTitleAsc.map((t) => t.title)).toEqual([
      "Alpha",
      "Bravo",
      "Charlie",
    ]);
    const byTitleDesc = await ctx.service.list({ sort: "title", order: "desc" });
    expect(byTitleDesc.map((t) => t.title)).toEqual([
      "Charlie",
      "Bravo",
      "Alpha",
    ]);

    const byDueAsc = await ctx.service.list({ sort: "dueDate" });
    expect(byDueAsc.map((t) => t.title)).toEqual(["Alpha", "Charlie", "Bravo"]);
    const byCreated = await ctx.service.list({ sort: "createdAt" });
    expect(byCreated.map((t) => t.title)).toEqual([
      "Charlie",
      "Alpha",
      "Bravo",
    ]);
  });
});
