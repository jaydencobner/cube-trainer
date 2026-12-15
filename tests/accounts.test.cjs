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
    return action === "history" ? body.attempts : body.user;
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
  const owner = (await call("me")).id;
  const session = { id: randomUUID(), owner, trainer: "ep", revision: 1, start: Date.now(),
    zone: "UTC", device: "desktop", cases: ["ua","ub"], colours: ["White"] };
  const attempt = { id: randomUUID(), ordinal: 1, presented: session.start, us: 847000,
    caseId: "ua", answer: "ub", input: "keyboard", interrupted: true, events: [{kind:"blur",us:1000},{kind:"focus",us:5000}],
    view: [0,0,1,2], colour: "White" };
  await call("tracking", { session: {...session, owner: randomUUID()}, attempt }, 401);
  await call("tracking", { session, attempt: {...attempt,view:[0]} }, 400);
  await call("tracking", { session, attempt });
  await call("tracking", { session, attempt });
  await call("tracking", { session, attempt: {...attempt,us:1} }, 400);
  await call("tracking", { session, attempt: {...attempt,us:900000} }, 409);
  await call("tracking", { session, end: session.start + 1000 });
  const result = await db.query(`SELECT a.elapsed_us, r.stimulus, r.submitted_case_id, s.status
    FROM recognition r JOIN attempt a ON a.id=r.attempt_id JOIN practice_session s ON s.id=a.session_id`);
  assert.equal(result.rowCount,1);
  const [saved] = result.rows;
  assert.equal(saved.elapsed_us,"847000");
  assert.equal(saved.submitted_case_id,"ub");
  assert.equal(saved.status,"completed");
  assert.deepEqual(saved.stimulus.stickers.slice(9),[null,"Green","Green",null,"Blue","Red"]);
  const history = await call("history");
  assert.equal(history.length, 1);
  assert.equal(history[0].expected, "Ua");
  assert.equal(history[0].answer, "Ub");
  assert.equal(history[0].correct, false);
  assert.equal(history[0].elapsed_us, "847000");
  assert.equal(history[0].event_count, 2);
  assert.equal(history[0].interrupted, true);
  const statsURL = base + "/api/v1/account/statistics?trainer=ep";
  assert.equal((await fetch(statsURL)).status,401);
  const stats = await (await fetch(statsURL, {headers:{cookie}})).json();
  assert.equal(stats.rows[0].seconds,0.847);
  await call("tracking", {
    session: {...session, id:randomUUID(), trainer:"aoc", revision:2, cases:["adj","opp","correct"]},
    attempt: {...attempt, id:randomUUID(), view:[0,2], caseId:"opp", answer:"opp", interrupted:false, events:[]}
  });
  assert.ok((await call("history")).some(row => row.trainer_id === "aoc" && row.correct));
  const aoc = await (await fetch(base + "/api/v1/account/statistics?trainer=aoc", {headers:{cookie}})).json();
  assert.equal(aoc.rows[0].label, "OPP");
  await call("tracking", {
    session: {...session, id:randomUUID(), trainer:"bh", cases:["csc","oxo"]},
    attempt: {...attempt,id:randomUUID(),view:[0,0,1,1],caseId:"csc",answer:"csc",interrupted:false,events:[]}
  });
  assert.ok((await call("history")).some(row => row.trainer_id === "bh" && row.expected === "CsC"));
  const first = cookie;
  await call("logout", {});
  await call("history", undefined, 401);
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
