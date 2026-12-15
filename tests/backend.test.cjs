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
  for (const page of ["index.html", "account.html", "history.html", "statistics.html", "trainer.html"]) {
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
  const group = methods.find(m => m.id === "4lll");
  assert.deepEqual(group.trainers.map(t => t.id), ["eo", "co", "cp", "ep"]);
  assert.deepEqual(group.trainers[0].cases, ["4 flip", "adj flip", "opp flip"]);
  assert.deepEqual(group.trainers.map(t => t.cases.length), [3, 7, 5, 4]);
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

test("solver menu, asset types and setup fallback", async () => {
  const home = await (await fetch(base)).text();
  const tools = [...home.matchAll(/href="(solver\/[^"]+\.html)"/g)].map(match => match[1]);
  assert.equal(new Set(tools).size, 20);
  for (const url of ["/solver/.env", "/solver/src/crossSolver/solver.cpp", "/solver/%2e%2e%2fpackage.json"]) {
    assert.equal((await fetch(base + url)).status, 404);
  }
  const first = await fetch(base + "/" + tools[0]);
  if (first.status === 404) {
    assert.match(await first.text(), /npm run solver:setup/);
    return;
  }
  for (const tool of tools) {
    const response = await fetch(base + "/" + tool);
    assert.equal(response.status, 200, tool);
    const html = await response.text();
    assert.match(html, /href="\/\?method=solver"/);
    assert.doesNotMatch(html, /analytics\.js|cdn\.cubing\.net|sw-register\.js/);
  }
  const wasm = await fetch(base + "/solver/src/crossSolver/solver.wasm");
  assert.equal(wasm.headers.get("content-type"), "application/wasm");
  await WebAssembly.compile(await wasm.arrayBuffer());
});
