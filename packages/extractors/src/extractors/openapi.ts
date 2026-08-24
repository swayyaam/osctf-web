import { parse as parseYaml } from "yaml";

import { Extractor } from "../base";
import type { SourceRepo } from "../repo";

const SPEC = "openapi/openapi.yaml";

const METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"] as const;
type Method = (typeof METHODS)[number];

export interface ApiOperation {
  readonly path: string;
  readonly method: Uppercase<Method>;
  readonly operationId: string | null;
  readonly summary: string;
  readonly description: string;
  readonly tags: readonly string[];
  readonly deprecated: boolean;
  readonly parameters: readonly { name: string; in: string; required: boolean; description: string }[];
  readonly requestBody: string | null;
  readonly responses: readonly { status: string; description: string }[];
  /** Security scheme names this operation requires; empty means unauthenticated. */
  readonly security: readonly string[];
}

export interface OpenApiArtifact {
  readonly source: string;
  readonly title: string;
  readonly version: string;
  readonly paths: readonly string[];
  readonly operations: readonly ApiOperation[];
  readonly tags: readonly { name: string; description: string }[];
  readonly securitySchemes: readonly string[];
  /** Counted, never typed — the brief's own figures were three paths out of date. */
  readonly pathCount: number;
  readonly operationCount: number;
}

const asRecord = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
/** YAML parses to `any`; narrowing to `unknown[]` keeps that looseness out of the artifact. */
const asArray = (v: unknown): unknown[] => (Array.isArray(v) ? (v as unknown[]) : []);
const str = (v: unknown): string => (typeof v === "string" ? v : "");

function securityNames(node: unknown): string[] {
  return [...new Set(asArray(node).flatMap((entry) => Object.keys(asRecord(entry))))];
}

/**
 * The API reference, from the OpenAPI document.
 *
 * The specification file itself is copied verbatim alongside this artifact, so the page
 * can render from a structured summary while `/openapi.yaml` still serves the real
 * thing to anyone generating a client.
 *
 * `pathCount` and `operationCount` exist so no page ever types them. The brief this site
 * was built from said 41 paths and 51 operations; by the time the repo was scaffolded
 * the auth routes had landed and it was 44 and 54.
 */
export class OpenApiExtractor extends Extractor<OpenApiArtifact> {
  readonly id = "openapi";
  readonly name = "HTTP API";
  readonly sources = [SPEC];
  readonly output = "generated/openapi.json";

  /** The spec is also copied verbatim; the pipeline writes this second artifact. */
  static readonly SPEC_COPY = "generated/openapi.yaml";
  static readonly SPEC_PATH = SPEC;

