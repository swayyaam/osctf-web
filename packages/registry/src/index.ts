/**
 * @osctf/registry — the one primitive behind every "add a thing" seam in this repo.
 *
 * The platform this site documents refuses to grow switch statements that three files
 * must agree about; its plugin loader, its scoring engines and its challenge types are
 * all registries. The site is built the same way, for the same reason: adding an MCP
 * tool, a page renderer, a palette action or a JSON-LD builder should be one new file
 * and one `register()` call, with nothing else edited.
 *
 * Deliberately tiny. A registry that grows features is a registry that call sites start
 * reaching into.
 */

export interface Identified {
  /** Stable, unique, and safe to put in a URL or a config file. */
  readonly id: string;
}

export class DuplicateRegistrationError extends Error {
  constructor(
    readonly kind: string,
    readonly id: string,
  ) {
    super(
      `${kind}: "${id}" is already registered. Two implementations answering to one id is a ` +
        `silent-wrong-answer bug; rename one, or pass { replace: true } if this is a deliberate override.`,
    );
    this.name = "DuplicateRegistrationError";
  }
}

export class UnknownRegistrationError extends Error {
  constructor(kind: string, id: string, known: readonly string[]) {
    super(`${kind}: no entry "${id}". Registered: ${known.join(", ") || "(none)"}.`);
    this.name = "UnknownRegistrationError";
  }
}

export interface RegisterOptions {
  /** Replace an existing entry rather than throwing. Reserved for deliberate overrides. */
  readonly replace?: boolean;
}

/**
 * An insertion-ordered map of `id → entry` that refuses silent duplicates.
 *
 * Ordering is insertion order on purpose: a registry is frequently also the thing that
 * decides what order pipelines run in or what order actions appear, and "whatever the
 * hash table felt like" is not a defensible answer to that.
 */
export class Registry<T extends Identified> {
  readonly #entries = new Map<string, T>();

  constructor(readonly kind: string) {}

  register(entry: T, options: RegisterOptions = {}): this {
    if (this.#entries.has(entry.id) && options.replace !== true) {
      throw new DuplicateRegistrationError(this.kind, entry.id);
    }
    this.#entries.set(entry.id, entry);
    return this;
  }

  registerAll(entries: Iterable<T>, options: RegisterOptions = {}): this {
    for (const e of entries) this.register(e, options);
    return this;
  }

  /** The entry, or `undefined`. Use when absence is an ordinary outcome. */
  find(id: string): T | undefined {
    return this.#entries.get(id);
  }

  /** The entry, or a throw naming every id that IS registered. Use when absence is a bug. */
  get(id: string): T {
    const found = this.#entries.get(id);
    if (!found) throw new UnknownRegistrationError(this.kind, id, this.ids());
    return found;
  }

  has(id: string): boolean {
    return this.#entries.has(id);
  }

  ids(): string[] {
    return [...this.#entries.keys()];
  }

  all(): T[] {
    return [...this.#entries.values()];
  }

  get size(): number {
    return this.#entries.size;
  }

  [Symbol.iterator](): IterableIterator<T> {
    return this.#entries.values();
  }
}
