import path from "node:path";

export type Config = {
  port: number;
  host: string;
  dataFile: string;
  serveStatic: boolean;
  staticDir: string;
};

export function loadConfig(): Config {
  const port = Number.parseInt(process.env.PORT ?? "3000", 10);
  const host = process.env.HOST ?? "0.0.0.0";
  const dataFile =
    process.env.DATA_FILE ?? path.resolve(process.cwd(), "data/todos.json");
  const serveStatic = process.env.NODE_ENV === "production";
  const staticDir =
    process.env.STATIC_DIR ?? path.resolve(process.cwd(), "../web/dist");
  return { port, host, dataFile, serveStatic, staticDir };
}
