import { describe, expect, it } from "vitest";

import { buildSearchDocuments, extractHeadings, slugify, toPlainText } from "../src/markdown";
import { SearchIndex } from "../src/search";

const PAGE = `---
title: Per-team instances
description: How OSCTF gives each team its own container.
---

An instance lives for <Fact variable="OSCTF_INSTANCE_TTL" of="name" /> and extends by
<Fact variable="OSCTF_INSTANCE_EXTEND" />. **Stop** destroys it.

\`\`\`bash
echo "OSCTF_SHOULD_NOT_BE_INDEXED=1"
\`\`\`

## Quota and ports

The \`osctf_instances\` gauge is broken down by state.

### Sharing detection

A signal increments \`osctf_flag_sharing_signals_total\`.
`;

describe("toPlainText", () => {
  it("keeps underscores, because every identifier here is snake_case", () => {
    const plain = toPlainText(PAGE);
    expect(plain).toContain("OSCTF_INSTANCE_TTL");
    expect(plain).toContain("osctf_instances");
    // Stripping `_` as markdown emphasis turned OSCTF_INSTANCE_TTL into OSCTFINSTANCETTL
    // and made every configuration variable unfindable.
    expect(plain).not.toContain("OSCTFINSTANCETTL");
  });

  it("keeps JSX attribute values, which is where identifiers are rendered from", () => {
    // <Fact variable="OSCTF_INSTANCE_EXTEND" /> puts that name on the page; dropping the
    // whole tag meant the index had never seen a string the reader can plainly see.
    expect(toPlainText(PAGE)).toContain("OSCTF_INSTANCE_EXTEND");
  });

  it("drops code fences, so a long snippet cannot outrank prose", () => {
    expect(toPlainText(PAGE)).not.toContain("OSCTF_SHOULD_NOT_BE_INDEXED");
  });

  it("drops frontmatter and emphasis markers", () => {
    const plain = toPlainText(PAGE);
    expect(plain).not.toContain("---");
    expect(plain).not.toContain("**Stop**");
    expect(plain).toContain("Stop");
  });
});

describe("headings", () => {
  it("reads depth and slug", () => {
    expect(extractHeadings(PAGE)).toEqual([
      { id: "quota-and-ports", text: "Quota and ports", depth: 2 },
      { id: "sharing-detection", text: "Sharing detection", depth: 3 },
    ]);
  });

  it("slugifies the way an anchor does", () => {
    expect(slugify("Read this before you install anything")).toBe(
      "read-this-before-you-install-anything",
    );
    expect(slugify("What `egress: false` actually does")).toBe("what-egress-false-actually-does");
  });
});

describe("the corpus", () => {
  const documents = buildSearchDocuments([
    {
      href: "/docs/challenges/per-team-instances",
      title: "Per-team instances",
      description: "How OSCTF gives each team its own container.",
      context: "Challenges",
      markdown: PAGE,
    },
  ]);

  it("indexes the page and each of its sections", () => {
    expect(documents.map((d) => d.group)).toEqual(["Pages", "Sections", "Sections"]);
    expect(documents[1]?.href).toBe("/docs/challenges/per-team-instances#quota-and-ports");
  });

  it("weights a page above its own sections", () => {
    expect(documents[0]?.weight).toBeGreaterThan(documents[1]?.weight ?? Infinity);
  });
});

describe("SearchIndex", () => {
  const documents = buildSearchDocuments([
    {
      href: "/docs/challenges/per-team-instances",
      title: "Per-team instances",
      description: "How OSCTF gives each team its own container.",
      context: "Challenges",
      markdown: PAGE,
    },
    {
      href: "/docs/install",
      title: "Install",
      description: "A full OSCTF installation on a dedicated Linux host.",
      context: "Getting started",
      markdown: "---\ntitle: Install\n---\n\nRecord the Docker group id.\n\n## Prerequisites\n\nA Linux host with Docker Engine 24 or newer.\n",
    },
  ]);

  const index = async (): Promise<SearchIndex> => SearchIndex.build(documents);

  it("finds a full configuration variable name", async () => {
    // This failed for a while: Orama's `tolerance` suppressed the exact hit on a long
    // token, so the identifier a reader was looking straight at returned nothing.
    const hits = await (await index()).query("OSCTF_INSTANCE_TTL");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]?.title).toBe("Per-team instances");
  });

  it("finds a metric name", async () => {
    const hits = await (await index()).query("osctf_instances");
    expect(hits.length).toBeGreaterThan(0);
  });

  it("matches a prefix of an identifier", async () => {
    const hits = await (await index()).query("OSCTF_INST");
    expect(hits.length).toBeGreaterThan(0);
  });

  it("still forgives a typo when nothing matches exactly", async () => {
    const hits = await (await index()).query("instalation");
    expect(hits.map((h) => h.title)).toContain("Install");
  });

  it("puts the page above its own sections", async () => {
    const hits = await (await index()).query("quota ports");
    expect(hits[0]?.group).toBe("Pages");
  });

  it("ignores a query too short to mean anything", async () => {
    expect(await (await index()).query("a")).toEqual([]);
  });

  it("never repeats the row's own title back as its excerpt", async () => {
    const hits = await (await index()).query("Quota and ports");
    for (const hit of hits) {
      expect(hit.excerpt?.toLowerCase()).not.toBe(hit.title.toLowerCase());
    }
  });
});
