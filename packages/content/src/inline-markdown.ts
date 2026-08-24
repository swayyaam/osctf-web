/**
 * A deliberately tiny inline-markdown tokeniser.
 *
 * Generated pages render prose that somebody else wrote for GitHub — invariants,
 * changelog entries — and that prose uses emphasis to carry meaning. "The **one** piece of
 * derived state whose loss is not recoverable" is a different sentence with the asterisks
 * showing, and stripping them loses the emphasis the author put there on purpose.
 *
 * Running it through a full markdown renderer is the other wrong answer: it would
 * reformat lists, tables and links written for a different surface, and pull a parser into
 * the bundle. Four inline constructs is what these documents actually use.
 *
 * Returns tokens rather than markup so the caller decides what elements to emit, and so
 * this stays a pure function that can be tested without a DOM.
 */
export type InlineToken =
  | { readonly kind: "text"; readonly value: string }
  | { readonly kind: "strong"; readonly value: string }
  | { readonly kind: "em"; readonly value: string }
  | { readonly kind: "code"; readonly value: string }
  | { readonly kind: "link"; readonly value: string; readonly href: string };

/** Ordered by precedence: code first, so `**` inside a code span stays literal. */
const PATTERNS: { kind: InlineToken["kind"]; re: RegExp }[] = [
  { kind: "code", re: /`([^`]+)`/y },
  { kind: "link", re: /\[([^\]]+)\]\(([^)]+)\)/y },
  { kind: "strong", re: /\*\*([^*]+)\*\*/y },
  { kind: "em", re: /(?<!\*)\*([^*]+)\*(?!\*)/y },
];

export function parseInline(source: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let text = "";
  let i = 0;

  const flush = (): void => {
    if (text !== "") {
      tokens.push({ kind: "text", value: text });
      text = "";
    }
  };

  while (i < source.length) {
    let matched = false;

    for (const { kind, re } of PATTERNS) {
      re.lastIndex = i;
      const m = re.exec(source);
      if (!m) continue;

      flush();
      const value = m[1] ?? "";
      if (kind === "link") tokens.push({ kind: "link", value, href: m[2] ?? "" });
      else if (kind === "code") tokens.push({ kind: "code", value });
      else if (kind === "strong") tokens.push({ kind: "strong", value });
      else tokens.push({ kind: "em", value });
      i = re.lastIndex;
      matched = true;
      break;
    }

    if (!matched) {
      text += source[i] ?? "";
      i += 1;
    }
  }

  flush();
  return tokens;
}

export interface InlineBlock {
  readonly tokens: InlineToken[];
  /** True when the source line began with a list marker. */
  readonly listItem: boolean;
}

/**
 * Split into paragraphs and list items, each already tokenised.
 *
 * A list item is its own block even without a blank line around it. Joining them the way
 * paragraphs are joined turned a changelog's twelve bullets into one wall of text with
 * stray hyphens in it — technically the source's own line breaks, and useless to read.
 */
export function parseBlocks(source: string): InlineBlock[] {
  const blocks: InlineBlock[] = [];
  let buffer: string[] = [];
  let bufferIsList = false;

  const flush = (): void => {
    const text = buffer.join(" ").trim();
    buffer = [];
    if (text !== "") blocks.push({ tokens: parseInline(text), listItem: bufferIsList });
  };

  for (const raw of source.split("\n")) {
    const line = raw.trim();
    const marker = /^[-*+]\s+(.*)$/.exec(line);

    if (line === "") {
      flush();
      bufferIsList = false;
      continue;
    }
    if (marker) {
      flush();
      bufferIsList = true;
      buffer.push(marker[1] ?? "");
      continue;
    }
    buffer.push(line);
  }
  flush();

  return blocks;
}
