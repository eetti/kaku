import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";
import { JsonFileTodoRepository } from "./repositories/jsonFileTodoRepository.js";

async function main(): Promise<void> {
  const config = loadConfig();
  const repository = new JsonFileTodoRepository(config.dataFile);
  const app = await buildApp({
    repository,
    logger: true,
    staticDir: config.serveStatic ? config.staticDir : undefined,
  });

  try {
    await app.listen({ port: config.port, host: config.host });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

void main();
