/**
 * Local stand-in for Vercel's serverless functions, for development only.
 *
 * `npm run dev` serves the pages but not /api, so signing in on localhost could not load a workspace.
 * This runs the very same handlers in api/ on http://localhost:3000, where vite.config.ts already
 * forwards /api. Keys come from .env.local. Nothing here is deployed: Vercel only builds api/.
 *
 *   npm run dev:api       (in a second terminal, next to `npm run dev`; restart it after editing api/)
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { loadEnv } from "vite";

const PORT = 3000;
const root = resolve(import.meta.dirname, "..");

// load every variable in .env.local (and .env) so the handlers see DATABASE_URL, SUPABASE_URL and the rest
Object.assign(process.env, loadEnv("development", root, ""));

type Handler = (req: unknown, res: unknown) => unknown;

/** Vercel gives handlers a parsed `req.body` and `res.status().json()`. Add just those to Node's objects. */
async function adapt(req: IncomingMessage, res: ServerResponse) {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const raw = Buffer.concat(chunks).toString("utf8");
  let body: unknown = undefined;
  if (raw) {
    try {
      body = JSON.parse(raw);
    } catch {
      body = raw;
    }
  }
  const r = req as IncomingMessage & { body?: unknown; query?: Record<string, string> };
  r.body = body;
  r.query = Object.fromEntries(new URL(req.url ?? "/", "http://localhost").searchParams);

  const s = res as ServerResponse & { status: (n: number) => typeof s; json: (v: unknown) => typeof s };
  s.status = (n) => ((res.statusCode = n), s);
  s.json = (v) => {
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify(v));
    return s;
  };
  return { r, s };
}

createServer(async (req, res) => {
  const name = new URL(req.url ?? "/", "http://localhost").pathname.replace(/^\/api\//, "");
  // only plain file names inside api/ (no "..", no _lib)
  const file = resolve(root, "api", `${name}.ts`);
  if (!/^[a-z][a-z-]*$/.test(name) || !existsSync(file)) {
    res.statusCode = 404;
    res.setHeader("content-type", "application/json");
    return void res.end(JSON.stringify({ ok: false, error: `No such function: /api/${name}` }));
  }
  try {
    const { r, s } = await adapt(req, res);
    const mod = (await import(file)) as { default: Handler };
    await mod.default(r, s);
  } catch (e) {
    console.error(`[dev-api] /api/${name} crashed:`, e);
    if (!res.headersSent) res.statusCode = 500;
    res.end(JSON.stringify({ ok: false, error: "The local API crashed. See the terminal for details." }));
  }
}).listen(PORT, "127.0.0.1", () => {
  const need = ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"].filter((k) => !process.env[k] && !(k !== "DATABASE_URL" && process.env[`VITE_${k}`]));
  console.log(`[dev-api] running on http://localhost:${PORT} (functions in api/)`);
  if (need.length) console.warn(`[dev-api] missing in .env.local: ${need.join(", ")}`);
});
