import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import {
  CreateTodoInputSchema,
  ListTodosQuerySchema,
  TodoIdParamSchema,
  TodoSchema,
  UpdateTodoInputSchema,
} from "@kaku/shared";
import type { TodoService } from "../services/todoService.js";

const TodoListResponseSchema = z.array(TodoSchema);

export function registerTodoRoutes(
  app: FastifyInstance,
  service: TodoService,
): void {
  const router = app.withTypeProvider<ZodTypeProvider>();

  router.post(
    "/api/todos",
    {
      schema: {
        body: CreateTodoInputSchema,
        response: { 201: TodoSchema },
      },
    },
    async (req, reply) => {
      const todo = await service.create(req.body);
      return reply.code(201).send(todo);
    },
  );

  router.get(
    "/api/todos",
    {
      schema: {
        querystring: ListTodosQuerySchema,
        response: { 200: TodoListResponseSchema },
      },
    },
    async (req) => service.list(req.query),
  );

  router.get(
    "/api/todos/:id",
    {
      schema: {
        params: TodoIdParamSchema,
        response: { 200: TodoSchema },
      },
    },
    async (req) => service.findById(req.params.id),
  );

  router.put(
    "/api/todos/:id",
    {
      schema: {
        params: TodoIdParamSchema,
        body: UpdateTodoInputSchema,
        response: { 200: TodoSchema },
      },
    },
    async (req) => service.update(req.params.id, req.body),
  );

  router.patch(
    "/api/todos/:id/complete",
    {
      schema: {
        params: TodoIdParamSchema,
        response: { 200: TodoSchema },
      },
    },
    async (req) => service.markCompleted(req.params.id),
  );

  router.patch(
    "/api/todos/:id/incomplete",
    {
      schema: {
        params: TodoIdParamSchema,
        response: { 200: TodoSchema },
      },
    },
    async (req) => service.markIncomplete(req.params.id),
  );

  router.delete(
    "/api/todos/:id",
    {
      schema: {
        params: TodoIdParamSchema,
        response: { 204: z.null() },
      },
    },
    async (req, reply) => {
      await service.delete(req.params.id);
      return reply.code(204).send(null);
    },
  );
}
