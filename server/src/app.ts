import path from "node:path";
import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyInstance } from "fastify";
import {
  hasZodFastifySchemaValidationErrors,
  serializerCompiler,
  validatorCompiler,
} from "fastify-type-provider-zod";
import { NotFoundError, ValidationError } from "./errors.js";
import type { TodoRepository } from "./repositories/todoRepository.js";
import { registerTodoRoutes } from "./routes/todos.js";
import { TodoService, type Clock } from "./services/todoService.js";

export type BuildAppOptions = {
  repository: TodoRepository;
  clock?: Clock;
  idFactory?: () => string;
  logger?: boolean;
  staticDir?: string;
};

export async function buildApp(opts: BuildAppOptions): Promise<FastifyInstance> {
  const app = Fastify({ logger: opts.logger ?? false });
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  const service = new TodoService({
    repository: opts.repository,
    clock: opts.clock,
    idFactory: opts.idFactory,
  });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof NotFoundError) {
      return reply.code(404).send({ error: err.message });
    }
    if (err instanceof ValidationError) {
      return reply
        .code(400)
        .send({ error: err.message, issues: err.issues });
    }
    if (hasZodFastifySchemaValidationErrors(err)) {
      return reply.code(400).send({
        error: "Validation failed",
        issues: err.validation.map((v) => ({
          path: v.instancePath || v.params?.issue?.path?.join(".") || "",
          message: v.message ?? "Invalid value",
        })),
      });
    }
    req.log.error({ err }, "unhandled error");
    return reply.code(500).send({ error: "Internal server error" });
  });

  app.get("/api/health", async () => ({ status: "ok" }));

  registerTodoRoutes(app, service);

  if (opts.staticDir) {
    app.setNotFoundHandler(async (req, reply) => {
      if (req.url.startsWith("/api/")) {
        return reply.code(404).send({ error: "Not found" });
      }
      return reply.sendFile("index.html");
    });
    await app.register(fastifyStatic, {
      root: path.resolve(opts.staticDir),
      prefix: "/",
      wildcard: false,
    });
  }

  return app;
}
