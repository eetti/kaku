import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../src/app.js";
import { InMemoryTodoRepository } from "../../src/repositories/inMemoryTodoRepository.js";

let app: FastifyInstance;

beforeEach(async () => {
  const repository = new InMemoryTodoRepository();
  app = await buildApp({
    repository,
    clock: () => new Date("2026-06-20T12:00:00.000Z"),
  });
});

afterEach(async () => {
  await app.close();
});

describe("POST /api/todos", () => {
  it("creates a todo and returns 201 with the resource", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/todos",
      payload: { title: "Write integration tests" },
    });
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body).toMatchObject({
      title: "Write integration tests",
      isCompleted: false,
    });
    expect(body.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("returns 400 with structured issues on missing title", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/todos",
      payload: {},
    });
    expect(res.statusCode).toBe(400);
    const body = res.json();
    expect(body.error).toBeTruthy();
    expect(Array.isArray(body.issues)).toBe(true);
  });

  it("returns 400 on malformed dueDate", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/todos",
      payload: { title: "x", dueDate: "tomorrow" },
    });
    expect(res.statusCode).toBe(400);
  });
});

describe("GET /api/todos", () => {
  it("lists all todos with default sort by createdAt asc", async () => {
    await app.inject({
      method: "POST",
      url: "/api/todos",
      payload: { title: "First" },
    });
    await app.inject({
      method: "POST",
      url: "/api/todos",
      payload: { title: "Second" },
    });
    const res = await app.inject({ method: "GET", url: "/api/todos" });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.map((t: { title: string }) => t.title)).toEqual([
      "First",
      "Second",
    ]);
  });

  it("rejects bad query params with 400", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/todos?sort=bogus",
    });
    expect(res.statusCode).toBe(400);
  });
});

describe("GET /api/todos/:id", () => {
  it("returns 200 for an existing todo", async () => {
    const created = (
      await app.inject({
        method: "POST",
        url: "/api/todos",
        payload: { title: "Find me" },
      })
    ).json();
    const res = await app.inject({
      method: "GET",
      url: `/api/todos/${created.id}`,
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().title).toBe("Find me");
  });

  it("returns 404 when the id is unknown", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/todos/00000000-0000-4000-8000-000000000000",
    });
    expect(res.statusCode).toBe(404);
  });

  it("returns 400 when the id is not a uuid", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/todos/not-a-uuid",
    });
    expect(res.statusCode).toBe(400);
  });
});

describe("PUT /api/todos/:id", () => {
  it("updates an existing todo", async () => {
    const created = (
      await app.inject({
        method: "POST",
        url: "/api/todos",
        payload: { title: "Old" },
      })
    ).json();
    const res = await app.inject({
      method: "PUT",
      url: `/api/todos/${created.id}`,
      payload: { title: "New" },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().title).toBe("New");
  });

  it("returns 400 when no fields are provided", async () => {
    const created = (
      await app.inject({
        method: "POST",
        url: "/api/todos",
        payload: { title: "x" },
      })
    ).json();
    const res = await app.inject({
      method: "PUT",
      url: `/api/todos/${created.id}`,
      payload: {},
    });
    expect(res.statusCode).toBe(400);
  });
});

describe("PATCH complete/incomplete", () => {
  it("marks a todo complete and then incomplete", async () => {
    const created = (
      await app.inject({
        method: "POST",
        url: "/api/todos",
        payload: { title: "toggle" },
      })
    ).json();

    const completed = await app.inject({
      method: "PATCH",
      url: `/api/todos/${created.id}/complete`,
    });
    expect(completed.statusCode).toBe(200);
    expect(completed.json().isCompleted).toBe(true);

    const incomplete = await app.inject({
      method: "PATCH",
      url: `/api/todos/${created.id}/incomplete`,
    });
    expect(incomplete.statusCode).toBe(200);
    expect(incomplete.json().isCompleted).toBe(false);
  });
});

describe("DELETE /api/todos/:id", () => {
  it("returns 204 with empty body and removes the todo", async () => {
    const created = (
      await app.inject({
        method: "POST",
        url: "/api/todos",
        payload: { title: "x" },
      })
    ).json();
    const del = await app.inject({
      method: "DELETE",
      url: `/api/todos/${created.id}`,
    });
    expect(del.statusCode).toBe(204);
    expect(del.body).toBe("");

    const get = await app.inject({
      method: "GET",
      url: `/api/todos/${created.id}`,
    });
    expect(get.statusCode).toBe(404);
  });

  it("returns 404 when the id is unknown", async () => {
    const res = await app.inject({
      method: "DELETE",
      url: "/api/todos/00000000-0000-4000-8000-000000000000",
    });
    expect(res.statusCode).toBe(404);
  });
});
