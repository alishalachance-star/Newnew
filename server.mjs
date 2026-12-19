// Zero-dependency static server for this project.
// Run with: npm run dev  (or: node server.mjs)
import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "./build.mjs";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)));
const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || "0.0.0.0";

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { "Cache-Control": "no-store", ...headers });
  res.end(body);
}

const server = createServer(async (req, res) => {
  const method = req.method || "GET";
  if (method !== "GET" && method !== "HEAD") {
    send(res, 405, "Method Not Allowed", { Allow: "GET, HEAD" });
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url || "/", "http://localhost").pathname);
  } catch {
    send(res, 400, "Bad Request", { "Content-Type": "text/plain; charset=utf-8" });
    return;
  }

  // Rebuild the page lists before serving the page, so they never go stale.
  if (pathname === "/" || pathname === "/index.html") {
    try {
      await build();
    } catch (err) {
      console.error(err);
      send(res, 500, "Could not build index.html", { "Content-Type": "text/plain; charset=utf-8" });
      return;
    }
  }

  // Resolve inside the project root only.
  let target = resolve(join(root, pathname));
  if (target !== root && !target.startsWith(root + sep)) {
    send(res, 403, "Forbidden", { "Content-Type": "text/plain; charset=utf-8" });
    return;
  }

  try {
    let info = await stat(target);
    if (info.isDirectory()) {
      target = join(target, "index.html");
      info = await stat(target);
    }
    if (!info.isFile()) throw new Error("not a file");

    const type = types[extname(target).toLowerCase()] || "application/octet-stream";
    res.writeHead(200, {
      "Content-Type": type,
      "Content-Length": info.size,
      "Cache-Control": "no-store",
    });
    if (method === "HEAD") {
      res.end();
      return;
    }
    createReadStream(target).pipe(res);
  } catch {
    send(res, 404, "Not Found", { "Content-Type": "text/plain; charset=utf-8" });
  }
});

try {
  const counts = await build();
  console.log(`Page lists: ${counts.apps} apps, ${counts.files} files.`);
} catch (err) {
  console.error("Could not build index.html:", err);
  process.exit(1);
}

server.listen(port, host, () => {
  console.log(`Serving ${root} on http://${host}:${port}`);
});
