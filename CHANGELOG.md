# Changelog

## 0.5.1 (2026-12-30)

### Fixed
- **`servable serve` and `servable routes` start under Bun** (johnhenry/hostable#37). They ended at once with `Export named 'registerHooks' not found in module 'node:module'`, and so did hostable's, which run the same code. `--watch` can't work without that function, so under Bun it now ends with `E_USAGE` and says why. Nothing changes under Node.
- README: the `npx` examples name the package, `npx @johnhenry/servable`. `npx servable` finds this package only in a project that has it installed; elsewhere npm looks for a package called `servable`.

### Changed
- Lockfile only, for #28: `@johnhenry/fileable` (a dev dependency here) is now 0.2.2, which clears the last `npm audit` findings. No published dependency changes.

## 0.5.0 (2026-12-30)

### Fixed
- **`<Group from={<>...</>}>` no longer crashes** when the Fragment is written under servable's own `jsxImportSource`. It failed with `` `from` glob expansion failed for "[object Object]" ``; it now mounts the fileable `<Dir>`/`<File>`s inside, and a Fragment holding anything else is a clear `ServableError`.
- **`trailers` are no longer silently dropped** on `handler` and `src` routes, or on any route that also gets `headers`.
  - As documented for static routes, a `handler` route with `trailers` whose response has no body now throws (it used to be ignored), except for `HEAD` requests and 101/204/205/304 responses.
  - A `src` route with `trailers` is sent chunked, without `Content-Length`.
- **`compile(tree, { cwd })` now applies to a relative local-file `src`**, not only to `handler` and `from`. If you passed `cwd` but wrote `src` paths relative to the process's directory, they now resolve against `cwd`.
- **No more `Duplicate identifier 'URLPattern'` errors with `@types/node` 26** when `skipLibCheck` is off (#32). servable's declarations imported `urlpattern-polyfill`, whose types declare a global `URLPattern`, and so does `@types/node` now. servable has its own types for it instead. `path` still accepts a `URLPattern` from the browser, Node or the polyfill.

### Changed
- `glob` is now `^15.0.10` (was `^13.0.6`), for #28. The advisories that reach this repo through `@johnhenry/fileable` remain until fileable upgrades.
- Lockfile only, for #28: `npm audit fix` moves `node-html-parser` (a dependency of the `@johnhenry/fileable` dev dependency) from 9.0.4 to 9.0.23, which clears the `css-what` and `domutils` advisories in the full `npm audit`. No published dependency changes. The `glob`/`minimatch` advisories under fileable 0.2.1 remain until fileable publishes a release with its upgrade.
- Tests now run against `@johnhenry/fileable` 0.2 and `@johnhenry/packfile` 0.2 (dev dependencies only; the peer range is unchanged). The browser-bundle check no longer rejects fileable's `dist/src/api.js`, which fileable 0.2's `./browser` entry imports on purpose; it still rejects `glob` and any `node:` import.

Tests: `test/audit-fixes.test.ts`.

### Upgrading
- `^0.4.x` doesn't reach `0.5.0`; change the range.
- A `handler` route with `trailers` must return a body (except for `HEAD` and 101/204/205/304), or the request fails.
- `compile(tree, { cwd })`: check relative `src` paths. They are now read from `cwd`, not from the directory of the process.

## 0.4.0 (2026-11-12)

### Added
- **[#24, #25] `RunHooks.requestError` can add fields to the paired `request` event.** It may now return `{ response, fields }` (the new `RequestErrorResult` type) as well as a bare `Response` or `undefined`; `fields` are added to the `request` event for that one request. hostable needs this to put `backend` on its 502/504 `request` lines.
  - Additive: a bare `Response` and `undefined` behave exactly as before, and the runtime's own `method`, `host`, `path`, `status` and `ms` win a name clash, so no existing field can be replaced or retyped. Schema stays `v: 1`.
  - The `servable` bin sets no `requestError`, so its output is unchanged (the CLI parity harness's 21 scenarios are byte-identical before and after). Human output's request line doesn't show added fields.
  - Tests: `test/serve-cli-hooks.test.ts` (fields added and ordered after the envelope, clash rule, only that request, human line unchanged; bare-Response request events keep exactly the old keys).

## 0.3.0 (2026-11-11)

### Added
- **[#21, #22] Routes as data: a `routes` event on `servable serve --json` and a `servable routes <module> [--json]` command.** A supervisor (Sitefile Desktop) can now show which paths an app answers instead of opening `/` into a 404.
  - `serve --json` emits `routes` after every good load, before that load's `ready`: at start and after each successful `--watch` reload (a failed reload emits none).
  - The event's fields are `hosts` (each `{ hostname, pattern, routes, notFoundPrefixes }`), `backends` (always `[]` for servable), `notFound` and `complete`. Each route has `path`, `methods`, `kind` (`handler`/`static`/`src`/`redirect`/`mount`), `params`, `hasParams` and `prefix` (the Group prefix applied), plus `redirect` and `status` for redirects. A mounted fileable tree's files are listed one by one as `kind: "mount"`.
  - It's hostable's `routes` structure (`hosts[].routes[]` with `path`/`methods`/`redirect`, `backends`, `complete`) with fields added, so a gateway's routes and an app's read the same way.
  - `servable routes` prints the same event without listening (or a host-by-host list for people); load errors and exit codes are `serve`'s. `complete: false` (with an `E_ROUTES_UNKNOWN` warning from `routes`) when the default export has no `describeRoutes()`.
  - In code: `compile()`'s result has a non-enumerable `describeRoutes()` that reads the table it already built (`Object.keys(app)` is still `["fetch", "warnings"]`), and the main entry exports `describeRoutes(tree, options)`, `describeLayout(layoutResult)` and the `RoutesReport`/`HostEntry`/`RouteEntry`/`RouteKind`/`BackendEntry` types. `CompileResult` gains an optional `describeRoutes`.
  - `@johnhenry/servable/cli` gains `routesCommand(argv, hooks)`, `routesUsage()`/`ROUTES_USAGE`, `routesFields()`, `formatRoutesHuman()`, `emitRoutes()` and `DEFAULT_ROUTES_UNKNOWN_MESSAGE`, so hostable can drop its own copies.
  - Schema stays `v: 1` (a new event). Human `serve` output is unchanged: it doesn't print the list. `RunHooks.afterLoad` now defaults to `emitRoutes`; an embedder that sets it (hostable) replaces that default, so its output is unchanged too.
  - Tests: `test/routes.test.ts`, and the CLI cases in `test/serve-cli.test.ts` and `test/serve-cli-hooks.test.ts` (including `--watch` re-emitting after a reload).
- **[#21, #22] Every example answers `/`** with an index page linking to its other routes.

## 0.2.0 (2026-11-10)

### Added
- **[#17] The `serve` runtime is exported as `@johnhenry/servable/cli`** (`exports["./cli"]`, types and default; it's `dist/src/serve-cli.js`). With it come the hooks hostable needs to drop its copy of the file. All are optional, and each defaults to servable's current behaviour, so the `servable` bin's output doesn't change:
  - `RunHooks.requestError(error, reporter)` maps an error the app threw to a response.
  - `RunHooks.errorCodes` with `exitCodeFor()` adds error codes.
  - `RunHooks.renderers`, and `createReporter(json, { label, renderers, out, err })` (the positional form still works), give human renderings for extra events.
  - `RunHooks.reloadParam`, `loadFailedMessage` and `compileHint`, plus `serveUsage(program, compileArgument)`, set the product strings.
  - `loadApp()`, `installReloadHooks()` and `brokenApp()` take the matching optional arguments.
  - `CliError`'s `code` type is widened to accept added codes.

  README "Embedding the CLI" documents it. Tests in `test/serve-cli-hooks.test.ts` cover an embedder bin that sets every hook, and pin servable's defaults.

### Changed
- **[#15] `@johnhenry/leserve` is now `^0.1.0`** (was `^0.0.0`). leserve 0.1 writes responses through `@johnhenry/webwire`, and `@johnhenry/leserve/trailers` re-exports webwire's; the Node adapter's trailer bridge is unchanged and a new over-the-wire test (`test/adapters-node.test.ts`) checks trailers still reach the client.
- **[#15] The CLI gets listen errors from the server's `'error'` event, not `process.on('uncaughtException')`.** Events, codes and exit codes are unchanged (`E_LISTEN`, exit 4, same message and `errno`). The `uncaughtException` handler remains for what the app itself throws.
- **[#15] After `--drain-timeout`, connections still open are force-closed** (`server.closeAllConnections()`) before `stopped`, rather than left for process exit to cut. Same `E_DRAIN_TIMEOUT` warning and `stopped` `drained: false`; this matters to code that embeds `runServe()` and keeps running.

### Added
- **[#15] `adapters/node`'s `serve()` takes `onError`** (the server's `'error'` events, listen failures above all) **and its handle has `server`** (the `http.Server`/`https.Server`). leserve 0.1 exposes neither; the adapter gets the server from Node's `net.server.listen` diagnostics channel during the synchronous `listen()` call.

## 0.1.0 (2026-11-10)

### Added
- **[#13, #14] `servable serve <module>`: a CLI for running an app under a supervisor (Node only).** The module default-exports its compiled app; the CLI owns the port and lifecycle. `--port` (with `--port 0` for an OS-assigned port), `--host`, `--json` for NDJSON events on stdout (`ready` with the real address, `request`, `reloading`, `warning`, `error`, `stopping`, `stopped`, each with a `v` schema version), stable `E_*` error codes and exit codes (0 clean stop, 1 internal, 2 usage, 3 module, 4 listen, 5 permission denied), graceful SIGTERM/SIGINT shutdown with `--drain-timeout`, `--watch` (in-process re-import keeping the port, a 500 with the error while the module is broken), and `--public-url`/`--trust-proxy` for `Forwarded`/`X-Forwarded-*`. Runs under Node 26's `--permission` with read access to the project and `--allow-net`; nothing else. See README "Command line" and `examples/09-serve-cli`. Tests: `test/serve-cli.test.ts` spawns the real bin.

### Changed
- **[#13, #14] `@johnhenry/leserve` is now a regular dependency** (it was an optional peer). The CLI always needs it. It's still loaded only by `adapters/node` and the CLI, never by the main entry.
- README "Non-goals": "no hot-reload/watch mode" is now "no hot module replacement", since `--watch` exists.

## 0.0.3 (2026-09-26)

### Fixed
- **[#9] Calling `resolve()` (or `build()`/`layout()`) directly, instead of only ever through `compile()`, duplicated warnings on the next, unrelated `compile()` call -- module-global state shared across independently-callable pipeline stages.** Mounting a fileable tree (`<Group from={fileableTree}>`, or one placed directly as a raw child) can raise a warning while resolving -- e.g. an `encode="zip"`/`encode="wbn"` subtree, skipped rather than mounted (see `mount-fileable.ts`). Those warnings were pushed into `context.ts`'s module-level `state.warnings` array via `recordWarning()`, and `compile()` was the *only* place that ever drained it (at the very end, via `drainWarnings()`). That's correct as long as every warning-producing call happens to run inside a `compile()` call -- but `resolve()` (and `build()`/`layout()`) are themselves exported, independently callable stages (`src/index.ts`'s own doc comment: "Individual stages are exported too so each can be tested independently"), and ORRERY's JSX Studio does exactly this, calling `resolve()` on its own to draw a route table without running a full `compile()`. Doing so still ran `mountFileableTree()`, which still recorded its warning into the same global list -- but nothing ever cleared it, since only `compile()` does that. The *next* `compile()` call, on a completely unrelated tree, would then drain that leftover warning too, on top of its own (the issue's repro: 6 warnings instead of 3), with the exact total depending on whatever independently-called pipeline stage happened to run earlier in the same process -- a real, order-dependent correctness bug, not just a cosmetic one.

  Fixed at the root, per the issue's own preferred suggestion, rather than papering over the symptom by also clearing the global at the start of every entry point: `mountFileableTree()` no longer calls `recordWarning()` at all -- it now returns `{ routes, warnings }` directly. `resolve-core.ts`'s `createResolve()` collects those into a `warnings` array that's local to that one `resolve()` call's own closure (never a module-level singleton), and attaches it as a non-enumerable `.warnings` property on the same `Descriptor[]` it already returned -- so every existing caller that treats the result as a plain array (spreading it, passing it straight into `layout()`) keeps working completely unchanged; a caller that wants the warnings reads `.warnings` directly off what `resolve()` handed back, per-call, with no shared state involved. `compile()` now reads `resolvedRoots.warnings` instead of relying on the global for this. The one remaining use of `context.ts`'s global (`warn()`, the public runtime API in `api.ts`) is left as-is -- it's a deliberate, fire-and-forget escape hatch arbitrary user code can call at any time, mirroring fileable's own `warn()`, not a pipeline-stage-internal warning, so it isn't the class of bug this issue reported. New `ResolvedRoots` type (`Descriptor[] & { warnings: string[] }`) exported alongside `resolve()`. See `test/warnings-scope.test.ts`: calls `resolve()` standalone three times before ever calling `compile()`, then asserts a fresh `compile()` call's warnings are exactly its own single warning, not inflated by any of the earlier calls -- confirmed as a genuine regression guard (not just reasoned about) by running it against the pre-fix code first, where it fails (the pre-fix `resolve()` return value has no `.warnings` at all to even make the assertion), then confirming it passes post-fix.
- **[#9] `cloneDescriptorTree` wasn't exported from the package's public entry point.** It already did the right thing internally -- `compile()` uses it to clone the input tree before Build ever mutates it -- but a caller who wants to inspect a resolved/compiled tree (e.g. to draw a route table, ORRERY's JSX Studio's actual use case) without risking a mutation leaking back into the original had no supported way to get a safe copy themselves. Now exported from `src/index.ts` (and thus `@johnhenry/servable`'s main entry), type declaration included. See `test/warnings-scope.test.ts`'s last case: imports it from the public entry point, clones a tree, mutates the clone's props/children, and confirms the original is untouched.

## 0.0.2 (2026-09-26)

### Fixed
- **[#7] `<Group from={fileableTree}>` unconditionally pulled `glob` (and
  `glob`'s `node:events` dependency) into a browser bundle, and
  `exports["."]` had no `"browser"` condition at all.** Two related gaps
  found while updating ORRERY's JSX Studio room, on top of #5's browser
  build (which only covered `compile()`/the primitives/`serveFile()`, not
  mounting a fileable tree):
  - `mount-fileable.ts` lazily did `await import("@johnhenry/fileable")`
    unconditionally -- that specifier always resolves to fileable's
    Node-only main entry (its `api.ts` imports `glob` at module load time,
    for `useCollection()`), regardless of which build target was asking.
    A bundler statically includes a dynamically-`import()`ed
    local/dependency module inline by default (no `--splitting` needed for
    that -- only lazy-chunking a *separate* output file does), so this
    dragged `glob` -> `node:events` into a browser bundle the moment
    `import '@johnhenry/servable'` happened at all, whether or not
    `<Group from>` was ever actually used at runtime. Fixed the same way
    `#5` split `resolve.ts`/`serve-file.ts`: a new `#fileable` self-import
    (package.json's `imports` field) with a `"browser"` condition pointing
    at `@johnhenry/fileable/browser` (build/resolve/layout only, zero
    `node:*` imports, added in fileable 0.0.3/#6) and a `"default"`
    condition pointing at the real `@johnhenry/fileable` Node entry (full
    capability -- local `src=` reads, `cmd`, glob-based `Dir from`,
    `env://` -- unchanged for Node/Node-targeting-bundle consumers).
    `mount-fileable.ts` now does `await import("#fileable")` instead of
    the plain specifier. The peer/dev dependency range on
    `@johnhenry/fileable` is bumped to `>=0.0.3`/`^0.0.3` accordingly --
    the `./browser` subpath this depends on doesn't exist before that.
  - `exports["."]` had `types`/`default` only, no `"browser"` key -- added
    one, pointing at the same `./dist/src/index.js` as `"default"` (there's
    no need for a *separate* browser index file: `index.js` itself is
    already fully browser-safe once its own internal `#resolve`/
    `#serve-file`/`#fileable` self-imports resolve the `"browser"`
    condition, which they do regardless of `exports["."]`'s own keys --
    this key mainly matters for bundler heuristics/tooling that check
    "does this package declare browser support" against the export map
    directly, and makes the already-true behavior explicit rather than
    accidental).
  - Verified for real, not just "it builds": a new `scripts/
    check-browser-bundle.mjs` (wired into `npm test` as `test:browser-
    bundle`) runs `npm pack` on the real tarball, extracts it into a
    scratch `node_modules` (peer deps symlinked from this repo's own
    already-resolved `node_modules`, not reinstalled), and bundles a broad
    entry point re-exporting everything `@johnhenry/servable`'s index
    exports with esbuild's real JS API (`platform: "browser"`,
    `conditions: ["browser"]`), then scans the actual output text for
    forbidden markers (`node_modules/glob/`, fileable's Node-only files,
    any literal `node:` import) as a second check beyond "esbuild didn't
    error." Confirmed as a genuine negative control, not just reasoned
    about: reverted both file changes and re-ran the same script against
    the same tarball-repack process -- it fails with exactly the expected
    `node:events`/`node:fs`/`node:crypto`/... resolution errors pre-fix,
    and passes clean post-fix. Testing against the *packed* tarball
    specifically (not a live/symlinked checkout of this repo) matters: this
    repo's own `tsconfig.json` maps `#resolve`/`#serve-file`/`#fileable`
    back to their plain, unconditional source via `compilerOptions.paths`
    (purely so `tsc` can type-check them before `dist/` exists), and a
    tsconfig-paths-aware bundler resolver honors that same mapping when
    `tsconfig.json` is reachable on disk next to the code being bundled --
    silently defeating the `"browser"`/`"default"` conditional split
    entirely and always resolving to the unconditional Node source. A
    *published* package never ships `tsconfig.json` (see `files` in
    `package.json`), so a real downstream consumer never hits this, but it
    means a bundle check against a live checkout is not sufficient
    evidence on its own -- confirmed this the hard way, by first getting a
    false failure signal against a live symlinked copy of this repo before
    switching the check to the real packed tarball.

## 0.0.1 (2026-09-26)

### Fixed
- **[#4] A bare `<Group>` with no `prefix` prop made every Route inside it
  unmatchable.** `layout.ts`'s `Group` case joined `ctx.basePath` against
  `node.props.prefix ?? ""` via `posixJoin`, which returns `path.posix`'s own
  `"."` when both segments are empty (`posixJoin("", "")`) -- exactly the
  shape of a root-level `<Group>` written without a `prefix` at all (the
  single most natural way to write a top-level container). Every Route
  nested inside then joined its own path against that bogus `"."` instead of
  `""` (`posixJoin(".", "/hi")` -> `"hi"`, no leading slash), producing a
  compiled `URLPattern` that could never match any real request path (which
  always starts with `/`) -- `compile()` on such a tree silently produced a
  dead route table. Fixed by coercing a `"."` join result back to `""`
  (this module's actual "no prefix/path yet" value) right where it's
  produced (`layout.ts`'s new `joinPath()` wrapper around every
  `Group`/`Route`/`Redirect` path join, not just the `Group` one -- any of
  them collapsing to `"."` would be equally wrong). Reproduced against the
  exact reported shape first (`compile()` on a bare `Group({ children:
  Route(...) })`, confirmed it 404'd before the fix), then covered by new
  tests: `test/layout.test.ts` (bare-`<Group>`-at-root, and a bare
  `<Group>` nested inside a prefixed one, to guard against a regression in
  the other direction) and an end-to-end `test/response.test.ts` case that
  goes through real `compile()`/`fetch()`, not just `layout()` in isolation.
- **[#5] No browser-safe entry -- `dist/` imported `node:path`,
  `node:fs/promises`, `node:crypto` (transitively, via `glob`),
  `node:readline`/`node:url` at module top level across several files, so
  `import '@johnhenry/servable'` built under Vite/webpack/esbuild but threw
  at runtime on the very first `Group`/`Route` (a bundler's empty
  `node:path` stub has no `join()`), and bundling for production failed
  outright the moment `glob` (used for `<Group from="glob">` file-based
  routing) pulled in `node:events`' `EventEmitter`, which a browser bundle
  has no real implementation of.** Traced every Node built-in use to find
  which were genuinely load-bearing versus incidental:
  - `layout.ts`'s (and `mount-fileable.ts`'s) `node:path`/`node:path/posix`
    use was pure string manipulation (route-path and mounted-URL-path
    joining, never a real filesystem path) -- replaced with a new
    dependency-free `src/posix.ts` reimplementing exactly the five
    functions actually needed (`join`/`normalize`/`dirname`/`basename`/
    `extname`), verified byte-for-byte identical to the real
    `node:path/posix` across 2000+ generated cases in `test/posix.test.ts`.
  - `serve-file.ts`'s Content-Type inference (`inferContentType`) was also
    pure string manipulation -- split into its own `src/mime-types.ts` so
    `mount-fileable.ts` (which never touches the filesystem) no longer
    transitively pulled in `serve-file.ts`'s Node-only branch just to look
    up a MIME type for a Blob it already had in memory.
  - `resolve.ts` (Stage 2: glob-expanding `<Group from="...">` and
    dynamically `import()`-ing matched handler files / a `<Route
    handler="./mod.js">` string path) and `serve-file.ts`'s local-file
    read branch (`readFile`/`stat` for a plain string `src`) are genuinely,
    unavoidably Node-only -- reading arbitrary files off a local disk and
    dynamically importing them by path has no browser equivalent. Both were
    split into a shared, browser-safe walking/dispatch core
    (`resolve-core.ts`, `serve-file-core.ts`) plus two swappable
    implementations each: the default/Node one (`resolve.ts`,
    `serve-file.ts`, unchanged behavior) and a new browser-safe one
    (`resolve.browser.ts`, `serve-file.browser.ts`) that throws a clear,
    actionable `ServableError` instead of crashing on a bundler's empty
    `node:fs`/`node:path`/`node:url`/`glob` stub. Everything else Stage 2
    already did (mounting a `from={fileableTree}`/directly-nested fileable
    descriptor, generic Promise-valued-prop resolution) and everything else
    `serve-file.ts` already did (Blob/File, `http(s)://`, `ipfs://` sources
    via `fetch`) was already browser-safe and is shared unchanged between
    both.
  - Wired together via two new `package.json` `"imports"` self-reference
    entries (`#resolve`, `#serve-file`), each with a `"browser"` condition
    pointing at the new browser-safe file and a `"default"` condition
    pointing at the existing Node one -- resolved automatically by Node
    itself, and by bundlers (Vite/webpack/esbuild) that apply the
    `"browser"` condition for a client build, with **no import-path change
    required on the consumer's side**: `import { compile } from
    '@johnhenry/servable'` gets the right build in both environments.
    `tsconfig.json` separately maps the same two specifiers to their
    `.ts` source via `compilerOptions.paths` purely so `tsc` can type-check
    them without needing `dist/` to already exist (the package.json
    `imports` map, which only matters at runtime/bundle time, is untouched
    by this).
  - Verified empirically, not just by reading the diff: packed the real
    npm tarball (`npm pack`) and installed it into a scratch app (not a
    symlinked local dependency, to avoid accidentally picking up this
    repo's own `tsconfig.json`/`.ts` sources instead of the published
    `dist/`) -- `vite build` against a `<Group>`/`<Route>`/`compile()`
    entry point succeeds with zero Node-builtin-externalized warnings
    (previously failed outright on `glob`'s `EventEmitter`), and the built
    bundle, actually executed, correctly serves `GET /hi` -> `200 "hi"` and
    throws the new clear error for a local-filesystem `serveFile()` call
    instead of crashing. The same tarball installed under plain Node
    confirms zero regressions: local-filesystem `serveFile()` and the full
    `layout()`/`compile()` pipeline both still work exactly as before.
    `@johnhenry/hostable` (which re-exports servable) and
    `@johnhenry/fileable`'s own tree-building stages likely have the same
    class of issue -- out of scope here, tracked separately.

## 0.0.0 (2026-09-22)

### Added
- **EXAMPLE: `src="ipfs://<cid>/<path>"` on `Route`/`serveFile()`.** A
  second URI scheme `serve-file.ts`'s `resolveAsset()` recognizes, right
  alongside `https://` -- the same "one more branch" move
  `@johnhenry/fileable`'s own `loadSrc()` uses for the identical scheme,
  independently implemented here since `Route src` resolves fresh
  per-request (this package has no caching layer at all, by design) rather
  than once at compile time. New `CompileOptions.ipfsGateway`/
  `ServeFileOptions.ipfsGateway` (default `"https://ipfs.io/ipfs/"`),
  threaded from `compile(tree, options)` through `executeRoute()` down to
  `serveSrcProp()`/`serveFile()`/`resolveAsset()` -- the one part of this
  addition that isn't just a new `if` branch, since `Route src` resolution
  happens inside the per-request `dispatch()` closure, not during
  Build/Resolve/Layout. Verified for real, not just unit-level:
  `test/serve-file.test.ts` fetches through a real local HTTP server
  standing in for a gateway (Content-Type/ETag preserved from the real
  response, same as the existing `https://` handling), and a dedicated
  test proves the `ipfsGateway` option actually reaches a real
  `compile()`d `<Route src="ipfs://...">` end to end, not just
  `serveFile()` in isolation.
- **`Host name="..."` / `Host pattern="*.example.com"`** -- a real
  hostname-axis scope, handled in Layout (`layout.ts`) alongside `Group`'s
  own pathname-prefix scope: `WalkCtx.hostname` is threaded through the
  walk the same way `basePath` already is, baked into every nested
  `Route`/`Redirect`'s compiled `URLPattern`, and used for scope keying
  (`NotFound`/`ErrorBoundary`) and `linkTo()`. Previously this axis existed
  only in `@johnhenry/hostable`, implemented as a one-pass pre-Build tree
  rewrite -- which meant any route created by a LATER pipeline stage (a
  mounted fileable tree, `Group from="glob"` file-based routing, a
  promise-valued `path`, a literal `<Router>` nested inside a `<Host>`)
  was invisible to that rewrite and never got hostname-qualified at all,
  so it leaked across every `<Host>` in the gateway -- confirmed
  empirically: a `<Host>` that should only reverse-proxy elsewhere was
  also serving a sibling `<Host>`'s mounted static files. Moving `Host`
  into servable's own Layout stage (the stage that runs *after* every
  other stage has finished expanding the tree) fixes this at the root,
  for every expansion point at once, rather than requiring hostable to
  special-case each one as it's found. `@johnhenry/hostable` now
  re-exports this `Host` directly (same as `Group`/`Route`/etc.) instead
  of implementing its own; see hostable's own CHANGELOG for that side of
  the fix. See README's "The primitives" and `test/host.test.ts` for the
  full behavior and regression coverage (19 tests, including every one of
  the leak points enumerated above, each proven fixed against a real
  compiled app and real `fetch()` calls, not just reasoned about).
- **`Descriptor.tag`'s type widened from `StructuralTag | typeof FRAGMENT |
  string` to `StructuralTag | symbol | string`.** Enables writing a
  fileable tree as *literal* `<Dir>`/`<File>` JSX nested directly inside
  `<Router>`/`<Group>`, in the same file, under one
  `@jsxImportSource @johnhenry/servable` pragma -- both frameworks' `jsx()`
  already called function-typed tags directly at runtime, so this always
  worked correctly at runtime; only the type-checker rejected it, because
  fileable's own Fragment marker is a *different* `Symbol.for(...)` key
  than servable's, and the old type only recognized servable's exact one.
  See README's "Mounting without `from=`" for the full writeup and the
  equivalent `Dir({...})`/`{site}` function-call form (still supported,
  useful when the tree is built programmatically).

### Changed (breaking)
- **`Middleware`'s signature is now `(req, ctx, next)`, was `(req, next,
  ctx)`.** `ctx` moving next to `req` makes it a true prefix of every other
  handler shape in the family (`Route`'s `handler(req, ctx)`,
  `ErrorBoundary`'s `handler(error, req, ctx)`) instead of the one place in
  servable where `ctx` sat in a different position; `next` moving last also
  matches Express's own middleware convention. Any existing middleware
  written as `(req, next) => ...` needs updating to `(req, ctx, next) =>
  ...` -- the second positional argument is no longer the continuation
  function.

### Added
- **`examples/08-mount-packfile`**: composing a `packfile`-packaged
  directory into a servable tree needs no new servable primitive at all --
  `packfile`'s `createRouter()` already produces a `(Request | path, ctx?)
  => Response` handler, the exact shape `Route`'s `handler` prop already
  accepts. `Route path="/*"` inside a `Group prefix` captures the request's
  mount-relative path as `ctx.params["0"]` (`URLPattern`'s own
  wildcard-capture key) -- hand that straight to the router instead of the
  full request. `packfile` isn't published yet, so this is a devDependency
  on `file:../packfile` for now (CI checks it out as a sibling); switch to
  a real registry range once it's published, same as `leserve` did.
- **A fileable tree can now sit directly as a raw child of `<Router>`/
  `<Group>`, not just behind `from=`.** Both frameworks' JSX is sugar over
  plain `{tag,props,children}`-producing factory functions, so
  `Router({ children: [Dir({...}), Route({...})] })` was already legal
  JavaScript -- the gap was that Build/Resolve didn't recognize a raw
  fileable descriptor as anything other than an unrecognized servable
  node. Detection now uses `FILEABLE_DESCRIPTOR`, a
  `Symbol.for("fileable.descriptor")` global-registry brand
  `@johnhenry/fileable@0.0.1`+ stamps onto every descriptor it creates,
  replacing the old `{tag,props,children}`-shape duck typing (which was
  only ever safe because it was called exclusively on `from=`'s value --
  every servable descriptor has that identical shape too, so it couldn't
  tell them apart once a fileable node might appear anywhere a servable
  node could). This revises the governing rule: children are now a static
  value, nested servable primitives, *or* a fileable tree -- scoped to
  `Router`/`Group` specifically, not `Route`'s children (a different,
  static-value slot).

### Fixed
- `compile()`'s pre-Build tree clone (`cloneDescriptorTree`) reconstructed
  every descriptor-shaped value field by field, which silently stripped
  the `FILEABLE_DESCRIPTOR` brand (a plain object literal has no reason to
  carry an unrelated package's symbol-keyed property) -- meaning a second
  `compile()` call on the same tree would fail to recognize a fileable
  tree the first call had correctly mounted. A fileable-branded value is
  now treated as opaque and cloned by reference, same as any other opaque
  prop value (`Blob`, `Request`, a function).
- The dev dependency on `leserve` pointed at a local `file:../leserve`
  path, which can't resolve for anyone outside this machine. `leserve`
  was adopted into the `@johnhenry` scope and published for real; the
  peer/dev dependencies here now point at the real `@johnhenry/leserve`.
- **`mount-fileable.ts` still spoke fileable's old vocabulary** --
  `target: "loose" | "archive"` and an `as="archive"` skip-check, both
  stale after fileable's own container-target values were renamed twice
  (`"archive"`/`"packfile"` -> `"zip"`/`"wbn"`, then the `Dir` prop itself
  from `as` to `encode`). Not a live bug against the *published*
  `@johnhenry/fileable@0.0.1` this package currently depends on (which
  predates all of those renames), but a real, silent one waiting to
  trigger the moment fileable ships them: the target check would simply
  never match `"zip"`/`"wbn"`, so every file inside a `<Dir encode="zip">`
  or `<Dir encode="wbn">` subtree would fall through and get mounted as an
  individual loose route instead of being skipped-with-a-warning the way
  an unmountable container is supposed to be. Updated the check to cover
  both `"zip"` and `"wbn"` (previously only one container format existed
  at all), the local `FileableArtifact` type's stale `archivePath` field
  to fileable's real `containerPath`, and every doc comment. Verified
  against fileable's actual current API, not just read for consistency:
  the dev dependency here was pointed at `file:../fileable` (matching this
  family's established pattern for actively-co-developed siblings) to run
  two new real tests (`test/mount-fileable.test.ts`) proving a `"zip"`
  and a `"wbn"` subtree are each correctly skipped, with the expected
  warning, rather than silently mismounted.
### Changed
- `adapters/node`'s `serve()` now delegates to
  [`leserve`](https://github.com/johnhenry/leserve)'s own `serve()`
  instead of maintaining a second, independently-drifting Node HTTP
  bridge -- same "prefer an existing, more mature implementation" reflex
  this design already applied to `Request`/`Response`/`Headers`/
  `URLPattern`. `leserve` is an optional peer dependency, only needed if
  you use this adapter. The returned handle's shape changed to match
  leserve's own (`{ finished, [Symbol.asyncDispose]() }` instead of a
  raw `node:http` `Server`) -- read the listening port via the new
  `onListen` option instead of `server.address()`, and dispose via
  `await handle[Symbol.asyncDispose]()` instead of `server.close()`.

### Added
- `upgradeWebSocket()`'s Node branch is now real (was: throws a clear
  "no implementation" error). Delegates to `leserve`'s
  `upgradeRawSocket()`, reached via `req.raw` -- the raw `IncomingMessage`
  `leserve`'s `serve()` already attaches to every `Request` it
  constructs. Verified with a real client `WebSocket` round-trip test
  against the real Node adapter, not just a unit test.
- Trailers (`trailers` prop / `Route`'s `headers`-adjacent mechanism) are
  now actually transmitted on Node, via `leserve`'s new `setTrailers()` --
  previously computed and validated but never wired to a real
  `res.addTrailers()` call.

### Fixed
- `compile.ts` assumed every route handler's return value was a real
  `Response` (accessing `.headers` unconditionally) -- a completed
  WebSocket upgrade can't be one (the Fetch spec's `Response` constructor
  rejects status 101), so returning `upgradeWebSocket()`'s response from
  a route crashed on header-merging. Now recognized purely by
  `.status === 101` and passed through untouched.

### Initial implementation

Initial release. servable is `fileable`'s sibling: the same technique (own
JSX runtime, a small closed primitive set, fail-loudly-on-ambiguity
discipline) applied to a different domain -- describing an HTTP server
instead of a filesystem, compiled into one Fetch-API `(Request) => Response`
dispatcher.

**Why it looks the way it does:** every primitive/prop shape here was
reached by pressure-testing the design turn by turn against a single
governing rule -- functions are always props, children are always either a
static value or nested primitives, containment decides scope, never
sibling order -- and by preferring a standard Web Platform type (`Request`,
`Response`, `Headers`, `URLPattern`) over inventing a parallel one whenever
one already exists.

#### Added
- Eight primitives: `Router`, `Group` (`prefix`, `from` -- glob for
  file-based routing, or a fileable tree to mount), `Route` (`path`,
  `method`, `handler`, `src`, `download`, polymorphic static children),
  `Use`, `ErrorBoundary`, `NotFound`, `Redirect`, `Response`.
- A four-stage pipeline (Build -> Resolve -> Layout -> Compile), each stage
  independently exported, same PRD-derived framing as fileable's own
  five-stage pipeline (Hash has no equivalent here -- there's no
  "unchanged, skip" concept for live code).
- `URLPattern`-based path matching (`urlpattern-polyfill` for Node
  18/20/22, preferring a native global when present), including `path="/"`
  inside a `Group` matching both with and without a trailing slash.
- Onion-style `Use` composition and nearest-ancestor `ErrorBoundary`/
  `NotFound` resolution, both built from tree containment, never sibling
  position.
- `headers`/`trailers` merged through a real `Headers` instance (case-
  insensitive override, `Set-Cookie` accumulation) -- never naive
  object-spread.
- `src`/`download` on `Route`, and the standalone `serveFile()` helper:
  Range support on by default (206, `Accept-Ranges`, `Content-Range`, via
  `Blob.prototype.slice()`), conditional requests (`ETag`/`If-None-Match`),
  correct `HEAD` handling, `Content-Disposition`. One mechanism behind
  video/audio/image/pdf/download serving, deliberately not five
  media-specific tags.
- Runtime API: `linkTo()`, `warn()`, `markdownToHtml()`, `setCookie()`,
  `sse()`, `streamBody()`, `upgradeWebSocket()` (real support: Deno,
  Cloudflare Workers -- Node has no server-side WebSocket upgrade/framing
  at all, and implementing that correctly from a raw socket is real
  protocol work outside this release's scope; throws a clear error on
  Node rather than shipping an unverified bridge).
- Adapters: `adapters/node` (the real engineering work -- bridges
  `node:http`'s `IncomingMessage`/`ServerResponse` to/from `Request`/
  `Response`, including best-effort trailers via `res.addTrailers()`),
  `adapters/deno`, `adapters/bun`, `adapters/cloudflare` (all three thin
  pass-throughs, since those runtimes already speak the Fetch
  `(Request) => Response` signature natively).
- Mounting a fileable tree (`<Group from={fileableTree}>`): runs fileable's
  own exported `build`/`resolve`/`layout` stages to get a real artifact
  list (byte-exact content, binary-safety already solved), maps each to a
  static `Route`. `@johnhenry/fileable` is an optional peer dependency,
  lazily imported only when actually used. A directory's `index.html` also
  serves at the directory's own path; a fileable `symlink` artifact becomes
  a `Redirect`; an `as="archive"` artifact isn't mounted yet (fileable's
  zip assembly isn't part of its public API -- skipped with a warning); a
  `Rm` node has nothing to serve (skipped with a warning).
- 82 tests: pipeline stages, middleware/error-boundary/not-found
  composition (with an explicit regression guard against reintroducing
  `Use`'s rejected position-sensitivity), headers merging, static-content
  resolution for every recognized value type, `URLPattern` matching,
  `serveFile()`'s Range/conditional-request/download logic, file-based
  routing, mounting a fileable tree (including a real byte-exact PNG round
  trip), and a real HTTP round-trip suite against the Node adapter
  (including a ranged request against a real file and SSE/stream
  consumption to completion).

#### Fixed (found by actually running the design against real requests, not just reading it)
- `compile()` mutated the tree in place (same class of bug fileable's own
  `render()` had) -- fixed by cloning once at the top, before Build ever
  touches it, so calling `compile()` twice on the same tree object never
  leaks one call's mutations into the next.
- A plain-object (or other `BodyInit`-shaped) child was being coerced to a
  string by Build's fileable-inherited "anything else is probably a
  mistake" fallback -- correct for fileable (content must eventually be
  textual/binary) but wrong here, where an object is a legitimate JSON-body
  value. Fixed by widening `DescriptorChild` and only rejecting the cases
  that really are mistakes (a bare `Promise` or function as content).
- `<Group from="glob">`'s subdirectory-preserving path computation silently
  collapsed to a bare basename whenever the glob pattern itself was passed
  as an absolute path (mixing an absolute pattern-base against a
  match's relative-to-cwd representation broke a `startsWith` check) --
  found by testing file-based routing with an absolute pattern, not just a
  relative one. Fixed by resolving the pattern's own base to an absolute
  path up front and computing each match relative to *that*, instead of
  string-prefix-matching two representations that don't share a basis.
- A `NotFound`-less scope fell straight to the generic 404 instead of
  bubbling out to the nearest ancestor's own `NotFound` -- fixed to match
  `ErrorBoundary`'s already-correct nearest-ancestor pattern.
- `<Redirect>`'s `to` wasn't Group-relative (only `from` was), which broke
  fileable-tree-mounted symlink redirects (computed relative to the mount
  root, needing the Group's own prefix applied on top) and was
  inconsistent with everything else in a scope being scope-relative by
  default. Fixed, with an absolute `http(s)://` `to` correctly left alone.
- `path="/"` inside a `Group` compiled to a route requiring a trailing
  slash (`posixPath.join("/users", "/")` produces `/users/`), which
  wouldn't match a plain `GET /users` request -- the form real REST APIs
  and static-directory serving both expect to work. Fixed via `URLPattern`'s
  own optional-group syntax (`{/}?`) so both forms match, while the
  *canonical* path used for `linkTo()`/dedup stays the clean, no-slash form.
