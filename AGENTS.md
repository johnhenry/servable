# Agent playbook

`@johnhenry/servable` — declaratively describe an HTTP server using JSX,
compiled into one Fetch-API `(Request) => Response` dispatcher. Single
package, Node >= 26, `node --test` via `scripts/run-tests.mjs` (`npm test`),
builds to `dist/` via `tsc` (`npm run build`). Most changes touch the
four-stage pipeline (`src/build.ts` -> `resolve.ts` -> `layout.ts` ->
`compile.ts`), a primitive's own file trio (`types.ts`/`components.ts`/
`jsx-runtime.ts`), or an adapter under `adapters/`.

`CLAUDE.md` in this directory is a symlink to this file.

## The verification loop (before every push)

1. `npm run build` — `tsc -p tsconfig.json`; compiles `src/`, `adapters/`,
   `test/`, and `examples/**/*.{ts,tsx}` together (examples are typechecked,
   not just src).
2. `npm test` — `pretest` reruns the build first, then
   `node --test scripts/run-tests.mjs`. No suite here is allowed to SKIP.
   For a change to the CLI, also run `bun scripts/check-cli-runtime.mjs` and
   `deno run -A scripts/check-cli-runtime.mjs` (CI does): the suite runs
   under Node only.
3. `npm pack --dry-run` — read the file list, not just the exit code.
4. A genuinely fresh clone:
   `git clone . /tmp/servable-verifyN && cd $_ && npm ci && npm run build && npm test`.
   This is the only way to catch "works on my checked-out tree" bugs
   (missing `files` entries, undeclared deps — `@johnhenry/fileable` is an
   optional peer dependency here; a fresh install without it must still
   pass the suites that don't exercise mounting).
5. Run an example after building: `npm run build && node dist/examples/01-hello-world/server.js`,
   then hit it with `curl` per that example's own header comment.
   For CLI changes, run `examples/09-serve-cli` through `dist/src/cli.js`
   (its header comment has the commands, including the `--permission` one).
6. Commit, push, close the issue with a comment naming the commit SHA.

CI (`.github/workflows/ci.yml`) runs build then test in that order; match it
locally.

## Repo-specific gotchas

- **`@johnhenry/fileable` is an optional peer dependency, lazily
  imported; `leserve` is a regular dependency but only the Node adapter and
  the CLI load it.** Mounting-support code (`from={fileableTree}`) must not
  statically `import` fileable at module top-level, and nothing reachable
  from the main entry (`src/index.ts`) may import leserve, `adapters/node`
  or `src/serve-cli.ts` — a routing-only consumer should never pay for
  either.
- **The CLI's `--json` stdout is a contract.** Event names, fields, error
  codes and exit codes are documented in README "Command line" and consumed
  by Sitefile Desktop. Adding a field or event is fine; removing or
  retyping one means bumping `SCHEMA_VERSION` in `src/serve-cli.ts`.
  `src/serve-cli.ts` is also public API, `@johnhenry/servable/cli` (#17):
  hostable's bin is built on it through `RunHooks` (label, usage, reload
  parameter, 500 text, compile hint, `requestError`, `errorCodes`,
  `renderers`). A new hook must default to today's behaviour; renaming or
  removing an export or hook is a breaking change for hostable.
- **The governing rule is the actual design constraint, not just prose:
  functions are always props, children are always a static value or nested
  primitives.** A new primitive whose "content" is a function belongs as a
  `handler`/`middleware`-shaped prop, never as JSX children — getting this
  backwards is exactly the shape of every rejected addition in the
  README's "Rejected additions" list.
- **New primitives are Layout-stage, almost always.** `Host` moved down
  from `hostable`'s own pre-Build rewrite into servable's Layout stage
  specifically because anything that runs *before* other stages finish
  expanding the tree (a mounted fileable tree, `Group from="glob"`,
  a promise-valued `path`) is invisible to an earlier-stage rewrite. See
  README's "Adding a new primitive" for the full worked example before
  adding another stage-ordering-sensitive primitive.
- **`URLPattern` needs the polyfill on older Node.** Not a global in Node
  18/20/22; `urlpattern-polyfill` is a real dependency, with the native
  global preferred when present. Don't assume `URLPattern` is always native
  in a test or example.

## Definition of done

A change is done when all of the following hold, not just when tests pass:

- A regression test exists for any bug fixed.
- Anything the feature does **not** do is stated in the README's
  "Non-goals" or the relevant section, not only in an issue comment.
- `CHANGELOG.md` has an entry citing the commit/PR.
- A new primitive follows README's "Adding a new primitive" checklist
  (`types.ts` union entry, `components.ts` factory, `jsx-runtime.ts`
  `RESERVED_TAGS` entry, the real Layout-stage logic) and, if it changes the
  "rejected additions" reasoning, that list is updated too.

## Non-goals

See README's "Non-goals": not a full HTTP server implementation, no
ORM/templating/sessions, no hot-reload, no plugin/middleware-registry
system beyond JSX composition, no built-in proxy or per-route timeout.
(`servable serve --watch` re-imports on change; that isn't HMR.)

## Releases

`main` is the release branch. Bump `version` in `package.json` and add the
`CHANGELOG.md` entry in a PR; merging it releases.
`.github/workflows/publish.yml` runs on every push to `main` (and manually via
`workflow_dispatch`): it gates on `npm test`, then publishes if that version is
not on npm yet, and does nothing otherwise. After publishing, the workflow
creates the `v<version>` tag and the GitHub Release itself; do not push a tag
or run `gh release create` by hand -- nothing listens for either.
