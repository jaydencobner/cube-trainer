"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { createPool } = require("./pool.cjs");
const { methods, cubePalette } = require("../../public/trainers/catalogue.js");

const digest = text => createHash("sha256").update(text).digest("hex");

async function migrate(db) {
  const folder = path.join(__dirname, "migrations");
  const files = (await fs.readdir(folder)).filter(f => f.endsWith(".sql")).sort();
  await db.query(`CREATE TABLE IF NOT EXISTS schema_migration (
    name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now()
  )`);
  const { rows } = await db.query("SELECT name, checksum FROM schema_migration ORDER BY name");
  if (rows.some((r, i) => r.name !== files[i])) throw new Error("Unexpected migration history");
  for (const [i, file] of files.entries()) {
    const sql = (await fs.readFile(path.join(folder, file), "utf8")).replaceAll("\r\n", "\n");
    const checksum = digest(sql);
    if (rows[i]) {
      if (rows[i].checksum !== checksum) throw new Error("Applied migration changed: " + file);
      continue;
    }
    await db.query(sql);
    await db.query("INSERT INTO schema_migration(name, checksum) VALUES ($1,$2)", [file, checksum]);
  }
}

function sourceCommit() {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], { cwd: __dirname, stdio: ["ignore","pipe","ignore"] }).toString().trim();
  } catch {
    return "unversioned";
  }
}

async function publish(db, catalogue) {
  const commit = sourceCommit();
  for (const method of catalogue) {
    await db.query(`INSERT INTO method VALUES ($1,$2)
      ON CONFLICT (id) DO UPDATE SET title = excluded.title`, [method.id, method.title]);
    for (const trainer of method.trainers) {
      const { id, revision, title, cases } = trainer;
      await db.query(`INSERT INTO trainer VALUES ($1,$2,$3,'recognition')
        ON CONFLICT (id) DO UPDATE SET title = excluded.title, method_id = excluded.method_id`, [id, method.id, title]);
      const definition = { trainer, palette: cubePalette, format: trainer.format ?? "last-layer-15-v1" };
      const result = await db.query(`INSERT INTO trainer_revision
        (trainer_id, revision, definition, source_commit) VALUES ($1,$2,$3,$4)
        ON CONFLICT DO NOTHING`, [id, revision, definition, commit]);
      if (!result.rowCount) {
        const match = await db.query(`SELECT 1 FROM trainer_revision
          WHERE trainer_id=$1 AND revision=$2 AND definition=$3`, [id, revision, definition]);
        if (!match.rowCount) throw new Error("Increment the revision for " + id);
        continue;
      }
      // Publish a bounded batch at a time, preserving the exact JSON hashes
      // used by tracking without a database round trip for every angle.
      for (let start=0;start<cases.length;start+=100) {
        const batch = cases.slice(start,start+100);
        await db.query(`INSERT INTO case_definition(trainer_id, case_id, label)
          SELECT $1, id, name FROM unnest($2::text[], $3::text[]) AS c(id,name)
          ON CONFLICT (trainer_id,case_id) DO UPDATE SET label=excluded.label, retired_at=NULL`,
          [id, batch.map(c=>c.id), batch.map(c=>c.name)]);
        const ids = [], hashes = [], patterns = [];
        for (const item of batch) for (const view of item.views) {
          const pattern = JSON.stringify(view);
          ids.push(item.id);
          hashes.push(digest(pattern));
          patterns.push(pattern);
        }
        await db.query(`INSERT INTO case_view(trainer_id,revision,case_id,view_key,pattern)
          SELECT $1,$2,cid,hash,pattern::jsonb
          FROM unnest($3::text[], $4::text[], $5::text[]) AS v(cid,hash,pattern)`,
          [id,revision,ids,hashes,patterns]);
      }
      await db.query(`UPDATE case_definition SET retired_at=now() WHERE trainer_id=$1
        AND retired_at IS NULL AND NOT (case_id=ANY($2::text[]))`, [id, cases.map(c => c.id)]);
    }
  }
}

async function setup(db, catalogue = methods) {
  await db.query("BEGIN");
  try {
    await db.query("SELECT pg_advisory_xact_lock(43001194)");
    await migrate(db);
    await publish(db, catalogue);
    await db.query("COMMIT");
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  }
}

async function main() {
  const pool = createPool();
  try {
    const db = await pool.connect();
    try {
      await setup(db);
      console.log("Migrations and trainer catalogue are up to date.");
    } finally { db.release(); }
  } finally { await pool.end(); }
}

if (require.main === module) main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
module.exports = { setup };
