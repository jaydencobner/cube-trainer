"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
const { createPool } = require("../backend/db/pool.cjs");
const { setup } = require("../backend/db/setup.cjs");
const { methods } = require("../public/trainers/catalogue.js");

test("PostgreSQL storage", async t => {
  const pool = createPool("TEST_DATABASE_URL");
  const db = await pool.connect();
  const schema = "test_" + randomUUID().replaceAll("-", "");
  const sql = (text, args) => db.query(text, args);
  const row = async (text, args) => (await sql(text, args)).rows[0];
  try {
    await sql("CREATE SCHEMA " + schema);
    await sql("SET search_path TO " + schema);
    await setup(db);
    await setup(db);

    await t.test("repeatable setup and immutable catalogue", async () => {
      for (const [table, n] of Object.entries({
        schema_migration: 7, trainer_revision: 14, case_definition: 4953, case_view: 95972,
      })) assert.equal((await row("SELECT count(*)::int AS n FROM " + table)).n, n);
      const changed = structuredClone(methods);
      changed[0].trainers[0].title = "changed";
      await assert.rejects(setup(db, changed), /Increment the revision/);
      assert.equal((await row("SELECT title FROM trainer WHERE id='eo'")).title, "Edge orientation");
      await assert.rejects(sql("DELETE FROM case_view"), { code: "23514" });
    });

    const owner = randomUUID(), other = randomUUID(), preset = randomUUID(), session = randomUUID();
    await sql(`INSERT INTO account(id,username) VALUES
      ($1,'A'),($2,'B')`, [owner, other]);
    await sql("INSERT INTO profile VALUES ($1,$2,'pll','practice','{}',now())", [preset, owner]);
    const start = id => sql(`INSERT INTO practice_session
      (id,account_id,trainer_id,revision,profile_id,started_at,status,timezone,device_class,app_version,timing_version,settings)
      VALUES ($1,$2,'pll',1,$3,now(),'active','UTC','desktop','test',1,
      '{"cases":["ua","ub"],"colours":["White","Yellow"]}')`, [session, id, preset]);

    await t.test("preset ownership and frozen session configuration", async () => {
      await assert.rejects(start(other), { code: "23503" });
      await start(owner);
      await sql("DELETE FROM profile");
      const saved = await row("SELECT profile_id, settings FROM practice_session");
      assert.equal(saved.profile_id, null);
      assert.deepEqual(saved.settings.cases, ["ua","ub"]);
      await assert.rejects(sql("UPDATE practice_session SET settings='{}'"), { code: "23514" });
    });

    const attempts = `INSERT INTO attempt(id,session_id,ordinal,presented_at,finished_at,
      elapsed_us,outcome,interrupted,payload_hash)
      SELECT gen_random_uuid(), $1, i, now()+i*interval '1 second',
        now()+(i+1)*interval '1 second', i*1000,'answered',i=103,'fixture'
      FROM generate_series(1,104) i`;
    const details = `INSERT INTO recognition(attempt_id,trainer_id,revision,case_id,view_key,
        top_colour,answer_ids,submitted_case_id,stimulus)
      SELECT id,'pll',1,'ua',(SELECT view_key FROM case_view WHERE trainer_id='pll' AND case_id='ua' LIMIT 1),
        CASE WHEN ordinal%2=1 THEN 'White' ELSE 'Yellow' END,ARRAY['ua','ub'],
        CASE WHEN ordinal=104 THEN 'ub' ELSE 'ua' END,'{}' FROM attempt`;

    await t.test("deferred checks, replay protection and reporting", async () => {
      await assert.rejects(sql(attempts, [session]), { code: "23514" });
      await sql("BEGIN");
      await sql(attempts, [session]);
      await sql(details.replace("'White'", "'Blue'"));
      await assert.rejects(sql("COMMIT"), { code: "23514" });
      await sql("BEGIN");
      await sql(attempts, [session]);
      await sql(details);
      await sql("COMMIT");
      await assert.rejects(sql(attempts, [session]), { code: "23505" });
      const event = offset => sql("INSERT INTO attempt_event(attempt_id,event_no,offset_us,kind) SELECT id,2,$1,'focus' FROM attempt WHERE ordinal=1", [offset]);
      await sql("INSERT INTO attempt_event(attempt_id,event_no,offset_us,kind) SELECT id,1,100,'blur' FROM attempt WHERE ordinal=1");
      await assert.rejects(event(50), { code: "23514" });
      await event(200);
      const chart = await sql(fs.readFileSync("docs/ua-by-colour.sql", "utf8"), [owner]);
      assert.deepEqual(chart.rows.map(r => [r.top_colour,r.median_ms]),
        [["White",50],["Yellow",51],["White",52],["Yellow",53]]);
      const measurements = require("../backend/statistics.cjs");
      const { analyse } = require("../public/statistics/metrics.js");
      const rows = await measurements(db, owner, "pll");
      assert.equal(rows.length, 104);
      assert.deepEqual(await measurements(db, other, "pll"), []);
      const options = { group: "colour", caseId: "ua", metric: "median", size: 50, since: 0 };
      const report = analyse(rows, options);
      assert.equal(report.answered,103);
      assert.equal(report.correct,102);
      assert.deepEqual(report.lines.flatMap(l => l.points.map(p => [l.key,Math.round(p.y*1000)]))
        .sort((a,b) => a[1]-b[1]),chart.rows.map(r => [r.top_colour,r.median_ms]));
      const filtered = analyse(rows, {...options, colour:"Yellow", metric:"accuracy", size:2});
      assert.equal(filtered.lines[0].points.at(-1).y,50);
      assert.equal(analyse(rows,{...options,since:Date.parse(rows[101].at)}).lines[0].points.length,1);
      await sql("DELETE FROM account WHERE id=$1", [owner]);
      assert.equal((await sql("SELECT * FROM recognition")).rowCount, 0);
      assert.equal((await row("SELECT count(*)::int AS n FROM case_view")).n, 95972);
    });
  } finally {
    await sql("ROLLBACK");
    await sql("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
    db.release();
    await pool.end();
  }
});

test("upgrade preserves existing account IDs and separates duplicate names", async () => {
  const pool = createPool("TEST_DATABASE_URL");
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const schema = "upgrade_" + randomUUID().replaceAll("-", "");
    await db.query("CREATE SCHEMA " + schema);
    await db.query("SET LOCAL search_path TO " + schema);
    const run = file => db.query(fs.readFileSync("backend/db/migrations/" + file, "utf8"));
    await run("001_foundation.sql");
    const before = await db.query(`INSERT INTO account(email,display_name,password_hash,verified_at)
      VALUES ('a@example.test','Cube','fixture',now()),('b@example.test','cube','fixture',now()),
             ('c@example.test','Pending','!',NULL) RETURNING id`);
    await run("003_local_profiles.sql");
    await db.query(`UPDATE account SET preferences =
      '{"nicknames":{"ep":{"ua":"Old","ub":"Cycle"},"pll":{"ua":"New"}}}'`);
    await run("004_consolidate_ep.sql");
    const {rows:[prefs]} = await db.query("SELECT preferences FROM account LIMIT 1");
    assert.deepEqual(prefs.preferences.nicknames.pll,{ua:"New",ub:"Cycle"});
    assert.equal(prefs.preferences.nicknames.ep.ua,"Old");
    const after = await db.query("SELECT id,username FROM account WHERE username IS NOT NULL");
    assert.deepEqual(after.rows.map(r => r.id).sort(),before.rows.slice(0,2).map(r => r.id).sort());
    assert.deepEqual(after.rows.map(r => r.username.toLowerCase()).sort(),["cube","cube-2"]);
  } finally {
    await db.query("ROLLBACK");
    db.release();
    await pool.end();
  }
});
