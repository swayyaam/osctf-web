import type { SearchHit } from "../search";

/**
 * Everything the MCP tools are allowed to touch.
 *
 * Read-only by construction: there is no writable capability in this interface, so a tool
 * cannot mutate anything even by mistake. That is why the endpoint needs no authentication
 * and no audit trail — not because those were skipped, but because there is nothing to
 * authorise.
 *
 * The tools take this rather than importing the app's data directly, so each one can be
 * tested against a handful of fixture rows.
 */
export interface ToolContext {
  /** Absolute site origin, for the URLs tools return. No hostname lives in this package. */
  readonly siteUrl: string;

  search: (query: string, limit: number) => Promise<SearchHit[]>;

  /** One page's markdown, or null. Paths are site paths, with or without a leading slash. */
  page: (path: string) => ToolPage | null;
  /** Every page, for the "did you mean" list when a path misses. */
  pages: () => readonly { path: string; title: string }[];

  readonly config: readonly ToolConfigVariable[];
  readonly operations: readonly ToolOperation[];
  readonly metrics: readonly { name: string; kind: string; help: string; labels: readonly string[] }[];

  /** The generated setup prompt per operating system. */
  readonly setupPrompts: Readonly<Record<"linux" | "macos" | "windows", string>>;

  readonly provenance: {
    readonly repo: string;
    readonly shortSha: string;
    readonly syncedAt: string;
  };
}

export interface ToolPage {
  readonly path: string;
  readonly title: string;
  readonly description: string;
  readonly markdown: string;
  readonly sourceFile?: string;
}

export interface ToolConfigVariable {
  readonly name: string;
  readonly type: string;
  readonly default: string | null;
  readonly required: boolean;
  readonly doc: string;
  readonly constraints: readonly string[];
}

export interface ToolOperation {
  readonly path: string;
  readonly method: string;
  readonly summary: string;
  readonly description: string;
  readonly operationId: string | null;
  readonly deprecated: boolean;
  readonly parameters: readonly {
    name: string;
    in: string;
    required: boolean;
    description: string;
  }[];
  readonly responses: readonly { status: string; description: string }[];
  readonly security: readonly string[];
}

/** Throw this to tell the model what it got wrong, in words it can act on. */
export class ToolInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ToolInputError";
  }
}

/** Narrow an unknown argument bag to a record. */
export function asArgs(input: unknown): Record<string, unknown> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new ToolInputError("Arguments must be an object.");
  }
  return input as Record<string, unknown>;
}

export function requiredString(args: Record<string, unknown>, key: string): string {
  const value = args[key];
  if (typeof value !== "string" || value.trim() === "") {
    throw new ToolInputError(`"${key}" is required and must be a non-empty string.`);
  }
  return value.trim();
}

export function optionalString(args: Record<string, unknown>, key: string): string | undefined {
  const value = args[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") throw new ToolInputError(`"${key}" must be a string.`);
  return value.trim() === "" ? undefined : value.trim();
}

export function optionalNumber(args: Record<string, unknown>, key: string): number | undefined {
  const value = args[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new ToolInputError(`"${key}" must be a number.`);
  }
  return value;
}
