"use strict";

const { randomBytes, createHash } = require("node:crypto");
const argon = require("@node-rs/argon2");
const { createMailer } = require("./mail.cjs");
const token = () => randomBytes(32).toString("hex");
const digest = value => createHash("sha256").update(value).digest();
const hash = password => argon.hash(password, {
  algorithm: argon.Algorithm.Argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1,
});
const fields = "a.id, a.display_name, a.email";
const invalidLink = "This link is invalid or expired. Request a new one.";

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

async function issue(pool, email, purpose) {
  return transaction(pool, async db => {
    if (purpose === "verify_email") {
      // Never let an unverified registration choose another person's password.
      await db.query(`INSERT INTO account(email,display_name,password_hash)
        VALUES ($1,'Pending','!') ON CONFLICT DO NOTHING`, [email]);
    }
    const { rows: [account] } = await db.query(`SELECT id, verified_at FROM account
      WHERE lower(btrim(email))=$1 FOR UPDATE`, [email]);
    if (!account || Boolean(account.verified_at) !== (purpose === "reset_password")) return;
    const recent = await db.query(`SELECT 1 FROM account_token WHERE account_id=$1 AND purpose=$2
      AND created_at > now() - interval '45 seconds'`, [account.id, purpose]);
    if (recent.rowCount) return;
    const secret = token();
    await db.query(`INSERT INTO account_token(account_id,purpose,token_digest,expires_at)
      VALUES ($1,$2,$3,now()+interval '30 minutes')`, [account.id, purpose, digest(secret)]);
    return secret;
  });
}

async function redeem(pool, purpose, secret, password, name) {
  const key = digest(secret);
  return transaction(pool, async db => {
    const { rows: [account] } = await db.query(`SELECT a.id FROM account a
      JOIN account_token t ON t.account_id=a.id WHERE t.token_digest=$1 AND t.purpose=$2
      AND t.consumed_at IS NULL AND t.expires_at>now() FOR UPDATE OF a`, [key, purpose]);
    if (!account) return false;
    const used = await db.query(`UPDATE account_token SET consumed_at=now()
      WHERE account_id=$1 AND consumed_at IS NULL RETURNING token_digest`, [account.id]);
    if (!used.rows.some(r => r.token_digest.equals(key))) return false;
    await db.query(`UPDATE account SET password_hash=$2, verified_at=coalesce(verified_at,now()),
      display_name=coalesce($3,display_name) WHERE id=$1`, [account.id, await hash(password), name]);
    await db.query("DELETE FROM login_session WHERE account_id=$1", [account.id]);
    return true;
  });
}