  async extract(repo: SourceRepo): Promise<OpenApiArtifact> {
    const raw = await repo.read(SPEC);
    let document: unknown;
    try {
      document = parseYaml(raw);
    } catch (cause) {
      throw new Error(`${SPEC} is not valid YAML`, { cause });
    }

    const root = asRecord(document);
    const info = asRecord(root.info);
    const paths = asRecord(root.paths);
    const components = asRecord(root.components);
    const globalSecurity = securityNames(root.security);

    /**
     * Resolve a `$ref` into `#/components/...`.
     *
     * Shared parameters are declared once and referenced from a dozen operations, and an
     * unresolved reference has no `name` and no `in` — so the reference page rendered a
     * blank bullet where "slug, in path, required" belonged. Failing to resolve one is an
     * error rather than a shrug: a silently empty parameter is exactly the kind of quiet
     * wrongness this pipeline exists to prevent.
     */
    const resolve = (node: unknown): Record<string, unknown> => {
      const record = asRecord(node);
      const ref = record.$ref;
      if (typeof ref !== "string") return record;
      if (!ref.startsWith("#/")) {
        throw new Error(`${SPEC}: external $ref "${ref}" is not supported.`);
      }
      let current: unknown = root;
      for (const segment of ref.slice(2).split("/")) {
        current = asRecord(current)[segment.replace(/~1/g, "/").replace(/~0/g, "~")];
      }
      const resolved = asRecord(current);
      if (Object.keys(resolved).length === 0) {
        throw new Error(`${SPEC}: $ref "${ref}" resolves to nothing.`);
      }
      return resolved;
    };

    const operations: ApiOperation[] = [];
    for (const [path, node] of Object.entries(paths)) {
      const item = asRecord(node);
      // Parameters declared on the path item apply to every operation under it.
      const shared = asArray(item.parameters);
      for (const method of METHODS) {
        if (!(method in item)) continue;
        const op = asRecord(item[method]);
        const params = [...shared, ...asArray(op.parameters)];

        operations.push({
          path,
          method: method.toUpperCase() as Uppercase<Method>,
          operationId: typeof op.operationId === "string" ? op.operationId : null,
          summary: str(op.summary),
          description: str(op.description).trim(),
          tags: asArray(op.tags).filter((t): t is string => typeof t === "string"),
          deprecated: op.deprecated === true,
          parameters: params.map((p) => {
            const r = resolve(p);
            return {
              name: str(r.name),
              in: str(r.in),
              required: r.required === true,
              description: str(r.description).trim(),
            };
          }),
          requestBody: "requestBody" in op ? str(asRecord(op.requestBody).description) || "present" : null,
          responses: Object.entries(asRecord(op.responses)).map(([status, body]) => ({
            status,
            description: str(asRecord(body).description),
          })),
          security: "security" in op ? securityNames(op.security) : globalSecurity,
        });
      }
    }

    operations.sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method));

    return {
      source: SPEC,
      title: str(info.title),
      version: str(info.version),
      paths: Object.keys(paths).sort(),
      operations,
      tags: asArray(root.tags).map((t) => {
        const r = asRecord(t);
        return { name: str(r.name), description: str(r.description).trim() };
      }),
      securitySchemes: Object.keys(asRecord(components.securitySchemes)).sort(),
      pathCount: Object.keys(paths).length,
      operationCount: operations.length,
    };
  }

  validate(result: OpenApiArtifact): void {
    const problems: string[] = [];

    if (result.pathCount === 0) {
      problems.push(`no paths parsed from ${SPEC}; the API reference would render empty.`);
    }
    if (result.operationCount < result.pathCount) {
      problems.push(
        `${String(result.operationCount)} operations across ${String(result.pathCount)} paths — ` +
          `a path with no operation means the method parse is missing something.`,
      );
    }
    if (result.version === "") problems.push(`${SPEC} declares no info.version.`);

    const unnamed = result.operations.filter((o) => o.summary === "" && o.description === "");
    if (unnamed.length > 0) {
      problems.push(
        `${String(unnamed.length)} operation(s) with neither summary nor description, starting ` +
          `with ${unnamed[0]?.method ?? ""} ${unnamed[0]?.path ?? ""}. The reference page would ` +
          `show a bare path.`,
      );
    }

    const unnamedParameters = result.operations.flatMap((o) =>
      o.parameters.filter((p) => p.name === "").map((_) => `${o.method} ${o.path}`),
    );
    if (unnamedParameters.length > 0) {
      problems.push(
        `${String(unnamedParameters.length)} parameter(s) with no name, on ` +
          `${[...new Set(unnamedParameters)].slice(0, 3).join(", ")}. That is an unresolved ` +
          `$ref — the page would render a blank bullet where a parameter belongs.`,
      );
    }

    const noResponses = result.operations.filter((o) => o.responses.length === 0);
    if (noResponses.length > 0) {
      problems.push(
        `${String(noResponses.length)} operation(s) document no responses, starting with ` +
          `${noResponses[0]?.method ?? ""} ${noResponses[0]?.path ?? ""}.`,
      );
    }

    if (problems.length > 0) {
      throw new Error(`openapi: ${String(problems.length)} problem(s):\n  - ${problems.join("\n  - ")}`);
    }
  }
}
