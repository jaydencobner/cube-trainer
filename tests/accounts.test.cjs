"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { once } = require("node:events");
const { createPool } = require("../backend/db/pool.cjs");
const { setup } = require("../backend/db/setup.cjs");
const { createServer } = require("../backend/server.cjs");

test("local account lifecycle", async t => {
  const pool = createPool("TEST_DATABASE_URL");
  const db = await pool.connect();
  const schema = "auth_" + randomUUID().replaceAll("-", "");
  const sent = [];
  const server = createServer({
    query: db.query.bind(db), connect: async () => ({ query: db.query.bind(db), release() {} }),
  }, async item => sent.push(new URL(item.url).hash.split("=")[1]));
  t.after(async () => {
    server.close();
    await db.query("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
    db.release();
    await pool.end();
  });
  await db.query("CREATE SCHEMA " + schema);
  await db.query("SET search_path TO " + schema);
  await setup(db);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  const email = "trainer@example.test";
  const password = randomUUID();
  const replacement = randomUUID();
  let cookie = "";
  async function call(action, data, status = 200, origin = base) {
    const res = await fetch(base + "/api/v1/account/" + action, {
      method: data ? "POST" : "GET",
      headers: { origin, cookie, "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const body = await res.json();
    assert.equal(res.status, status, action + " " + (body.error || ""));
    const header = res.headers.get("set-cookie");
    if (header) {
      assert.match(header, /HttpOnly; SameSite=Strict/);
      cookie = header.split(";")[0];
    }
    return body.user;
  }
  assert.equal(await call("me"), null);
  await call("register", { email }, 403, "https://example.test");
  await call("register", { email });
  await call("register", { email });
  assert.equal(sent.length, 1);
  const activation = { token: sent[0], name: "Cube", password };
  await call("verify", activation);
  await call("verify", activation, 400);
  await call("login", { email, password });
  assert.equal((await call("me")).display_name, "Cube");
  const first = cookie;
  await call("logout", {});
  cookie = first;
  assert.equal(await call("me"), null);
  await call("login", { email, password });
  await call("forgot", { email });
  await call("reset", { token: sent[1], password: replacement });
  assert.equal(await call("me"), null);
  await call("login", { email, password }, 401);
  await call("login", { email, password: replacement });
  await call("delete", { password }, 403);
  await call("delete", { password: replacement });
  assert.equal((await db.query("SELECT count(*)::int AS n FROM account")).rows[0].n, 0);
});