function accountHandler(pool, sendMail = createMailer()) {
  const counts = new Map();
  const dummy = hash(token());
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
    if (!["127.0.0.1","localhost"].some(host => origin === "http://" + host + ":" + port))
      return fail(403, "Use the local server address.");
    const cookie = req.headers.cookie?.match(/(?:^|; *)cube_session=([a-f0-9]{64})(?:;|$)/)?.[1];
    const setCookie = value => res.setHeader("Set-Cookie",
      "cube_session=" + value + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" + (value ? 2592000 : 0));
    const current = async () => cookie && (await pool.query(`SELECT ${fields} FROM account a
      JOIN login_session s ON s.account_id=a.id WHERE s.token_digest=$1
      AND s.revoked_at IS NULL AND s.expires_at>now()`, [digest(cookie)])).rows[0];
    if (action === "statistics" && req.method === "GET") {
      const user = await current();
      if (!user) return fail(401, "Sign in to view statistics.");
      const trainer = new URL(req.url, origin).searchParams.get("trainer");
      if (!trainer) return fail(400, "Choose a trainer.");
      return json(200, { rows: await require("./statistics.cjs")(pool, user.id, trainer) });
    }
    if (action === "history" && req.method === "GET") {
      const user = await current();
      if (!user) return fail(401, "Sign in to view your history.");
      const attempts = await require("./history.cjs")(pool, user.id);
      return json(200, { attempts });
    }
    if (action === "me" && req.method === "GET") return json(200, { user: await current() || null });
    if (req.method !== "POST") return fail(405, "POST required.");
    if (req.headers.origin !== origin || req.headers["content-type"] !== "application/json")
      return fail(403, "Same-origin JSON required.");
    const tracking = action === "tracking";
    if (tracking ? limited("timing:" + req.socket.remoteAddress, 600) : limited(req.socket.remoteAddress, 60)) return fail(429, "Try again in a minute.");
    let data;
    try {
      let raw = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 4096) return fail(413, "Request too large.");
      }
      data = JSON.parse(raw);
      if (!data || typeof data !== "object" || (!tracking && Object.values(data).some(v => typeof v !== "string"))) throw Error();
    } catch { return fail(400, "Invalid request."); }

    if (tracking) {
      return require("./tracking.cjs").saveTracking(await current(), data, work => transaction(pool, work), json);
    }
    const email = (data.email || "").trim().toLowerCase();
    if (["register","forgot","login"].includes(action)) {
      if (email.length > 254 || !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email))
        return fail(400, "Enter a valid email address.");
      if (limited(action + ":" + email, 8)) return fail(429, "Try again in a minute.");
    }
    if (action === "register" || action === "forgot") {
      const register = action === "register";
      const secret = await issue(pool, email, register ? "verify_email" : "reset_password");
      if (secret) {
        const url = origin + "/account.html#" + (register ? "verify" : "reset") + "=" + secret;
        await sendMail({ to: email, subject: register ? "Finish creating your Cube Trainer account" : "Reset your Cube Trainer password", url });
      }
      return json(200, { sent: true });
    }
    if (action === "logout") {
      if (cookie) await pool.query("DELETE FROM login_session WHERE token_digest=$1", [digest(cookie)]);
      setCookie("");
      return json(200, { user: null });
    }
    const password = data.password || "";
    if (password.length < 15 || password.length > 256) return fail(400, "Use 15–256 characters for your password.");
    if (action === "verify" || action === "reset") {
      const name = action === "verify" ? (data.name || "").trim() : null;
      if (name !== null && (!name || name.length > 50)) return fail(400, "Enter a display name of up to 50 characters.");
      const ok = await redeem(pool, name ? "verify_email" : "reset_password", data.token || "", password, name);
      return ok ? json(200, { ok }) : fail(400, invalidLink);
    }
    if (action === "login") {
      const { rows: [user] } = await pool.query(`SELECT ${fields}, password_hash FROM account a
        WHERE lower(btrim(email))=$1 AND verified_at IS NOT NULL`, [email]);
      const valid = await argon.verify(user?.password_hash ?? await dummy, password);
      if (!user || !valid) return fail(401, "Incorrect email or password.");
      const secret = token();
      const result = await pool.query(`INSERT INTO login_session(account_id,token_digest,expires_at)
        SELECT id,$2,now()+interval '30 days' FROM account WHERE id=$1 AND password_hash=$3 FOR UPDATE`,
        [user.id, digest(secret), user.password_hash]);
      if (!result.rowCount) return fail(401, "Sign in again.");
      delete user.password_hash;
      setCookie(secret);
      return json(200, { user });
    }
    if (action === "delete") {
      const user = await current();
      if (!user) return fail(401, "Please sign in again.");
      const { rows: [record] } = await pool.query("SELECT password_hash FROM account WHERE id=$1", [user.id]);
      if (!record || !await argon.verify(record.password_hash, password)) return fail(403, "Incorrect password.");
      const deleted = await pool.query("DELETE FROM account WHERE id=$1 AND password_hash=$2", [user.id, record.password_hash]);
      if (!deleted.rowCount) return fail(409, "Please sign in again.");
      setCookie("");
      return json(200, { user: null });
    }
    return fail(404, "Unknown action.");
  };
}

module.exports = { accountHandler };
