"use strict";

const { Pool } = require("pg");
const path = require("node:path");
const fs = require("node:fs");
const env = path.resolve(__dirname, "../../.env");
if (fs.existsSync(env)) process.loadEnvFile(env);

function createPool(variable = "DATABASE_URL") {
  const connectionString = process.env[variable];
  if (!connectionString) throw new Error("Set " + variable + " in .env or the environment");
  const pool = new Pool({ connectionString, max: 8, connectionTimeoutMillis: 5000 });
  pool.on("error", error => console.error("Idle database connection failed", error.code));
  return pool;
}

module.exports = { createPool };
