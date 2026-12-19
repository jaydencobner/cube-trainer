"use strict";

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { createServer } = require("../backend/server.cjs");
const server = createServer();
let base;

before(async () => {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = "http://127.0.0.1:" + server.address().port;
});
after(() => server.close());

test("homepage, deep links and all referenced scripts and styles load", async () => {
  const home = await (await fetch(base)).text();
  assert.match(home, /<title>Cube Trainer/);
  for (const url of ["/index.html", "/?method=4lll", "/?trainer=ep"]) {
    assert.equal(await (await fetch(base + url)).text(), home);
  }
  assert.doesNotMatch(home, /id="drill"|<svg/);
  for (const page of ["index.html", "account.html", "history.html", "statistics.html", "trainer.html","recognition.html"]) {
    const response = await fetch(base + "/" + page);
    assert.equal(response.status, 200);
    const html = await response.text();
    for (const [, file] of html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)) {
      const asset = await fetch(base + "/" + file);
      assert.equal(asset.status, 200, file);
      assert.match(asset.headers.get("content-type"), file.endsWith(".js") ? /javascript/ : /css/);
      assert.ok((await asset.text()).length);
    }
  }
});

test("health and catalogue reflect the browser drills", async () => {
  const health = await fetch(base + "/api/v1/health");
  assert.deepEqual(await health.json(), { status: "ok" });
  const response = await fetch(base + "/api/v1/methods");
  const { methods } = await response.json();
  assert.deepEqual(methods.map(m=>m.id), ["fundamentals","experimental"]);
  const group = methods.find(m => m.id === "fundamentals");
  assert.deepEqual(group.trainers.map(t => t.id), ["eo", "co", "cp", "aoc", "bh", "4lll"]);
  assert.deepEqual(group.trainers[0].cases, ["4 flip", "adj flip", "opp flip"]);
  assert.deepEqual(group.trainers.map(t => t.cases.length), [3, 7, 5, 3, 12, 26]);
});

test("catalogue is read-only and keeps non-public files private", async () => {
  for (const url of ["/backend/server.cjs", "/package.json", "/.env", "/api/v1/missing"]) {
    assert.equal((await fetch(base + url)).status, 404);
  }
  const post = await fetch(base + "/api/v1/methods", { method: "POST" });
  assert.equal(post.status, 405);
  assert.equal(post.headers.get("allow"), "GET, HEAD");
  const head = await fetch(base + "/", { method: "HEAD" });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");
});

test("LAN profiles accept only the configured address and matching origin", async t => {
  const previous = process.env.APP_ORIGIN;
  t.after(() => {
    if (previous === undefined) delete process.env.APP_ORIGIN;
    else process.env.APP_ORIGIN = previous;
  });
  const origin = "http://192.168.1.10:8088";
  process.env.APP_ORIGIN = origin;
  const handle = require("../backend/accounts.cjs").accountHandler({});
  const req = {socket:{localPort:8000}, method:"GET", headers:{host:"localhost:8000"}};
  const status = () => handle("me", req, {}, code => code);
  assert.equal(await status(), 403);
  req.headers.host = new URL(origin).host;
  assert.equal(await status(), 200);
  req.method = "POST";
  req.headers.origin = "http://another-host";
  req.headers["content-type"] = "application/json";
  assert.equal(await status(), 403);
});

test("LAN timing IDs work without secure-context randomUUID", () => {
  const code = require("node:fs").readFileSync("public/training/timing.js","utf8");
  const id = require("node:vm").runInNewContext(code + "\ntimingId", {
    crypto: { getRandomValues: array => require("node:crypto").randomFillSync(array) }
  });
  assert.match(id(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.notEqual(id(), id());
});
