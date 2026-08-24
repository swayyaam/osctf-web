import { Extractor } from "../base";
import { type GoMetric, parseGoMetrics } from "../parse/go-metrics";
import type { SourceRepo } from "../repo";

/**
 * Every Go file, because where metrics live is not something to assume.
 *
 * They are in fact all declared in `internal/metrics/metrics.go` today. Globbing the
 * tree anyway costs one walk and means the day someone declares a metric beside the
 * code that increments it, the monitoring page grows a row instead of quietly missing one.
 */
const GO_SOURCES = "internal/**/*.go";

export interface MetricsArtifact {
  readonly sources: readonly string[];
  readonly metrics: readonly GoMetric[];
  /** Files that turned out to declare metrics. Recorded so the CI drift guard can watch them. */
  readonly declaringFiles: readonly string[];
}

export interface MetricsExtractorOptions {
  /** Below this, the declaration pattern is assumed broken rather than the tree empty. */
  readonly minMetrics?: number;
}

/**
 * Every `osctf_*` Prometheus metric, with its type, labels and help text.
 *
 * Note the count this produces: 38. A grep for `"osctf_` across the tree returns 42
 * strings, but four of those are a session cookie name, a login-state cookie name and
 * two `osctf_pat_` token fixtures in tests. Publishing those as metrics would send an
 * operator looking for a time series that does not exist, which is why this matches
 * declarations rather than the prefix.
 */
export class MetricsExtractor extends Extractor<MetricsArtifact> {
  readonly id = "metrics";
  readonly name = "Prometheus metrics";
  readonly sources = [GO_SOURCES];
  readonly output = "generated/metrics.json";

  readonly #minMetrics: number;

  constructor(options: MetricsExtractorOptions = {}) {
    super();
    this.#minMetrics = options.minMetrics ?? 20;
  }

  async extract(repo: SourceRepo): Promise<MetricsArtifact> {
    const paths = (await repo.glob(GO_SOURCES)).filter((p) => !p.endsWith("_test.go"));

    const metrics: GoMetric[] = [];
    for (const path of paths) {
      const source = await repo.read(path);
      if (!source.includes("prometheus.New")) continue;
      metrics.push(...parseGoMetrics(path, source));
    }
    metrics.sort((a, b) => a.name.localeCompare(b.name));

    return {
      sources: [GO_SOURCES],
      metrics,
      declaringFiles: [...new Set(metrics.map((m) => m.file))].sort(),
    };
  }

  validate(result: MetricsArtifact): void {
    const problems: string[] = [];

    if (result.metrics.length < this.#minMetrics) {
      problems.push(
        `only ${String(result.metrics.length)} metrics found, fewer than the ` +
          `${String(this.#minMetrics)} expected. The declaration pattern in parse/go-metrics.ts ` +
          `has probably stopped matching.`,
      );
    }

    const names = result.metrics.map((m) => m.name);
    const duplicates = names.filter((n, i) => names.indexOf(n) !== i);
    if (duplicates.length > 0) {
      problems.push(
        `duplicate metric name(s): ${[...new Set(duplicates)].join(", ")}. Prometheus would ` +
          `refuse to register these, so the platform would not start.`,
      );
    }

    const misnamed = result.metrics.filter((m) => !m.name.startsWith("osctf_"));
    if (misnamed.length > 0) {
      problems.push(
        `metric(s) without the osctf_ namespace: ${misnamed.map((m) => m.name).join(", ")}.`,
      );
    }

    const undocumented = result.metrics.filter((m) => m.help.trim() === "");
    if (undocumented.length > 0) {
      problems.push(
        `metric(s) with no Help text: ${undocumented.map((m) => m.name).join(", ")}. The ` +
          `monitoring page has nothing to put in the description column.`,
      );
    }

    // A *Vec with no labels is a declaration bug in the platform, and it would render as
    // a labelled metric with an empty label list.
    const vecWithoutLabels = result.metrics.filter((m) => m.vector && m.labels.length === 0);
    if (vecWithoutLabels.length > 0) {
      problems.push(
        `vector metric(s) with no labels: ${vecWithoutLabels.map((m) => m.name).join(", ")}. ` +
          `Either the label parse missed them or the declaration should not be a Vec.`,
      );
    }

    if (problems.length > 0) {
      throw new Error(`metrics: ${String(problems.length)} problem(s):\n  - ${problems.join("\n  - ")}`);
    }
  }
}
