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

  const server = createServer({
    query: db.query.bind(db), connect: async () => ({ query: db.query.bind(db), release() {} }),
  });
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
  await call("create", { username:"Cube" }, 403, "https://example.test");
  await call("create", { username:"   " }, 400);
  await call("create", { username:"Cube" });
  await call("create", { username:" cube " }, 409);
  assert.equal((await call("me")).username, "Cube");
  assert.deepEqual((await (await fetch(base + "/api/v1/account/profiles")).json()).profiles, ["Cube"]);
  const owner = (await call("me")).id;
  const nick = {id:owner,trainer:"bh",names:{csc:"  Double match "}};
  await call("nicknames",nick);
  await call("nicknames",{...nick,trainer:"pll",names:{ua:"Cycle"}});
  assert.deepEqual((await call("me")).nicknames,{bh:{csc:"Double match"},pll:{ua:"Cycle"}});
  await call("nicknames",{...nick,names:{unknown:"Bad"}},400);
  await call("nicknames",{...nick,names:{csc:"x".repeat(41)}},400);
  await call("nicknames",{...nick,names:{ua:"Wrong trainer"}},400);
  const session = { id: randomUUID(), owner, trainer: "pll", revision: 1, start: Date.now(),
    zone: "UTC", device: "desktop", cases: ["ua","ub"], colours: ["White"] };
  const attempt = { id: randomUUID(), ordinal: 1, presented: session.start, us: 847000,
    caseId: "ua", answer: "ub", input: "keyboard", interrupted: true, events: [{kind:"blur",us:1000},{kind:"focus",us:5000}],
    view: [0,0,1,2,"Solved"], colour: "White" };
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
  const statsURL = base + "/api/v1/account/statistics?trainer=pll";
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
    session: {...session, id:randomUUID(), trainer:"bh", revision:3, cases:["csc","oxo"]},
    attempt: {...attempt,id:randomUUID(),view:[0,0,1,1,2,3],caseId:"csc",answer:"csc",interrupted:false,events:[]}
  });
  assert.ok((await call("history")).some(row => row.trainer_id === "bh" && row.expected === "CsC"));
  const { methods } = require("../public/trainers/catalogue.js");
  const { subsetTrainer } = require("../public/trainers/advanced.js");
  const four = methods[0].trainers.find(t => t.id === "4lll");
  const last = four.cases.find(c => c.id === "bh-oso");
  const finalStep = {
    session: {...session,id:randomUUID(),trainer:four.id,revision:four.revision,cases:four.cases.map(c=>c.id)},
    attempt: {...attempt,id:randomUUID(),view:last.views[0],caseId:last.id,answer:last.id}
  };
  await call("tracking", {...finalStep,attempt:{...finalStep.attempt,answer:"co-h"}},400);
  await call("tracking", finalStep);
  const stored = await db.query("SELECT answer_ids FROM recognition WHERE attempt_id=$1",[finalStep.attempt.id]);
  assert.deepEqual(stored.rows[0].answer_ids.sort(),four.cases.filter(c=>c.stage==="bh").map(c=>c.id).sort());
  const zb = methods.find(m=>m.id==="experimental").trainers[0];
  const zbSession = {...session,id:randomUUID(),trainer:zb.id,revision:zb.revision,cases:zb.cases.map(c=>c.id)};
  for (const [index,stage] of zb.stages.entries()) {
    const item = zb.cases.find(c=>c.stage===stage);
    const record = {...attempt,id:randomUUID(),ordinal:index+1,caseId:item.id,answer:item.id,view:item.views[0]};
    await call("tracking",{session:zbSession,attempt:record});
    const saved = await db.query("SELECT answer_ids FROM recognition WHERE attempt_id=$1",[record.id]);
    assert.deepEqual(saved.rows[0].answer_ids,zb.cases.filter(c=>c.stage===stage).map(c=>c.id));
  }
  const focused = {...zbSession,id:randomUUID(),cases:["ocll-h","cp-solved","bh-csc","bh-asa"],practice:{angles:["ocll-h-0"]}};
  const block = zb.cases.find(c=>c.id==="bh-csc");
  const trial = {...attempt,id:randomUUID(),caseId:block.id,answer:block.id,view:block.views[0]};
  await call("tracking",{session:{...focused,cases:focused.cases.slice(0,3)},attempt:trial},400);
  await call("tracking",{session:focused,attempt:trial});
  const resultZB = await db.query("SELECT answer_ids FROM recognition WHERE attempt_id=$1",[trial.id]);
  assert.deepEqual(resultZB.rows[0].answer_ids,focused.cases.slice(2));
  const hidden = methods[0].trainers.find(t => t.id === "bhd").cases[0];
  await call("tracking", {
    session: {...session,id:randomUUID(),trainer:"bhd",revision:1,practice:{assisted:true},cases:["csc","oxo"]},
    attempt: {...attempt,id:randomUUID(),view:hidden.views[0],caseId:hidden.id,answer:hidden.id,interrupted:false,events:[]}
  });
  const prediction = (await call("history")).find(row => row.trainer_id === "bhd");
  assert.ok(prediction.correct);
  assert.equal(prediction.assisted,"true");
  assert.deepEqual(prediction.deduction,hidden.views[0]);
  const advanced = methods.find(m => m.id === "advanced").trainers;
  for (const trainer of advanced) {
    const { cases } = subsetTrainer(trainer, trainer.groups[0]);
    const { id:caseId, views, name } = cases[0];
    await call("tracking", {
      session: {...session, id:randomUUID(), trainer:trainer.id, revision:trainer.revision, cases:cases.map(c => c.id)},
      attempt: {...attempt, id:randomUUID(), view:views[0], caseId, answer:caseId, interrupted:false, events:[]}
    });
    assert.ok((await call("history")).some(row => row.trainer_id === trainer.id && row.expected === name));
  }
  for (const [group,id] of [["S1","s-61"],["T1","t-61"]])
    await call("nicknames",{id:owner,trainer:"zbll",group,names:{[id]:"Memory"}});
  await call("nicknames",{id:owner,trainer:"zbll",group:"S1",names:{"s-61":""}});
  assert.deepEqual((await call("me")).nicknames.zbll,{"t-61":"Memory"});
  const first = cookie;
  await call("logout", {});
  await call("history", undefined, 401);
  cookie = first;
  assert.equal(await call("me"), null);
  const second = await call("create", { username:"Other" });
  assert.equal((await call("me")).nicknames,null);
  await call("nicknames",nick,409);
  assert.equal((await call("history")).length, 0);
  await call("delete", { username:"Cube", id:owner }, 409);
  await call("delete", second);
  await call("login", { username:"cube" });
  assert.equal((await call("me")).id, owner);
  assert.equal((await call("history")).length, 9 + advanced.length);
  assert.equal((await call("me")).nicknames.bh.csc,"Double match");
  await call("nicknames",{...nick,names:{"csc-2-3":"Twins"}});
  assert.deepEqual((await call("me")).nicknames.bh,{csc:"Double match","csc-2-3":"Twins"});
  await call("nicknames",{...nick,names:{"csc-2-3":""}});
  assert.deepEqual((await call("me")).nicknames.bh,{csc:"Double match"});
  await call("nicknames",{...nick,names:{csc:""}});
  assert.deepEqual((await call("me")).nicknames,{bh:{},pll:{ua:"Cycle"},zbll:{"t-61":"Memory"}});
  await call("delete", { username:"Cube", id:owner });
  assert.equal((await db.query("SELECT count(*)::int AS n FROM account")).rows[0].n, 0);
});
