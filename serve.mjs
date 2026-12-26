// Serves the four sites on this computer, with the headers their vercel.json gives.
// Usage: node serve.mjs, then open http://127.0.0.1:8080/
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { FRONT, SHOPS } from "./src/shops/shops.mjs";

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
for (const site of [...SHOPS, FRONT]) {
  const root = join(import.meta.dirname, "dist", site.id);
  const rules = JSON.parse(await readFile(join(root, "vercel.json"), "utf8")).headers;
  createServer(async (request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url, "http://x").pathname));
    const file = path.endsWith("/") ? `${path}index.html` : path;
    try {
      const body = await readFile(join(root, file));
      const extra = rules.filter((rule) => new RegExp(`^${rule.source}$`).test(path)).flatMap((rule) => rule.headers);
      response.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "text/plain", "Cache-Control": "no-store", ...Object.fromEntries(extra.map(({ key, value }) => [key, value])) });
      response.end(body);
    } catch {
      response.writeHead(404).end("Not found");
    }
  }).listen(site.port, "127.0.0.1", () => console.log(`${site.name}: http://${site.host}:${site.port}/`));
}
