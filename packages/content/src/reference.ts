/**
 * Pure derivations over the sync artifacts.
 *
 * These live here rather than in the app because they are transformations — grouping,
 * formatting, summarising — and `apps/docs` is routing and composition only. They are also
 * exactly the code most worth testing: a wrong duration or a mis-grouped endpoint is a
 * reference page that lies quietly.
 */

/** A Go duration as written in a struct tag: `3600s`, `168h`, `2160h`, `600s`. */
export interface Duration {
  readonly raw: string;
  readonly seconds: number;
  /** Human reading, e.g. `1 hour`, `7 days`, `90 days`. Null when it adds nothing. */
  readonly human: string | null;
}

const UNITS: Record<string, number> = { ns: 1e-9, us: 1e-6, ms: 1e-3, s: 1, m: 60, h: 3600 };

/**
 * Parse a Go duration and describe it in units a person plans around.
 *
 * `2160h` is a correct default and a useless one to read: nobody budgets an API token in
 * hours. It is 90 days, and the reference page should say so beside the literal value
 * rather than instead of it.
 */
export function parseDuration(raw: string): Duration | null {
  const parts = [...raw.matchAll(/(\d+(?:\.\d+)?)(ns|us|ms|s|m|h)/g)];
  if (parts.length === 0) return null;

  let seconds = 0;
  for (const part of parts) seconds += Number(part[1]) * (UNITS[part[2] ?? "s"] ?? 0);

  return { raw, seconds, human: humaniseSeconds(seconds, raw) };
}

function humaniseSeconds(seconds: number, raw: string): string | null {
  const plural = (n: number, unit: string): string =>
    `${String(n)} ${unit}${n === 1 ? "" : "s"}`;

  if (seconds >= 86_400 && seconds % 86_400 === 0) return plural(seconds / 86_400, "day");
  if (seconds >= 3600 && seconds % 3600 === 0) return plural(seconds / 3600, "hour");
  if (seconds >= 60 && seconds % 60 === 0) return plural(seconds / 60, "minute");
  // Below a minute the literal already reads as seconds; repeating it is noise.
  return raw.endsWith("s") && seconds < 60 ? null : plural(Math.round(seconds), "second");
}

/**
 * The subsystem a metric belongs to, from its name.
 *
 * `osctf_plugin_call_duration_seconds` is a plugin metric; `osctf_ws_connections` is a
 * WebSocket one. Grouping by that prefix is what turns a flat list of thirty-eight into
 * something an operator can scan for the part that is misbehaving.
 */
export function metricSubsystem(name: string): string {
  const rest = name.replace(/^osctf_/, "");
  const first = rest.split("_")[0] ?? "";
  const KNOWN: Record<string, string> = {
    http: "HTTP",
    ws: "WebSocket",
    plugin: "Plugins",
    instance: "Instances",
    instances: "Instances",
    team: "Instances",
    scoreboard: "Scoreboard",
    submissions: "Submissions",
    flag: "Submissions",
    ratelimit: "Rate limiting",
    ratelimiter: "Rate limiting",
    reconcile: "Reconciliation",
    reap: "Reconciliation",
    expiry: "Reconciliation",
    unadopted: "Reconciliation",
  };
  return KNOWN[first] ?? "Other";
}

/** Group items, preserving the order groups are first seen. */
export function groupBy<T>(items: readonly T[], key: (item: T) => string): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    const list = groups.get(k);
    if (list) list.push(item);
    else groups.set(k, [item]);
  }
  return [...groups];
}

/**
 * The configuration group a variable belongs to.
 *
 * Sixty variables in one flat table is a table nobody reads to the end of. These names are
 * the operator's own vocabulary — "the instance settings", "the plugin settings" — rather
 * than the Go struct's field order.
 */
export function configGroup(name: string): string {
  const rest = name.replace(/^OSCTF_/, "");
  const RULES: [RegExp, string][] = [
    [/^(BASE_URL|PUBLIC_HOST|HTTP_ADDR|CORS|TRUST_PROXY)/, "Origin and networking"],
    [/^(DATABASE|REDIS|S3)/, "Datastores"],
    [/^(ADMIN|SESSION|REGISTRATION|AUTH|REGISTER_IP|LOGIN_IP|PASSWORD_HASH)/, "Accounts and auth"],
    [/^(TEAM_MAX|MAX_ATTACHMENT)/, "Limits"],
    [/^(PORT_RANGE|INSTANCE|TEAM_INSTANCE|FLAG_PREFIX|DOCKER|ALLOW_UNISOLATED)/, "Instances"],
    [/^(SEED_EXAMPLES|EXAMPLES_DIR)/, "Seeding"],
    [/^WS_/, "Live scoreboard"],
    [/^(PLUGIN|PLUGINS|RUNTIME_DIR)/, "Plugins"],
    [/^TOKEN_/, "API tokens"],
    [/^(LOG_|V0_SUNSET)/, "Operations"],
  ];
  return RULES.find(([re]) => re.test(rest))?.[1] ?? "Other";
}

/**
 * A one-line summary of what a variable will accept.
 *
 * Built from the validation messages `finalize()` already writes for an operator reading a
 * failed boot — which makes them the right words for a constraint column, since they
 * already say the range and often why.
 */
export function constraintSummary(constraints: readonly string[], name: string): string {
  if (constraints.length === 0) return "";
  return constraints
    .map((c) =>
      c
        // "OSCTF_X must be >= 1" reads better as "must be >= 1" in a column headed by X.
        .replace(new RegExp(`^${name}\\s+`), "")
        .replace(/^OSCTF_[A-Z0-9_/]+\s+/, "")
        .trim(),
    )
    .join(" · ");
}

/** Order operations the way somebody reads an API: by path, then by a sensible method order. */
const METHOD_ORDER = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS", "TRACE"];

export function compareOperations(
  a: { path: string; method: string },
  b: { path: string; method: string },
): number {
  return (
    a.path.localeCompare(b.path) ||
    METHOD_ORDER.indexOf(a.method) - METHOD_ORDER.indexOf(b.method)
  );
}

/** A stable, URL-safe anchor for one operation, e.g. `post-api-v1-challenges-slug-submit`. */
export function operationSlug(method: string, path: string): string {
  return `${method}-${path}`
    .toLowerCase()
    .replace(/[{}]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
