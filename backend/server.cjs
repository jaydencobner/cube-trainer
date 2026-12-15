"use strict";

const http = require("node:http");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const routes = require("./api.cjs");

// Only serve public assets. The project root also contains server code and tests.
const files = new Map([
  ["/", "index.html"],
  ...["index.html", "styles.css", "app.js", "trainer.js", "trainers/catalogue.js",
    "trainers/4lll.js"].map(file => ["/" + file, file]),
]);
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };

function createServer() {
  return http.createServer(async (req, res) => {
    function send(status, type, body) {
      res.writeHead(status, {
        "Content-Type": type + "; charset=utf-8",
        "Content-Length": Buffer.byteLength(body),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-cache",
      });
      res.end(req.method === "HEAD" ? undefined : body);
    }
    const json = (status, data) => send(status, "application/json", JSON.stringify(data));
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.setHeader("Allow", "GET, HEAD");
      return json(405, { error: "Method not allowed" });
    }
    const pathname = req.url.split("?", 1)[0];
    try {
      const handler = routes.get(pathname);
      if (handler) return json(200, await handler());
      const file = files.get(pathname);
      if (!file) return json(404, { error: "Not found" });
      const body = await readFile(path.join(__dirname, "..", file));
      send(200, types[path.extname(file)], body);
    } catch (error) {
      console.error(error);
      json(500, { error: "Internal server error" });
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT ?? 8000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535");
  }
  const server = createServer();
  server.listen(port, "127.0.0.1", () => console.log("Cube Trainer http://127.0.0.1:" + port));
}

module.exports = { createServer };
