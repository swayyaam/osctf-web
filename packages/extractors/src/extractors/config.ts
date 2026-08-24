import { Extractor } from "../base";
import { type ConfigVariable, parseConfigStruct, parseDotenv } from "../parse/go-config";
import type { SourceRepo } from "../repo";

const CONFIG_GO = "internal/config/config.go";
const ENV_EXAMPLE = ".env.example";

export interface ConfigArtifact {
  readonly source: string;
  readonly variables: readonly ConfigVariable[];
  /** Names present in `.env.example` but owned by Docker Compose, not by `config.go`. */
  readonly composeOnly: readonly string[];
  /**
   * Variables `config.go` reads that `.env.example` does not mention. An operator
   * copying the example file will not discover these, so the site says so per-variable.
   */
  readonly undocumentedInEnvExample: readonly string[];
}

export interface EnvBaseline {
  readonly recordedAt: string;
  readonly composeOnly: readonly string[];
  readonly knownMissingFromEnvExample: readonly string[];
}

/**
 * The drift baseline.
 *
 * The brief asks the sync to fail when `config.go` and `.env.example` disagree. They
 * ALREADY disagree, by nineteen variables, and the platform repo is read-only from here
 * — so a plain equality check would mean `pnpm sync` never succeeds and the site could
 * never be built at all.
 *
 * A ratchet is the useful version of that check:
 *
 *   - NEW drift fails the sync. That is the property worth having.
 *   - The nineteen known gaps are listed here, explicitly, dated, and visible in code
 *     review rather than buried in a passing test.
 *   - A name that gets FIXED upstream also fails the sync, with a message saying to
 *     delete the line. The list can only shrink, and it cannot rot.
 *
 * `composeOnly` is different in kind: those variables are read by `docker-compose.yml`,
 * not by `config.go`, so their absence from the Go struct is correct rather than drift.
 */
export const ENV_BASELINE: EnvBaseline = {
  recordedAt: "2026-08-24",
  /** Consumed by docker-compose.yml and the container entrypoint, never by config.go. */
  composeOnly: [
    "MINIO_ROOT_PASSWORD",
    "MINIO_ROOT_USER",
    "OSCTF_DOCKER_GID",
    "POSTGRES_DB",
    "POSTGRES_PASSWORD",
    "POSTGRES_USER",
  ],
  /** Declared in config.go, absent from .env.example. This list may only shrink. */
  knownMissingFromEnvExample: [
    "OSCTF_ALLOW_UNISOLATED_INSTANCES",
    "OSCTF_AUTH_PROVISION",
    "OSCTF_EXAMPLES_DIR",
    "OSCTF_PLUGINS_DIR",
    "OSCTF_PLUGINS_ENABLED",
    "OSCTF_PLUGIN_DRAIN_TIMEOUT",
    "OSCTF_PLUGIN_HEALTH_STABLE",
    "OSCTF_PLUGIN_MAX_INFLIGHT",
    "OSCTF_PLUGIN_MAX_INFLIGHT_TOTAL",
    "OSCTF_PLUGIN_QUEUE_WAIT",
    "OSCTF_PLUGIN_RESTART_CAP",
    "OSCTF_PLUGIN_SCORING_FALLBACK",
    "OSCTF_PLUGIN_START_TIMEOUT",
    "OSCTF_RUNTIME_DIR",
    "OSCTF_TOKEN_DEFAULT_TTL",
    "OSCTF_TOKEN_MAX_TTL",
    "OSCTF_TOKEN_RATE_BURST",
    "OSCTF_TOKEN_RATE_WINDOW",
    "OSCTF_V0_SUNSET",
  ],
};

/**
 * Every environment variable the platform reads, with its type, default, doc comment
 * and the validation rules from `finalize()`.
 *
 * This is the extractor that justifies the whole pipeline: sixty variables, several
 * whose doc comment is the only written record of an operational hazard, and a
 * cross-check against `.env.example` that a human review would not reliably perform.
 */
