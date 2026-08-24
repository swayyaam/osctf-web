import { Extractor } from "../base";
import {
  type ReplayResult,
  type SqlTable,
  betweenRange,
  enumValues,
  replayMigrations,
} from "../parse/sql-replay";
import type { SourceRepo } from "../repo";

const MIGRATIONS = "internal/db/migrations/*.sql";

export interface SchemaEnum {
  readonly table: string;
  readonly column: string;
  readonly values: readonly string[];
  readonly since: string;
}

export interface SchemaRange {
  readonly table: string;
  readonly column: string;
  readonly min: number;
  readonly max: number;
  readonly default: string | null;
  readonly since: string;
}

export interface SchemaCheck {
  readonly table: string;
  readonly name: string;
  readonly definition: string;
  readonly since: string;
}

export interface SchemaArtifact {
  readonly sources: readonly string[];
  readonly tables: readonly SqlTable[];
  /** Columns whose CHECK is a simple `IN (...)` membership test. */
  readonly enums: readonly SchemaEnum[];
  /** Columns whose CHECK is a `BETWEEN lo AND hi` range. */
  readonly ranges: readonly SchemaRange[];
  /** Every remaining live CHECK, including the cross-field ones. */
  readonly checks: readonly SchemaCheck[];
  /**
   * Columns that carry no CHECK because their valid set is a RUNTIME registry a plugin
   * can extend. Recording the absence is the point — an earlier migration did constrain
   * these, and a reader who remembers that needs to be told it was deliberately removed.
   */
  readonly runtimeValidated: readonly { table: string; column: string; note: string }[];
}

/**
 * Columns whose constraint was deliberately dropped in favour of a runtime registry.
 * Keyed by `table.column`; the note is why, taken from the migration's own comment.
 */
const RUNTIME_VALIDATED: Record<string, string> = {
  "challenges.type":
    "The set of valid challenge types is the runtime plugin registry, not a fixed list. " +
    "0005 declines to add a CHECK for exactly this reason.",
  "challenges.scoring":
    "0007 drops challenges_scoring_check so a scoring plugin can register a new mode. " +
    "Validation happens at write time against the live registry instead.",
};

export interface SchemaExtractorOptions {
  /** Below this, the CREATE TABLE parse is assumed broken rather than the repo empty. */
  readonly minTables?: number;
  /**
   * Ranges the site turns into operational numbers. Their absence is a failure because
   * the sizing page would otherwise invent a limit an operator plans hardware around.
   */
  readonly requiredRanges?: readonly (readonly [table: string, column: string])[];
}

/**
 * The database schema as a freshly-migrated database actually has it.
 *
 * See `parse/sql-replay.ts` for why this replays migrations rather than grepping them:
 * two of the constraints a grep reports do not exist, and one of them would understate
 * the usable host-port range by a factor of nearly three on the sizing page.
 */
export class SchemaExtractor extends Extractor<SchemaArtifact> {
  readonly id = "schema";
  readonly name = "Database schema, enums and constraints";
  readonly sources = [MIGRATIONS];
  readonly output = "generated/schema.json";

  readonly #minTables: number;
  readonly #requiredRanges: readonly (readonly [string, string])[];

  constructor(options: SchemaExtractorOptions = {}) {
    super();
    this.#minTables = options.minTables ?? 8;
    this.#requiredRanges = options.requiredRanges ?? [
      ["instances", "host_port"],
      ["challenges", "mem_limit_mb"],
      ["challenges", "cpu_millis"],
    ];
  }

  async extract(repo: SourceRepo): Promise<SchemaArtifact> {
    const paths = await repo.glob(MIGRATIONS);
    const files = await Promise.all(
      paths.map(async (path) => ({ path, sql: await repo.read(path) })),
    );
    const replay: ReplayResult = replayMigrations(files);

    const enums: SchemaEnum[] = [];
    const ranges: SchemaRange[] = [];
    const checks: SchemaCheck[] = [];
    const runtimeValidated: { table: string; column: string; note: string }[] = [];

    for (const table of replay.tables) {
      for (const column of table.columns) {
        const key = `${table.name}.${column.name}`;
        const note = RUNTIME_VALIDATED[key];
        if (note !== undefined && column.check === null) {
          runtimeValidated.push({ table: table.name, column: column.name, note });
        }
        if (column.check === null) continue;

        const values = enumValues(column.check);
        if (values) {
          enums.push({
            table: table.name,
            column: column.name,
            values,
            since: column.since,
          });
          continue;
        }
        const range = betweenRange(column.check);
        if (range) {
          ranges.push({
            table: table.name,
            column: column.name,
            ...range,
            default: column.default,
            since: column.since,
          });
          continue;
        }
        checks.push({
          table: table.name,
          name: `${table.name}_${column.name}_check`,
          definition: column.check,
          since: column.since,
        });
      }

      for (const constraint of table.constraints) {
        if (constraint.kind !== "check") continue;
        const body = /^CHECK\s*\((.*)\)$/is.exec(constraint.definition)?.[1] ?? constraint.definition;
        const range = betweenRange(body);
        if (range) {
          ranges.push({
            table: table.name,
            column: /^\s*([a-z_]\w*)/i.exec(body)?.[1] ?? constraint.name,
            ...range,
            default: null,
            since: constraint.since,
          });
          continue;
        }
        checks.push({
          table: table.name,
          name: constraint.name,
          definition: body.replace(/\s+/g, " ").trim(),
          since: constraint.since,
        });
      }
    }

    // `replay.unhandled` is carried through so validate() can fail on it with detail.
    return {
      sources: replay.files,
      tables: replay.tables,
      enums: enums.sort((a, b) => `${a.table}.${a.column}`.localeCompare(`${b.table}.${b.column}`)),
      ranges: ranges.sort((a, b) => `${a.table}.${a.column}`.localeCompare(`${b.table}.${b.column}`)),
      checks: checks.sort((a, b) => a.name.localeCompare(b.name)),
      runtimeValidated,
      ...(replay.unhandled.length > 0 ? { unhandled: replay.unhandled } : {}),
    };
  }

  validate(result: SchemaArtifact): void {
    const problems: string[] = [];
    const unhandled = (result as { unhandled?: { file: string; statement: string }[] }).unhandled;

    if (unhandled && unhandled.length > 0) {
      problems.push(
        `${String(unhandled.length)} migration statement(s) the replay does not understand. ` +
          `A schema page built from a half-understood migration is worse than a failed build:\n` +
          unhandled
            .map((u) => `      ${u.file}: ${u.statement.slice(0, 120)}`)
            .join("\n"),
      );
    }
    if (result.tables.length < this.#minTables) {
      problems.push(
        `only ${String(result.tables.length)} tables replayed, fewer than the ` +
          `${String(this.#minTables)} expected. The CREATE TABLE parse has probably stopped matching.`,
      );
    }
    if (result.enums.length === 0) {
      problems.push("no enum columns found — challenges alone declares five.");
    }

    for (const [table, column] of this.#requiredRanges) {
      const hasRange = result.ranges.some((r) => r.table === table && r.column === column);
      const hasCheck = result.checks.some((c) => c.table === table && c.definition.includes(column));
      if (!hasRange && !hasCheck) {
        problems.push(
          `${table}.${column} has no constraint. The site turns it into a number an operator ` +
            `plans hardware around, so publishing without it would invent a limit.`,
        );
      }
    }

    if (problems.length > 0) {
      throw new Error(`schema: ${String(problems.length)} problem(s):\n  - ${problems.join("\n  - ")}`);
    }
  }
}
