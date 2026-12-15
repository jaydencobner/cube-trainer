"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { buildSync } = require("esbuild");

const revision = "34de517ede9605246e488dc6e21d2df229718500";
const digest = "3e4ac841cc306d243e5a555e493565cb171647cb26b7c0e2cc5181a571279ae0";
const url = "https://codeload.github.com/or18/RubiksSolverDemo/tar.gz/" + revision;

async function install() {
  const root = path.resolve(__dirname, "../.solver");
  fs.mkdirSync(root, { recursive: true });
  const work = fs.mkdtempSync(path.join(root, "stage-"));
  try {
    const archive = path.join(work, "source.tar.gz");
    if (process.argv[2]) fs.copyFileSync(process.argv[2], archive);
    else {
      const response = await fetch(url);
      if (!response.ok) throw new Error("Solver download failed " + response.status);
      fs.writeFileSync(archive, Buffer.from(await response.arrayBuffer()));
    }
    if (createHash("sha256").update(fs.readFileSync(archive)).digest("hex") !== digest)
      throw new Error("Unexpected solver archive. Check upstream before updating the checksum.");
    execFileSync("tar", ["-xzf", "source.tar.gz"], { cwd: work });
    const dir = path.join(work, "RubiksSolverDemo-" + revision);
    buildSync({
      entryPoints: { twisty: "cubing/twisty", alg: "cubing/alg" },
      bundle: true, format: "esm", splitting: true, minify: true,
      outdir: path.join(dir, "viewer")
    });
    for (const name of fs.readdirSync(dir).filter(file => file.endsWith(".html"))) {
      const file = path.join(dir, name);
      const html = fs.readFileSync(file, "utf8")
        .replace(/<script src="(?:analytics|sw-register|schema)\.js" defer><\/script>/g, "")
        .replaceAll(/https:\/\/cdn\.cubing\.net\/v0\/js\/cubing\/(twisty|alg)/g, "./viewer/$1.js")
        .replace(/<body>/i, '$&<nav style="padding:10px;text-align:left"><a style="color:#d5fa79" href="/?method=solver">← Cube Trainer</a> · <a href="https://github.com/or18/RubiksSolverDemo">or18 · GPLv3</a></nav>')
        .replaceAll("function insertSpaces(input) {", "function insertSpaces(input) {\n input = input.replace(/([URFDLBurfdlbMESxyz]w?)-/g, \"$1'\");");
      fs.writeFileSync(file, "<!-- Modified for Cube Trainer: local viewer, navigation, notation, analytics and service worker removed. -->\n" + html);
    }
    const target = path.join(root, "app");
    fs.rmSync(target, { recursive: true, force: true });
    fs.renameSync(dir, target);
    console.log("Solver installed. Open Cube Trainer with npm start.");
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}
install().catch(error => { console.error(error); process.exitCode = 1; });