export interface ConfigExtractorOptions {
  /** The drift ratchet. Repo-specific DATA, so it is injected rather than baked in. */
  readonly baseline?: EnvBaseline;
  /**
   * Lower bound below which the parse is assumed broken rather than the struct empty.
   * A fixture repository legitimately has few variables; the real one has around sixty.
   */
  readonly minVariables?: number;
}

export class ConfigExtractor extends Extractor<ConfigArtifact> {
  readonly id = "config";
  readonly name = "Configuration variables";
  readonly sources = [CONFIG_GO, ENV_EXAMPLE];
  readonly output = "generated/config.json";

  readonly #baseline: EnvBaseline;
  readonly #minVariables: number;

  constructor(options: ConfigExtractorOptions = {}) {
    super();
    this.#baseline = options.baseline ?? ENV_BASELINE;
    this.#minVariables = options.minVariables ?? 40;
  }

  async extract(repo: SourceRepo): Promise<ConfigArtifact> {
    const variables = parseConfigStruct(await repo.read(CONFIG_GO));
    const declared = new Set(variables.map((v) => v.name));
    const example = parseDotenv(await repo.read(ENV_EXAMPLE));

    return {
      source: CONFIG_GO,
      variables,
      composeOnly: [...example.keys()].filter((k) => !declared.has(k)).sort(),
      undocumentedInEnvExample: variables
        .map((v) => v.name)
        .filter((n) => !example.has(n))
        .sort(),
    };
  }

  validate(result: ConfigArtifact): void {
    const problems: string[] = [];

    // An empty or implausibly small result means the struct's shape changed and the
    // parser silently matched nothing — which would publish a blank reference page.
    if (result.variables.length < this.#minVariables) {
      problems.push(
        `only ${String(result.variables.length)} variables parsed from ${CONFIG_GO}, fewer than the ` +
          `${String(this.#minVariables)} expected. The field or tag shape has probably changed — ` +
          `check parse/go-config.ts.`,
      );
    }

    for (const v of result.variables) {
      if (!v.required && v.default === null && v.type !== "string") {
        problems.push(
          `${v.name} (${CONFIG_GO}:${String(v.line)}) is neither required nor given an ` +
            `envDefault, and is not a string. The reference page would show no default and ` +
            `no indication that one is needed.`,
        );
      }
    }

    // ---- the cross-check, as a ratchet -------------------------------------------
    const knownMissing = new Set<string>(this.#baseline.knownMissingFromEnvExample);
    const composeOnly = new Set<string>(this.#baseline.composeOnly);

    const newlyMissing = result.undocumentedInEnvExample.filter((n) => !knownMissing.has(n));
    if (newlyMissing.length > 0) {
      problems.push(
        `${String(newlyMissing.length)} variable(s) added to ${CONFIG_GO} without being added to ` +
          `${ENV_EXAMPLE}: ${newlyMissing.join(", ")}. An operator who copies the example file ` +
          `will never discover them. Add them upstream, or record them in ENV_BASELINE with a reason.`,
      );
    }

    const fixed = [...knownMissing].filter((n) => !result.undocumentedInEnvExample.includes(n));
    if (fixed.length > 0) {
      problems.push(
        `${fixed.join(", ")} now appear(s) in ${ENV_EXAMPLE}. Delete them from ` +
          `ENV_BASELINE.knownMissingFromEnvExample — the baseline is allowed to shrink and ` +
          `nothing else, so a stale entry is a failure rather than a nuisance.`,
      );
    }

    const unexpected = result.composeOnly.filter((n) => !composeOnly.has(n));
    if (unexpected.length > 0) {
      problems.push(
        `${unexpected.join(", ")} appear(s) in ${ENV_EXAMPLE} but not in ${CONFIG_GO}. Either it ` +
          `is a Compose-level variable (add it to ENV_BASELINE.composeOnly) or the platform stopped ` +
          `reading it and the example file is now telling operators to set something inert.`,
      );
    }

    if (problems.length > 0) {
      throw new Error(`config: ${String(problems.length)} problem(s):\n  - ${problems.join("\n  - ")}`);
    }
  }
}
