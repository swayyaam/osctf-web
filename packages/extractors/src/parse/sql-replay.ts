/**
 * Replays goose migrations to arrive at the CURRENT schema.
 *
 * Grepping the migration directory for `CHECK (...)` is the obvious approach and it is
 * wrong, in ways that matter on this repository:
 *
 *   - Everything after `-- +goose Down` is the ROLLBACK. `0002` restores the old
 *     `host_port BETWEEN 30000 AND 30999` range in its Down section; a grep reports that
 *     as live alongside the real `30000 AND 32767`, and the sizing page then tells an
 *     operator they have 1000 ports when they have 2768.
 *   - Constraints are dropped and re-added across files. `0007` DROPs
 *     `challenges_scoring_check` in its Up and only restores it in its Down, so the
 *     current schema has NO check on `scoring` — the valid set is a runtime registry
 *     that plugins extend. A grep reports a constraint that does not exist.
 *
 * So the migrations are applied in order, Up sections only, and the result is the state
 * a freshly-migrated database is actually in. Statements this replay does not
 * understand are collected rather than ignored, and the extractor fails on them: a
 * schema page built from a half-understood migration is worse than a failed build.
 */

export interface SqlColumn {
  readonly name: string;
  readonly type: string;
  readonly notNull: boolean;
  readonly default: string | null;
  /** An inline `CHECK (...)` written on the column itself. */
  readonly check: string | null;
  /** Migration file the column currently comes from. */
  readonly since: string;
}

export interface SqlConstraint {
  readonly name: string;
  readonly table: string;
  readonly kind: "check" | "unique" | "primary key" | "foreign key";
  /** The expression, normalised to one line. */
  readonly definition: string;
  readonly since: string;
}

export interface SqlTable {
  readonly name: string;
  readonly columns: SqlColumn[];
  readonly constraints: SqlConstraint[];
  readonly since: string;
}

export interface ReplayResult {
  readonly tables: SqlTable[];
  /** Statements the replay could not interpret. A non-empty list fails the sync. */
  readonly unhandled: readonly { file: string; statement: string }[];
  readonly files: readonly string[];
}

/** DDL that cannot change a column or a constraint, and is therefore safely skipped. */
const IGNORABLE =
  /^(CREATE\s+(UNIQUE\s+)?INDEX|DROP\s+INDEX|CREATE\s+EXTENSION|COMMENT\s+ON|UPDATE|INSERT|DELETE|SET|ANALYZE|GRANT|REVOKE|CREATE\s+OR\s+REPLACE\s+FUNCTION|DROP\s+FUNCTION|DROP\s+TABLE|CREATE\s+TRIGGER|DROP\s+TRIGGER|CREATE\s+TYPE|ALTER\s+TABLE\s+\S+\s+ALTER\s+COLUMN)/i;

/** Take only the Up half of a goose migration. */
export function gooseUp(source: string): string {
  const withoutDown = source.split(/^--\s*\+goose\s+Down\b/m)[0] ?? source;
  return withoutDown
    .replace(/^--\s*\+goose\s+Up\b.*$/m, "")
    .replace(/^--\s*\+goose\s+Statement(Begin|End)\b.*$/gm, "");
}

/** Split into statements, respecting string literals, dollar-quoting and parentheses. */
export function splitStatements(sql: string): string[] {
  const out: string[] = [];
  let buf = "";
  let depth = 0;
  let inString = false;
  let inLineComment = false;
  let dollarTag: string | null = null;

  for (let i = 0; i < sql.length; i += 1) {
    const c = sql[i] ?? "";
    const next2 = sql.slice(i, i + 2);

    if (inLineComment) {
      if (c === "\n") inLineComment = false;
      buf += c;
      continue;
    }
    if (dollarTag !== null) {
      buf += c;
      if (sql.startsWith(dollarTag, i)) {
        buf += sql.slice(i + 1, i + dollarTag.length);
        i += dollarTag.length - 1;
        dollarTag = null;
      }
      continue;
    }
    if (inString) {
      buf += c;
      if (c === "'") inString = false;
      continue;
    }
    if (next2 === "--") {
      inLineComment = true;
      buf += c;
      continue;
    }
    if (c === "'") {
      inString = true;
      buf += c;
      continue;
    }
    const dollar = /^\$[A-Za-z_]*\$/.exec(sql.slice(i));
    if (dollar) {
      dollarTag = dollar[0];
      buf += dollarTag;
      i += dollarTag.length - 1;
      continue;
    }
    if (c === "(") depth += 1;
    if (c === ")") depth -= 1;
    if (c === ";" && depth === 0) {
      out.push(buf);
      buf = "";
      continue;
    }
    buf += c;
  }
  if (buf.trim() !== "") out.push(buf);
  return out.map(stripSqlComments).filter((s) => s.trim() !== "");
}

