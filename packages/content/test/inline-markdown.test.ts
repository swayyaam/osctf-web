import { describe, expect, it } from "vitest";

import { parseBlocks, parseInline } from "../src/inline-markdown";

const kinds = (s: string): string[] => parseInline(s).map((t) => t.kind);

describe("parseInline", () => {
  it("keeps emphasis the author put there on purpose", () => {
    expect(parseInline("The **one** piece of derived state")).toEqual([
      { kind: "text", value: "The " },
      { kind: "strong", value: "one" },
      { kind: "text", value: " piece of derived state" },
    ]);
  });

  it("reads italics without eating bold", () => {
    expect(kinds("reconciled *against* Postgres")).toEqual(["text", "em", "text"]);
    expect(kinds("**bold** and *italic*")).toEqual(["strong", "text", "em"]);
  });

  it("leaves markdown inside a code span alone", () => {
    // `scored_value`/`scored_by` must not have its underscores or asterisks interpreted.
    expect(parseInline("`scored_value` and `**not bold**`")).toEqual([
      { kind: "code", value: "scored_value" },
      { kind: "text", value: " and " },
      { kind: "code", value: "**not bold**" },
    ]);
  });

  it("reads a link", () => {
    expect(parseInline("see [the guide](docs/guides/install.md) first")).toEqual([
      { kind: "text", value: "see " },
      { kind: "link", value: "the guide", href: "docs/guides/install.md" },
      { kind: "text", value: " first" },
    ]);
  });

  it("passes plain prose straight through", () => {
    expect(parseInline("no markup here")).toEqual([{ kind: "text", value: "no markup here" }]);
  });

  it("leaves an unmatched marker as text rather than swallowing the rest", () => {
    expect(parseInline("a * b")).toEqual([{ kind: "text", value: "a * b" }]);
    expect(parseInline("2 ** 3")).toEqual([{ kind: "text", value: "2 ** 3" }]);
  });

  it("handles an empty string", () => {
    expect(parseInline("")).toEqual([]);
  });
});

describe("parseBlocks", () => {
  it("splits on blank lines and joins wrapped lines", () => {
    const blocks = parseBlocks("first line\nwrapped here\n\nsecond **block**");
    expect(blocks).toHaveLength(2);
    expect(blocks[0]?.tokens).toEqual([{ kind: "text", value: "first line wrapped here" }]);
    expect(blocks[1]?.tokens.map((t) => t.kind)).toEqual(["text", "strong"]);
  });

  it("makes each list item its own block, without needing a blank line", () => {
    // Joining these the way paragraphs are joined turned a changelog's bullets into one
    // wall of text with stray hyphens in it.
    const blocks = parseBlocks("- first item\n- second item\n  continued\n- third");
    expect(blocks).toHaveLength(3);
    expect(blocks.every((b) => b.listItem)).toBe(true);
    expect(blocks[1]?.tokens[0]).toEqual({ kind: "text", value: "second item continued" });
  });

  it("distinguishes a list item from a paragraph", () => {
    const blocks = parseBlocks("intro paragraph\n\n- an item");
    expect(blocks.map((b) => b.listItem)).toEqual([false, true]);
  });

  it("drops empty blocks rather than rendering blank paragraphs", () => {
    expect(parseBlocks("\n\n\n  \n\none\n\n\n")).toHaveLength(1);
  });
});
