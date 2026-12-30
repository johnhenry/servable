// Checks that the CLI starts, answers and stops in the runtime this script is
// run with; the test suite runs under Node only. Run after `npm run build`:
//   bun scripts/check-cli-runtime.mjs
//   deno run -A scripts/check-cli-runtime.mjs
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import * as nodeModule from "node:module";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const runtime = globalThis.Bun ? "bun" : globalThis.Deno ? "deno" : "node";
const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const dir = mkdtempSync(join(dist, "cli-runtime-"));
const app = join(dir, "app.js");
const text = join(dir, "text.js");
writeFileSync(text, `export const text = "one";\n`);
writeFileSync(
  app,
  `import { Router, Route, compile } from ${JSON.stringify(pathToFileURL(join(dist, "src", "index.js")).href)};
import { text } from "./text.js";
export default await compile(Router({ children: [Route({ path: "/", children: [text] })] }));
`,
);

/** Runs the CLI in this runtime with --json. */
function cli(...args) {
  const child = spawn(process.execPath, [...(runtime === "deno" ? ["run", "-A"] : []), join(dist, "src", "cli.js"), ...args, "--json"]);
  let out = "";
  let err = "";
  child.stdout.on("data", (d) => (out += d));
  child.stderr.on("data", (d) => (err += d));
  const exit = new Promise((resolve) => child.on("close", resolve));
  let exited = false;
  exit.then(() => (exited = true));
  const events = () => out.split("\n").filter(Boolean).map((line) => JSON.parse(line));
  const waitFor = async (test) => {
    for (let i = 0; i < 200; i++) {
      const found = events().find(test);
      if (found) return found;
      if (exited) break;
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error(`event not seen; stdout: ${out}\nstderr: ${err}`);
  };
  return { child, exit, events, waitFor };
}

let failed = false;
async function check(name, run) {
  try {
    await run();
    console.log(`${runtime}: ok   ${name}`);
  } catch (error) {
    failed = true;
    console.error(`${runtime}: FAIL ${name}\n${error.stack}`);
  }
}

await check("serve answers, and stops on SIGTERM with exit 0", async () => {
  const r = cli("serve", app, "--port", "0");
  try {
    const { url } = await r.waitFor((e) => e.event === "ready");
    assert.equal(await (await fetch(url)).text(), "one");
  } finally {
    r.child.kill("SIGTERM");
  }
  assert.equal(await r.exit, 0);
});

await check("routes lists the app's route", async () => {
  const r = cli("routes", app);
  assert.equal(await r.exit, 0);
  assert.deepEqual(r.events()[0].hosts[0].routes.map((route) => route.path), ["/"]);
});

if (nodeModule.registerHooks) {
  await check("--watch serves the new version of an imported file", async () => {
    const r = cli("serve", app, "--port", "0", "--watch");
    try {
      const { url } = await r.waitFor((e) => e.event === "ready");
      writeFileSync(text, `export const text = "two";\n`);
      await r.waitFor((e) => e.event === "ready" && e.reload > 0);
      assert.equal(await (await fetch(url)).text(), "two");
    } finally {
      r.child.kill("SIGTERM");
    }
    assert.equal(await r.exit, 0);
  });
} else {
  await check("--watch ends with E_USAGE: this runtime has no module.registerHooks()", async () => {
    const r = cli("serve", app, "--port", "0", "--watch");
    assert.equal(await r.exit, 2);
    assert.equal(r.events().find((e) => e.event === "error")?.code, "E_USAGE");
  });
}

rmSync(dir, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