function stripSqlComments(statement: string): string {
  return statement
    .split("\n")
    .map((line) => {
      let inString = false;
      for (let i = 0; i < line.length - 1; i += 1) {
        if (line[i] === "'") inString = !inString;
        if (!inString && line[i] === "-" && line[i + 1] === "-") return line.slice(0, i);
      }
      return line;
    })
    .join("\n");
}

const norm = (s: string): string => s.replace(/\s+/g, " ").trim();

/** Split a comma-separated list at parenthesis depth zero. */
function splitTopLevel(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let buf = "";
  let inString = false;
  for (const c of body) {
    if (c === "'") inString = !inString;
    if (!inString) {
      if (c === "(") depth += 1;
      if (c === ")") depth -= 1;
      if (c === "," && depth === 0) {
        parts.push(buf);
        buf = "";
        continue;
      }
    }
    buf += c;
  }
  if (buf.trim() !== "") parts.push(buf);
  return parts.map(norm).filter((p) => p !== "");
}

/** The parenthesised body of the first `(...)` group in a statement. */
function parenBody(statement: string, from: number): string | null {
  const open = statement.indexOf("(", from);
  if (open === -1) return null;
  let depth = 0;
  let inString = false;
  for (let i = open; i < statement.length; i += 1) {
    const c = statement[i];
    if (c === "'") inString = !inString;
    if (inString) continue;
    if (c === "(") depth += 1;
    if (c === ")") {
      depth -= 1;
      if (depth === 0) return statement.slice(open + 1, i);
    }
  }
  return null;
}

const CONSTRAINT_KINDS: { re: RegExp; kind: SqlConstraint["kind"] }[] = [
  { re: /^CHECK\b/i, kind: "check" },
  { re: /^UNIQUE\b/i, kind: "unique" },
  { re: /^PRIMARY\s+KEY\b/i, kind: "primary key" },
  { re: /^FOREIGN\s+KEY\b/i, kind: "foreign key" },
];

function classify(definition: string): SqlConstraint["kind"] | null {
  return CONSTRAINT_KINDS.find((c) => c.re.test(definition))?.kind ?? null;
}

class TableState {
  readonly columns = new Map<string, SqlColumn>();
  readonly constraints = new Map<string, SqlConstraint>();
  constructor(
    readonly name: string,
    readonly since: string,
  ) {}
}

/**
 * Drop a constraint by name, including the INLINE case.
 *
 * Postgres auto-names a check written on a column `<table>_<column>_check`, and later
 * migrations drop those by that generated name. `0007` does exactly this to
 * `challenges_scoring_check` — the effect is that `scoring` has no check at all in the
 * current schema, because the set of valid scoring modes is a runtime registry a plugin
 * can extend. Looking only in the named-constraint map would leave the inline check in
 * place and the site would publish a constraint the database does not have.
 */
function dropNamedConstraint(state: TableState, name: string): void {
  if (state.constraints.delete(name)) return;
  const inline = /^(.+)_([A-Za-z_]\w*)_check$/.exec(name);
  if (!inline) return;
  if (inline[1] !== state.name) return;
  const column = state.columns.get(inline[2] ?? "");
  if (column?.check != null) state.columns.set(column.name, { ...column, check: null });
}

