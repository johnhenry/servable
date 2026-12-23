import { test } from "node:test";
import assert from "node:assert/strict";
import { request } from "node:http";
import { join, relative } from "node:path";
import { File } from "@johnhenry/fileable";
import { streamBody } from "../src/api.js";
import { compile, pendingTrailers } from "../src/compile.js";
import { Group, Response as ResponseTag, Route, Router } from "../src/components.js";
import { Fragment, jsx } from "../src/jsx-runtime.js";
import { serve } from "../adapters/node.js";

const get = (path: string) => new Request(`http://x${path}`);

// What `<>...</>` produces under the `@jsxImportSource @johnhenry/servable` pragma.
const fragment = (...children: unknown[]) => jsx(Fragment, { children });

test("<Group from={<>...</>}> written with servable's own Fragment mounts its files", async () => {
  const site = fragment(
    File({ name: "index.html", children: ["home"] }),
    // nested fragments, arrays and `{cond && ...}` leftovers flatten the same way they do as children
    fragment([File({ name: "about.html", children: ["about"] })]),
    false,
  );
  const compiled = await compile(Router({ children: Group({ prefix: "/static", from: site as never }) }));
  assert.equal(await (await compiled.fetch(get("/static/index.html"))).text(), "home");
  assert.equal(await (await compiled.fetch(get("/static/about.html"))).text(), "about");
});

test("<Group from={<>...</>}> holding something that isn't a fileable descriptor fails clearly", async () => {
  const site = fragment(Route({ path: "/a", children: ["a"] }));
  await assert.rejects(
    () => compile(Router({ children: Group({ from: site as never }) })),
    /only contain fileable descriptors/,
  );
});

async function* chunks() {
  yield "body";
}
const stream = () => streamBody(chunks());
const trailers = { "x-sum": "abc" };

async function trailerOf(response: globalThis.Response): Promise<string | null | undefined> {
  return (await pendingTrailers.get(response))?.get("x-sum");
}

test("trailers on a handler route are recorded, with and without route headers", async () => {
  const compiled = await compile(
    Router({
      children: [
        Route({ path: "/plain", handler: stream, trailers }),
        Route({ path: "/headers", handler: stream, trailers, headers: { "x-a": "1" } }),
      ],
    }),
  );
  assert.equal(await trailerOf(await compiled.fetch(get("/plain"))), "abc");
  assert.equal(await trailerOf(await compiled.fetch(get("/headers"))), "abc");
});

test("trailers survive header merging for static children and <Response>", async () => {
  const body = () => new Blob(["x"]).stream();
  const compiled = await compile(
    Router({
      children: Group({
        headers: { "x-a": "1" },
        children: [
          Route({ path: "/child", trailers, children: [body()] }),
          Route({ path: "/tag", children: [ResponseTag({ trailers, children: [body()] })] }),
        ],
      }),
    }),
  );
  assert.equal(await trailerOf(await compiled.fetch(get("/child"))), "abc");
  assert.equal(await trailerOf(await compiled.fetch(get("/tag"))), "abc");
});

test("trailers on a handler route whose response has no body throws, unless the status or method has none", async () => {
  const compiled = await compile(
    Router({
      children: [
        Route({ path: "/empty", handler: () => new globalThis.Response(null), trailers }),
        Route({ path: "/cached", handler: () => new globalThis.Response(null, { status: 304 }), trailers }),
        Route({ path: "/head", method: "HEAD", handler: () => new globalThis.Response(null), trailers }),
      ],
    }),
  );
  await assert.rejects(() => compiled.fetch(get("/empty")), /isn't a stream/);
  assert.equal((await compiled.fetch(get("/cached"))).status, 304);
  assert.equal((await compiled.fetch(new Request("http://x/head", { method: "HEAD" }))).status, 200);
});

test("trailers on a src route are recorded, and a bodiless 416 stays a 416", async () => {
  const compiled = await compile(Router({ children: Route({ path: "/f", src: new Blob(["0123"]), trailers }) }));
  assert.equal(await trailerOf(await compiled.fetch(get("/f"))), "abc");
  const unsatisfiable = await compiled.fetch(new Request("http://x/f", { headers: { Range: "bytes=10-20" } }));
  assert.equal(unsatisfiable.status, 416);
});

/** The trailers a real HTTP client receives for `/t` of a one-route app, served by the Node adapter. */
async function receivedTrailers(route: Record<string, unknown>): Promise<NodeJS.Dict<string>> {
  const compiled = await compile(Router({ children: Route({ path: "/t", trailers, ...route }) }));
  let listening: (port: number) => void;
  const port = new Promise<number>((done) => (listening = done));
  const handle = serve(compiled, { port: 0, hostname: "127.0.0.1", onListen: (info) => listening(info.port) });
  try {
    const url = `http://127.0.0.1:${await port}/t`;
    return await new Promise<NodeJS.Dict<string>>((done, fail) => {
      request(url, { headers: { te: "trailers" }, agent: false }, (res) => {
        res.resume();
        res.on("end", () => done(res.trailers));
      })
        .on("error", fail)
        .end();
    });
  } finally {
    handle.server?.closeAllConnections?.();
    handle.server?.close();
  }
}

test("a handler route's trailers reach the client over real HTTP", async () => {
  assert.equal((await receivedTrailers({ handler: stream, headers: { "x-a": "1" } }))["x-sum"], "abc");
});

test("a src route's trailers reach the client over real HTTP", async () => {
  assert.equal((await receivedTrailers({ src: new Blob(["0123"]) }))["x-sum"], "abc");
});

test("compile(tree, { cwd }) resolves a relative src file path against cwd", async () => {
  const cwd = join(process.cwd(), "test/fixtures");
  const tree = Router({
    children: [
      Route({ path: "/value", src: "range-test.txt" }),
      Route({ path: "/fn", src: () => "range-test.txt" }),
      Route({ path: "/absolute", src: join(cwd, "range-test.txt") }),
    ],
  });
  const compiled = await compile(tree, { cwd });
  for (const path of ["/value", "/fn", "/absolute"]) {
    assert.equal(await (await compiled.fetch(get(path))).text(), "0123456789\n", path);
  }
  // A relative cwd is itself resolved against process.cwd().
  const nested = await compile(tree, { cwd: relative(process.cwd(), cwd) });
  assert.equal((await nested.fetch(get("/value"))).status, 200);
});
