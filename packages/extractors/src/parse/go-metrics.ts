/**
 * Extracts Prometheus metric declarations from Go source.
 *
 * Matching only real `prometheus.NewXxx(prometheus.YyyOpts{...})` declarations, rather
 * than every `"osctf_*"` string in the tree, matters: a naive grep for the prefix also
 * catches session and login-state COOKIE names and a couple of `osctf_pat_` test token
 * fixtures, and reports them to an operator as metrics to scrape. Those false positives
 * are the difference between a count of 42 and the 38 metrics that actually exist.
 */

export interface GoMetric {
  /** The exported metric name, e.g. `osctf_ws_connections`. */
  readonly name: string;
  /** `Counter`, `Gauge`, `Histogram`, `Summary`. */
  readonly kind: string;
  /** True for the `*Vec` variants, which carry labels. */
  readonly vector: boolean;
  /** Label names, in declaration order. Empty for a non-vector metric. */
  readonly labels: readonly string[];
  /** The `Help:` string — already written for an operator, so it is the description. */
  readonly help: string;
  /** The Go variable it is bound to. */
  readonly variable: string;
  /** Repo-relative file it is declared in. */
  readonly file: string;
  readonly line: number;
}

const DECLARATION =
  /(\w+)\s*=\s*(?:promauto\.)?prometheus\.New(Counter|Gauge|Histogram|Summary)(Vec)?\(\s*prometheus\.\w+Opts\{/g;

/** Read a Go string literal, handling escapes. */
function goString(source: string, key: string, from: number, to: number): string {
  const slice = source.slice(from, to);
  const m = new RegExp(`${key}:\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(slice);
  if (!m) return "";
  return (m[1] ?? "").replace(/\\"/g, '"').replace(/\\n/g, " ").replace(/\\t/g, " ");
}

/** Find the index just past the balanced `{` opened at `open`. */
function matchBrace(source: string, open: number): number {
  let depth = 0;
  let inString = false;
  for (let i = open; i < source.length; i += 1) {
    const c = source[i];
    if (inString) {
      if (c === "\\") i += 1;
      else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') inString = true;
    else if (c === "{") depth += 1;
    else if (c === "}") {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return source.length;
}

export function parseGoMetrics(file: string, source: string): GoMetric[] {
  const out: GoMetric[] = [];
  for (const match of source.matchAll(DECLARATION)) {
    const start = match.index;
    const braceOpen = start + match[0].length - 1;
    const braceClose = matchBrace(source, braceOpen);

    const name = goString(source, "Name", braceOpen, braceClose);
    if (name === "") continue;

    // Labels are the `[]string{...}` argument that follows the closing brace.
    const after = source.slice(braceClose, braceClose + 400);
    const labelBlock = /^\s*\}\s*,\s*\[\]string\{([^}]*)\}/.exec(after);
    const labels = labelBlock
      ? [...(labelBlock[1] ?? "").matchAll(/"([^"]*)"/g)].map((m) => m[1] ?? "")
      : [];

    out.push({
      name,
      kind: match[2] ?? "",
      vector: match[3] !== undefined,
      labels,
      help: goString(source, "Help", braceOpen, braceClose),
      variable: match[1] ?? "",
      file,
      line: source.slice(0, start).split("\n").length,
    });
  }
  return out;
}
