import { Registry } from "@osctf/registry";

import type { Extractor, ExtractionResult } from "./base";
import type { SourceRepo } from "./repo";

/**
 * Runs every registered extractor and AGGREGATES the failures.
 *
 * This mirrors `internal/config/config.go` in the platform, which reports every invalid
 * environment variable in one error rather than stopping at the first. The reasoning
 * transfers exactly: a sync that fails on the first bad extractor makes fixing three
 * problems a three-run job, and each run is a full repository walk.
 */
export class ExtractionFailure extends Error {
  constructor(readonly failures: readonly ExtractionResult[]) {
    const detail = failures
      .map((f) => `  - ${f.id} (${f.output})\n      ${f.error?.message ?? "unknown error"}`)
      .join("\n");
    super(`sync: ${String(failures.length)} extractor(s) failed:\n${detail}`);
    this.name = "ExtractionFailure";
  }
}

export class ExtractorRegistry {
  readonly #registry = new Registry<Extractor<unknown>>("extractor");

  register(extractor: Extractor<unknown>): this {
    this.#registry.register(extractor);
    return this;
  }

  ids(): string[] {
    return this.#registry.ids();
  }

  all(): Extractor<unknown>[] {
    return this.#registry.all();
  }

  /**
   * Runs each extractor, never short-circuiting. Returns every result; the caller
   * decides whether to write. `only` filters by id, for iterating on one extractor
   * without re-walking the repository for the other seven.
   */
  async run(repo: SourceRepo, only?: readonly string[]): Promise<ExtractionResult[]> {
    const selected =
      only && only.length > 0 ? this.all().filter((e) => only.includes(e.id)) : this.all();

    if (only && only.length > 0) {
      const unknown = only.filter((id) => !this.#registry.has(id));
      if (unknown.length > 0) {
        throw new Error(
          `sync: unknown extractor(s) ${unknown.join(", ")}. Registered: ${this.ids().join(", ")}.`,
        );
      }
    }

    const results: ExtractionResult[] = [];
    for (const extractor of selected) {
      const started = performance.now();
      try {
        const value = await extractor.extract(repo);
        extractor.validate(value);
        results.push({
          id: extractor.id,
          output: extractor.output,
          ok: true,
          contents: extractor.serialise(value),
          durationMs: Math.round(performance.now() - started),
        });
      } catch (cause) {
        results.push({
          id: extractor.id,
          output: extractor.output,
          ok: false,
          error: cause instanceof Error ? cause : new Error(String(cause)),
          durationMs: Math.round(performance.now() - started),
        });
      }
    }
    return results;
  }

  static assertAllSucceeded(results: readonly ExtractionResult[]): void {
    const failures = results.filter((r) => !r.ok);
    if (failures.length > 0) throw new ExtractionFailure(failures);
  }
}