/**
 * `0002` drops `0001`'s inline, auto-named column CHECK via a DO block that looks it up
 * by `pg_get_constraintdef(oid) LIKE '%30999%'`. Postgres names such a constraint
 * `<table>_<column>_check`, which is what this reproduces: find the inline check whose
 * text contains the pattern and remove it.
 *
 * Narrow on purpose. A DO block that is not this shape lands in `unhandled` and fails
 * the sync, because guessing what PL/pgSQL did to a schema is exactly the kind of
 * invention this pipeline exists to prevent.
 */
function tryDropByPattern(statement: string, tables: Map<string, TableState>): boolean {
  if (!/\bDO\b/i.test(statement) || !/DROP\s+CONSTRAINT/i.test(statement)) return false;
  const table = /conrelid\s*=\s*'([A-Za-z_][\w.]*)'::regclass/i.exec(statement)?.[1];
  const pattern = /pg_get_constraintdef\(oid\)\s+LIKE\s+'%([^%']+)%'/i.exec(statement)?.[1];
  if (table === undefined || pattern === undefined) return false;

  const state = tables.get(table);
  if (!state) return false;

  for (const [name, column] of state.columns) {
    if (column.check?.includes(pattern) === true) {
      state.columns.set(name, { ...column, check: null });
      return true;
    }
  }
  for (const [name, constraint] of state.constraints) {
    if (constraint.definition.includes(pattern)) {
      state.constraints.delete(name);
      return true;
    }
  }
  // The DO block was understood; it simply matched nothing (already dropped upstream).
  return true;
}

