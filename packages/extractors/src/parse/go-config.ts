/**
 * Parses `internal/config/config.go` into a typed list of environment variables.
 *
 * The platform declares its configuration as one struct with `env:` tags and doc
 * comments, and validates cross-field rules in `finalize()` by appending a message per
 * problem. Both halves are extracted here: the tags give name, type and default; the
 * `finalize()` messages give the constraints, attached to every variable they mention.
 *
 * Transcribing this by hand is exactly the failure the site exists to avoid — the
 * struct carries around sixty variables, several of whose doc comments are the only
 * place a real operational hazard is written down.
 */

export interface ConfigVariable {
  /** Environment variable name, e.g. `OSCTF_INSTANCE_TTL`. */
  readonly name: string;
  /** Go field name, for cross-referencing the source. */
  readonly field: string;
  /** Go type as written: `string`, `bool`, `int`, `time.Duration`, `time.Time`. */
  readonly type: string;
  /** `envDefault:` value, or null when the tag declares none. */
  readonly default: string | null;
  /** True when the tag carries `,required` — the platform refuses to boot without it. */
  readonly required: boolean;
  /** The field's doc comment and/or trailing comment, joined and cleaned. */
  readonly doc: string;
  /** Validation messages from `finalize()` that name this variable. */
  readonly constraints: readonly string[];
  /** 1-indexed line of the field declaration, for a deep link into the source. */
  readonly line: number;
}

const TAG = /`([^`]*)`/;
const ENV_TAG = /env:"([A-Z0-9_]+)((?:,[a-zA-Z]+)*)"/;
const DEFAULT_TAG = /envDefault:"([^"]*)"/;
/** `Name Type `tag`` — the one shape the config struct uses. */
const FIELD = /^\s*([A-Z]\w*)\s+([\w.[\]*]+)\s+`/;

/** Strip a leading `//` and one space, preserving intentional indentation after that. */
const stripComment = (line: string): string => line.replace(/^\s*\/\/ ?/, "").trimEnd();

/**
 * Collapse a doc comment into prose. Go comments wrap at ~95 columns, so a naive join
 * produces ragged sentences; a blank comment line is a paragraph break and is preserved.
 */
function joinDoc(lines: readonly string[]): string {
  const paragraphs: string[][] = [[]];
  for (const line of lines) {
    if (line.trim() === "") paragraphs.push([]);
    else paragraphs[paragraphs.length - 1]?.push(line.trim());
  }
  return paragraphs
    .map((p) => p.join(" ").trim())
    .filter((p) => p.length > 0)
    .join("\n\n");
}

/**
 * Extract every `problems = append(problems, "...")` message from `finalize()`.
 *
 * The messages are written for an operator reading a failed boot, which makes them
 * exactly the right text for a constraint column — they already say what the valid
 * range is and, often, why.
 */
export function parseConstraints(source: string): string[] {
  const out: string[] = [];
  // Messages are Go string literals, sometimes concatenated across lines with `+`.
  const re = /problems\s*=\s*append\(\s*problems\s*,\s*((?:"(?:[^"\\]|\\.)*"\s*\+?\s*)+)\)/g;
  for (const match of source.matchAll(re)) {
    const literal = match[1] ?? "";
    const joined = [...literal.matchAll(/"((?:[^"\\]|\\.)*)"/g)]
      .map((m) => (m[1] ?? "").replace(/\\"/g, '"').replace(/\\n/g, " "))
      .join("");
    const cleaned = joined.replace(/\s+/g, " ").trim();
    if (cleaned.length > 0) out.push(cleaned);
  }
  return out;
}

export function parseConfigStruct(source: string): ConfigVariable[] {
  const lines = source.split("\n");
  const constraints = parseConstraints(source);

  const variables: ConfigVariable[] = [];
  let pending: string[] = [];

  for (const [index, line] of lines.entries()) {

    // Accumulate a doc comment; a non-comment, non-field line discards it.
    if (/^\s*\/\//.test(line)) {
      pending.push(stripComment(line));
      continue;
    }

    const field = FIELD.exec(line);
    if (!field) {
      if (line.trim() !== "") pending = [];
      continue;
    }

    const tag = TAG.exec(line);
    const env = tag ? ENV_TAG.exec(tag[1] ?? "") : null;
    if (!env) {
      pending = [];
      continue;
    }

    const name = env[1] ?? "";
    const flags = (env[2] ?? "").split(",").filter(Boolean);
    const defaultMatch = tag ? DEFAULT_TAG.exec(tag[1] ?? "") : null;

    // A trailing `// ...` after the tag is a one-line note; it belongs with the doc.
    const trailing = /`\s*\/\/\s*(.+)$/.exec(line)?.[1]?.trim();
    const doc = joinDoc([...pending, ...(trailing ? ["", trailing] : [])]);

    variables.push({
      name,
      field: field[1] ?? "",
      type: field[2] ?? "",
      default: defaultMatch ? (defaultMatch[1] ?? "") : null,
      required: flags.includes("required"),
      doc,
      constraints: constraints.filter((c) => c.includes(name)),
      line: index + 1,
    });
    pending = [];
  }

  return variables;
}

/**
 * Parses `.env.example`. Blank lines and comments are skipped; a `KEY=` with no value
 * is a real declaration with an empty default, not an absence.
 */
export function parseDotenv(source: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const raw of source.split("\n")) {
    const line = raw.trim();
    if (line === "" || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    out.set(line.slice(0, eq).trim(), line.slice(eq + 1).trim());
  }
  return out;
}
