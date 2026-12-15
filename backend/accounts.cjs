"use strict";

const { randomBytes, createHash } = require("node:crypto");
const token = () => randomBytes(32).toString("hex");
const digest = value => createHash("sha256").update(value).digest();
async function transaction(pool, work) {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const result = await work(db);
    await db.query("COMMIT");
    return result;
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally { db.release(); }
}

function accountHandler(pool) {
  const counts = new Map();
  function limited(key, maximum) {
    const now = Date.now();
    for (const [k, v] of counts) if (v.until <= now) counts.delete(k);
    if (!counts.has(key)) counts.set(key, { until: now + 60000, n: 0 });
    return ++counts.get(key).n > maximum;
  }

  return async function handle(action, req, res, json) {
    const fail = (status, error) => json(status, { error });
    const origin = "http://" + req.headers.host;
    const port = req.socket.localPort;
    const allowed = process.env.APP_ORIGIN ? [process.env.APP_ORIGIN] :
      ["http://127.0.0.1:" + port, "http://localhost:" + port];
    if (!allowed.includes(origin))
      return fail(403, "Use the local server address.");
    const cookie = req.headers.cookie?.match(/(?:^|; *)cube_session=([a-f0-9]{64})(?:;|$)/)?.[1];
    const setCookie = value => res.setHeader("Set-Cookie",
      "cube_session=" + value + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" + (value ? 2592000 : 0));
    const tracking = action === "tracking";
    const current = async () => cookie && (await pool.query(`SELECT a.id, a.username,
      CASE WHEN $2 THEN a.preferences->'nicknames' END AS nicknames FROM account a
      JOIN login_session s ON s.account_id=a.id WHERE a.username IS NOT NULL AND s.token_digest=$1
      AND s.revoked_at IS NULL AND s.expires_at>now()`, [digest(cookie), !tracking])).rows[0];
    if (action === "statistics" && req.method === "GET") {
      const user = await current();
      if (!user) return fail(401, "Sign in to view statistics.");
      const trainer = new URL(req.url, origin).searchParams.get("trainer");
      if (!trainer) return fail(400, "Choose a trainer.");
      return json(200, { nicknames:user.nicknames, rows: await require("./statistics.cjs")(pool, user.id, trainer) });
    }
    if (action === "history" && req.method === "GET") {
      const user = await current();
      if (!user) return fail(401, "Sign in to view your history.");
      const attempts = await require("./history.cjs")(pool, user.id);
      return json(200, { attempts, nicknames:user.nicknames });
    }
    if (action === "profiles" && req.method === "GET") {
      const { rows } = await pool.query("SELECT username FROM account WHERE username IS NOT NULL ORDER BY lower(username)");
      return json(200, { profiles: rows.map(r => r.username), user: await current() || null });
    }
    if (action === "me" && req.method === "GET") return json(200, { user: await current() || null });
    if (req.method !== "POST") return fail(405, "POST required.");
    if (req.headers.origin !== origin || req.headers["content-type"] !== "application/json")
      return fail(403, "Same-origin JSON required.");
    if (tracking ? limited("timing:" + req.socket.remoteAddress, 600) : limited(req.socket.remoteAddress, 60)) return fail(429, "Try again in a minute.");
    let data;
    try {
      let raw = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > (action === "nicknames" ? 16384 : 4096)) return fail(413, "Request too large.");
      }
      data = JSON.parse(raw);
      if (!data || typeof data !== "object" || (!tracking && action !== "nicknames" && Object.values(data).some(v => typeof v !== "string"))) throw Error();
    } catch { return fail(400, "Invalid request."); }

    if (action === "nicknames") return require("./nicknames.cjs")(pool, await current(), data, json);
    if (tracking) {
      return require("./tracking.cjs").saveTracking(await current(), data, work => transaction(pool, work), json);
    }
    if (action === "logout") {
      if (cookie) await pool.query("DELETE FROM login_session WHERE token_digest=$1", [digest(cookie)]);
      setCookie("");
      return json(200, { user: null });
    }
    const username = (data.username || "").trim();
    if (!username || username.length > 50 || /[\x00-\x1f]/.test(username))
      return fail(400, "Enter a username of up to 50 characters.");
    if (action === "create" || action === "login") {
      const secret = token();
      const create = action === "create";
      const user = await transaction(pool, async db => {
        const { rows: [profile] } = await db.query(create
          ? "INSERT INTO account(username) VALUES ($1) ON CONFLICT DO NOTHING RETURNING id,username"
          : "SELECT id,username FROM account WHERE lower(btrim(username))=lower($1) FOR SHARE", [username]);
        if (!profile) return null;
        if (cookie) await db.query("DELETE FROM login_session WHERE token_digest=$1", [digest(cookie)]);
        await db.query(`INSERT INTO login_session(account_id,token_digest,expires_at)
          VALUES ($1,$2,now()+interval '30 days')`, [profile.id, digest(secret)]);
        return profile;
      });
      if (!user) return create ? fail(409,"That username already exists. Select it above.") : fail(404,"Profile no longer available.");
      setCookie(secret);
      return json(200, { user });
    }
    if (action === "delete") {
      const user = await current();
      if (!user || username !== user.username || data.id !== user.id)
        return fail(409, "Check the active profile and type its exact username.");
      await pool.query("DELETE FROM account WHERE id=$1", [user.id]);
      setCookie("");
      return json(200, { user: null });
    }
    return fail(404, "Unknown action.");
  };
}
module.exports = { accountHandler };
