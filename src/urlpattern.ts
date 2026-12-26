/**
 * URLPattern isn't a global in Node 18/20/22 (fileable's own supported
 * matrix) -- ship `urlpattern-polyfill` as a real dependency so `path`
 * string compilation works identically everywhere, but prefer a native
 * global when one exists (Deno/Bun/Cloudflare Workers/newer Node don't need
 * the polyfill). Never require the consumer to add the polyfill themselves.
 */
import { URLPattern as URLPatternPolyfill } from "urlpattern-polyfill";

/** What a pattern can be built from or matched against, part by part. */
export interface URLPatternParts {
  baseURL?: string;
  protocol?: string;
  username?: string;
  password?: string;
  hostname?: string;
  port?: string;
  pathname?: string;
  search?: string;
  hash?: string;
}

/** One matched part: the text that was tested and its named/numbered groups. */
export interface URLPatternPartMatch {
  input: string;
  groups: { [key: string]: string | undefined };
}

/** What `exec()` returns on a match. */
export interface URLPatternMatch {
  inputs: (string | URLPatternParts)[];
  protocol: URLPatternPartMatch;
  username: URLPatternPartMatch;
  password: URLPatternPartMatch;
  hostname: URLPatternPartMatch;
  port: URLPatternPartMatch;
  pathname: URLPatternPartMatch;
  search: URLPatternPartMatch;
  hash: URLPatternPartMatch;
}

/**
 * The type of whatever URLPatternImpl actually resolves to at runtime
 * (native or polyfilled) -- used everywhere `path` is typed.
 *
 * Written out here on purpose. The emitted declarations must not import
 * `urlpattern-polyfill`: its types declare a *global* `URLPattern`, which
 * clashes with the one `@types/node` 26 declares (TS2300 for every consumer
 * without `skipLibCheck`). Only what all of the DOM's, Node's and the
 * polyfill's `URLPattern` have in common is listed, so each of them fits.
 */
export interface URLPatternInstance {
  readonly protocol: string;
  readonly username: string;
  readonly password: string;
  readonly hostname: string;
  readonly port: string;
  readonly pathname: string;
  readonly search: string;
  readonly hash: string;
  test(input?: string | URLPatternParts, baseURL?: string): boolean;
  exec(input?: string | URLPatternParts, baseURL?: string): URLPatternMatch | null;
}

export type URLPatternCtor = new (init?: string | URLPatternParts, baseURL?: string) => URLPatternInstance;

const NativeURLPattern = (globalThis as { URLPattern?: unknown }).URLPattern as URLPatternCtor | undefined;

export const URLPatternImpl: URLPatternCtor = NativeURLPattern ?? URLPatternPolyfill;

/**
 * Compiles a `path` string (or passes through an already-constructed
 * URLPattern unchanged) into one. `hostname`, when given, is a `<Host>`
 * scope's own hostname-pattern-syntax value (an exact hostname, or a
 * URLPattern hostname pattern like `"*.example.com"`) -- baked directly
 * into the same URLPattern instance's `hostname` component, so a single
 * `pattern.exec(req.url)` (the dispatch loop's own matching, unchanged)
 * naturally checks both hostname and pathname together, and naturally
 * `continue`s to the next candidate route when only one of the two
 * matches (see layout.ts's `WalkCtx.hostname`/compile.ts's dispatch loop).
 * Omitted (undefined): match any origin, same as before `<Host>` existed
 * -- a relative "/users/:id" pattern works the same whether the incoming
 * Request's URL is "http://localhost/users/1" or "https://example.com/users/1".
 */
export function compilePath(path: string | URLPatternInstance, hostname?: string): URLPatternInstance {
  if (typeof path !== "string") return path;
  return hostname === undefined ? new URLPatternImpl({ pathname: path }) : new URLPatternImpl({ hostname, pathname: path });
}
