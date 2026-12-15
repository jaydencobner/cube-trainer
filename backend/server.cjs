"use strict";

const http = require("node:http");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const routes = require("./api.cjs");

const publicRoot = path.join(__dirname, "..", "public");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };

function createServer(pool) {
  const accounts = pool && require("./accounts.cjs").accountHandler(pool);
  return http.createServer(async (req, res) => {
    function send(status, type, body) {
      res.writeHead(status, {
        "Content-Type": type + "; charset=utf-8",
        "Content-Length": Buffer.byteLength(body),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      });
      res.end(req.method === "HEAD" ? undefined : body);
    }
    const json = (status, data) => send(status, "application/json", JSON.stringify(data));
    const pathname = req.url.split("?", 1)[0];
    if (pathname === "/method.html") {
      const query = new URL(req.url, "http://localhost").search;
      res.writeHead(302, { Location: "/index.html" + query });
      return res.end();
    }
    if (pathname.startsWith("/api/v1/account/")) {
      if (!accounts) return json(503, { error: "Accounts need a configured database." });
      try {
        return await accounts(pathname.slice("/api/v1/account/".length), req, res, json);
      } catch (error) {
        console.error("Account request failed", error.code || error.name);
        return json(503, { error: "Account service unavailable. Please try again later." });
      }
    }
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.setHeader("Allow", "GET, HEAD");
      return json(405, { error: "Method not allowed" });
    }
    try {
      if (pathname === "/api/v1/ready") {
        if (!pool) return json(503, { database: "not configured" });
        try {
          await pool.query("SELECT 1 FROM trainer_revision LIMIT 1");
          return json(200, { database: "connected" });
        } catch {
          return json(503, { database: "unavailable" });
        }
      }
      const handler = routes.get(pathname);
      if (handler) return json(200, await handler());
      const file = pathname === "/" ? "index.html" : pathname.slice(1);
      if (!/^\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(html|css|js)$/.test("/" + file)) return json(404, { error: "Not found" });
      const body = await readFile(path.join(publicRoot, file));
      send(200, types[path.extname(file)], body);
    } catch (error) {
      if (error.code === "ENOENT") return json(404, { error: "Not found" });
      console.error(error);
      json(500, { error: "Internal server error" });
    }
  });
}

if (require.main === module) {
  const { createPool } = require("./db/pool.cjs");
  const port = Number(process.env.PORT ?? 8000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535");
  }
  const pool = process.env.DATABASE_URL ? createPool() : undefined;
  const server = createServer(pool);
  server.on("close", () => pool?.end());
  const host = process.env.HOST || "127.0.0.1";
  server.listen(port, host, () => console.log("Cube Trainer", process.env.APP_ORIGIN || "http://" + host + ":" + port));
}

module.exports = { createServer };