export function replayMigrations(files: readonly { path: string; sql: string }[]): ReplayResult {
  const tables = new Map<string, TableState>();
  const unhandled: { file: string; statement: string }[] = [];

  for (const file of files) {
    for (const raw of splitStatements(gooseUp(file.sql))) {
      const statement = norm(raw);
      if (statement === "") continue;

      const create = /^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([A-Za-z_][\w.]*)\s*\(/i.exec(
        statement,
      );
      if (create) {
        const name = create[1] ?? "";
        const state = new TableState(name, file.path);
        const body = parenBody(statement, create[0].length - 1);
        for (const part of splitTopLevel(body ?? "")) {
          const named = /^CONSTRAINT\s+([A-Za-z_]\w*)\s+(.+)$/i.exec(part);
          if (named) {
            const definition = named[2] ?? "";
            const kind = classify(definition);
            if (kind) {
              state.constraints.set(named[1] ?? "", {
                name: named[1] ?? "",
                table: name,
                kind,
                definition,
                since: file.path,
              });
            }
            continue;
          }
          const anonymous = classify(part);
          if (anonymous) {
            // An unnamed table-level constraint; Postgres auto-names it.
            const key = `${name}_${String(state.constraints.size)}_${anonymous.replace(/\s/g, "_")}`;
            state.constraints.set(key, {
              name: key,
              table: name,
              kind: anonymous,
              definition: part,
              since: file.path,
            });
            continue;
          }
          const column = /^([A-Za-z_]\w*)\s+(.+)$/.exec(part);
          if (!column) continue;
          const rest = column[2] ?? "";
          const checkAt = /\bCHECK\s*\(/i.exec(rest);
          const check = checkAt ? parenBody(rest, checkAt.index) : null;
          const type = /^((?:[A-Za-z_]\w*)(?:\s*\([^)]*\))?(?:\s*\[\])?(?:\s+with\s+time\s+zone)?)/i
            .exec(rest)?.[1]
            ?.trim();
          state.columns.set(column[1] ?? "", {
            name: column[1] ?? "",
            type: type ?? rest.split(" ")[0] ?? "",
            notNull: /\bNOT\s+NULL\b/i.test(rest),
            default: /\bDEFAULT\s+('(?:[^']|'')*'|[^\s,]+)/i.exec(rest)?.[1] ?? null,
            check: check === null ? null : norm(check),
            since: file.path,
          });
        }
        tables.set(name, state);
        continue;
      }

      const alter = /^ALTER\s+TABLE\s+(?:ONLY\s+)?([A-Za-z_][\w.]*)\s+(.+)$/i.exec(statement);
      if (alter) {
        const state = tables.get(alter[1] ?? "");
        if (!state) {
          unhandled.push({ file: file.path, statement });
          continue;
        }
        let understood = true;
        for (const action of splitTopLevel(alter[2] ?? "")) {
          const addConstraint = /^ADD\s+CONSTRAINT\s+([A-Za-z_]\w*)\s+(.+)$/i.exec(action);
          if (addConstraint) {
            const definition = addConstraint[2] ?? "";
            const kind = classify(definition);
            if (kind) {
              state.constraints.set(addConstraint[1] ?? "", {
                name: addConstraint[1] ?? "",
                table: state.name,
                kind,
                definition,
                since: file.path,
              });
            }
            continue;
          }
          const dropConstraint = /^DROP\s+CONSTRAINT\s+(?:IF\s+EXISTS\s+)?([A-Za-z_]\w*)/i.exec(
            action,
          );
          if (dropConstraint) {
            dropNamedConstraint(state, dropConstraint[1] ?? "");
            continue;
          }
          const addColumn = /^ADD\s+(?:COLUMN\s+)?(?:IF\s+NOT\s+EXISTS\s+)?([A-Za-z_]\w*)\s+(.+)$/i.exec(
            action,
          );
          if (addColumn) {
            const rest = addColumn[2] ?? "";
            const checkAt = /\bCHECK\s*\(/i.exec(rest);
            const check = checkAt ? parenBody(rest, checkAt.index) : null;
            state.columns.set(addColumn[1] ?? "", {
              name: addColumn[1] ?? "",
              type:
                /^((?:[A-Za-z_]\w*)(?:\s*\([^)]*\))?(?:\s*\[\])?)/.exec(rest)?.[1]?.trim() ?? rest,
              notNull: /\bNOT\s+NULL\b/i.test(rest),
              default: /\bDEFAULT\s+('(?:[^']|'')*'|[^\s,]+)/i.exec(rest)?.[1] ?? null,
              check: check === null ? null : norm(check),
              since: file.path,
            });
            continue;
          }
          const dropColumn = /^DROP\s+(?:COLUMN\s+)?(?:IF\s+EXISTS\s+)?([A-Za-z_]\w*)/i.exec(action);
          if (dropColumn) {
            state.columns.delete(dropColumn[1] ?? "");
            continue;
          }
          if (/^(RENAME|ALTER\s+COLUMN|VALIDATE\s+CONSTRAINT|SET|OWNER\s+TO)/i.test(action)) continue;
          understood = false;
        }
        if (!understood) unhandled.push({ file: file.path, statement });
        continue;
      }

      if (tryDropByPattern(statement, tables)) continue;
      if (IGNORABLE.test(statement)) continue;
      unhandled.push({ file: file.path, statement });
    }
  }

  return {
    tables: [...tables.values()]
      .map((t) => ({
        name: t.name,
        since: t.since,
        columns: [...t.columns.values()],
        constraints: [...t.constraints.values()],
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    unhandled,
    files: files.map((f) => f.path),
  };
}

/**
 * Pull the allowed values out of a `col IN ('a','b','c')` check. Returns null when the
 * expression is not a simple membership test, so a caller can render the raw expression
 * rather than a wrong enum.
 */
export function enumValues(check: string): string[] | null {
  const match = /^\s*([A-Za-z_]\w*)\s+IN\s*\(([^)]*)\)\s*$/i.exec(check);
  if (!match) return null;
  const values = [...(match[2] ?? "").matchAll(/'((?:[^']|'')*)'/g)].map((m) =>
    (m[1] ?? "").replace(/''/g, "'"),
  );
  return values.length > 0 ? values : null;
}

/** Pull `col BETWEEN lo AND hi` out of a check. */
export function betweenRange(check: string): { min: number; max: number } | null {
  const match = /BETWEEN\s+(-?\d+)\s+AND\s+(-?\d+)/i.exec(check);
  if (!match) return null;
  return { min: Number(match[1]), max: Number(match[2]) };
}
