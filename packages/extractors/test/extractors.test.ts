import { describe, expect, it } from "vitest";

import { Extractor } from "../src/base";
import { ExtractionFailure, ExtractorRegistry } from "../src/registry";
import { createPipeline } from "../src/pipeline";
import { ChallengeExtractor } from "../src/extractors/challenges";
import { ChangelogExtractor } from "../src/extractors/changelog";
import { ConfigExtractor } from "../src/extractors/config";
import { DiagramExtractor } from "../src/extractors/diagrams";
import { InvariantsExtractor } from "../src/extractors/invariants";
import { MetricsExtractor } from "../src/extractors/metrics";
import { OpenApiExtractor } from "../src/extractors/openapi";
import { PluginAbiExtractor } from "../src/extractors/plugin-abi";
import { ProseExtractor } from "../src/extractors/prose";
import { SchemaExtractor } from "../src/extractors/schema";
import { SetupPromptExtractor } from "../src/extractors/setup-prompt";
import { MissingSourceError, type SourceRepo } from "../src/repo";
import { FixtureRepo } from "./fixture-repo";

const repo = new FixtureRepo();

/**
 * The fixture's own drift ratchet. The real one records nineteen gaps in the platform
 * repository, which says nothing about this fixture — measuring the fixture against it
 * would make these tests fail whenever the platform's .env.example changed.
 */
const FIXTURE_BASELINE = {
  recordedAt: "fixture",
  composeOnly: ["POSTGRES_USER"],
  knownMissingFromEnvExample: ["OSCTF_ALLOW_UNISOLATED_INSTANCES"],
};
const fixtureConfig = { baseline: FIXTURE_BASELINE, minVariables: 5 };

/** The fixture's expected shape, for the same reason. */
const FIXTURE_PIPELINE = {
  config: fixtureConfig,
  schema: { minTables: 2, requiredRanges: [["instances", "host_port"] as const] },
  metrics: { minMetrics: 3 },
  pluginAbi: { requiredServices: ["Auth", "Scoring"] },
  invariants: { minInvariants: 2 },
};

describe("ConfigExtractor", () => {
  it("extracts every variable with its default and constraints", async () => {
    const result = await new ConfigExtractor(fixtureConfig).extract(repo);
    expect(result.variables.map((v) => v.name)).toEqual([
      "OSCTF_BASE_URL",
      "OSCTF_HTTP_ADDR",
      "OSCTF_INSTANCE_TTL",
      "OSCTF_TEAM_INSTANCE_QUOTA",
      "OSCTF_ALLOW_UNISOLATED_INSTANCES",
      "OSCTF_ADMIN_PASSWORD",
      "OSCTF_LOG_FORMAT",
    ]);
  });

  it("separates Compose-owned variables from real drift", async () => {
    const extractor = new ConfigExtractor(fixtureConfig);
    const result = await extractor.extract(repo);
    // POSTGRES_USER is read by docker-compose, not by config.go: correct, not drift.
    expect(result.composeOnly).toEqual(["POSTGRES_USER"]);
    // This one IS drift, and it is the entry the fixture baseline records.
    expect(result.undocumentedInEnvExample).toEqual(["OSCTF_ALLOW_UNISOLATED_INSTANCES"]);
    // Known drift must not fail the sync; only new or fixed drift does.
    expect(() => { extractor.validate(result); }).not.toThrow();
  });

  it("fails when config.go gains a variable that .env.example does not mention", () => {
    const extractor = new ConfigExtractor();
    expect(() =>
      { extractor.validate({
        source: "internal/config/config.go",
        variables: Array.from({ length: 45 }, (_, i) => ({
          name: `OSCTF_V${String(i)}`,
          field: "F",
          type: "string",
          default: "x",
          required: false,
          doc: "",
          constraints: [],
          line: i,
        })),
        composeOnly: [],
        undocumentedInEnvExample: ["OSCTF_BRAND_NEW"],
      }); },
    ).toThrow(/OSCTF_BRAND_NEW/);
  });

  it("fails when a baseline entry has been fixed upstream, so the list cannot rot", () => {
    expect(() =>
      { new ConfigExtractor().validate({
        source: "internal/config/config.go",
        variables: Array.from({ length: 45 }, (_, i) => ({
          name: `OSCTF_V${String(i)}`,
          field: "F",
          type: "string",
          default: "x",
          required: false,
          doc: "",
          constraints: [],
          line: i,
        })),
        composeOnly: [],
        // Empty: every known-missing variable is now documented upstream.
        undocumentedInEnvExample: [],
      }); },
    ).toThrow(/Delete them from/);
  });

  it("fails when the parse silently matches almost nothing", () => {
    expect(() =>
      { new ConfigExtractor().validate({
        source: "internal/config/config.go",
        variables: [],
        composeOnly: [],
        undocumentedInEnvExample: [],
      }); },
    ).toThrow(/only 0 variables parsed/);
  });
});

describe("SchemaExtractor", () => {
  it("publishes the current constraint, not the one a Down section restores", async () => {
    const result = await new SchemaExtractor(FIXTURE_PIPELINE.schema).extract(repo);
    const port = result.ranges.find((r) => r.table === "instances" && r.column === "host_port");
    expect(port).toMatchObject({ min: 30000, max: 32767 });
  });

  it("records a constraint's deliberate absence rather than staying silent", async () => {
    const result = await new SchemaExtractor(FIXTURE_PIPELINE.schema).extract(repo);
    expect(result.runtimeValidated.map((r) => `${r.table}.${r.column}`)).toContain(
      "challenges.scoring",
    );
    expect(result.enums.some((e) => e.column === "scoring")).toBe(false);
  });

  it("fails when a migration statement was not understood", () => {
    expect(() =>
      { new SchemaExtractor().validate({
        sources: [],
        tables: Array.from({ length: 9 }, (_, i) => ({
          name: `t${String(i)}`,
          columns: [],
          constraints: [],
          since: "x",
        })),
        enums: [{ table: "a", column: "b", values: ["x"], since: "s" }],
        ranges: [
          { table: "instances", column: "host_port", min: 1, max: 2, default: null, since: "s" },
          { table: "challenges", column: "mem_limit_mb", min: 1, max: 2, default: null, since: "s" },
          { table: "challenges", column: "cpu_millis", min: 1, max: 2, default: null, since: "s" },
        ],
        checks: [],
        runtimeValidated: [],
        unhandled: [{ file: "0010_x.sql", statement: "CREATE POLICY p ON t" }],
      } as never); },
    ).toThrow(/does not understand/);
  });
});

describe("MetricsExtractor", () => {
  it("finds declarations and ignores prefixed strings that are not metrics", async () => {
    const result = await new MetricsExtractor(FIXTURE_PIPELINE.metrics).extract(repo);
    expect(result.metrics).toHaveLength(3);
    expect(result.declaringFiles).toEqual(["internal/metrics/metrics.go"]);
  });

  it("fails on a metric with no help text", () => {
    expect(() =>
      { new MetricsExtractor().validate({
        sources: [],
        declaringFiles: [],
        metrics: [
          ...Array.from({ length: 20 }, (_, i) => ({
            name: `osctf_a${String(i)}`,
            kind: "Counter",
            vector: false,
            labels: [],
            help: "h",
            variable: "V",
            file: "f",
            line: 1,
          })),
          {
            name: "osctf_silent",
            kind: "Counter",
            vector: false,
            labels: [],
            help: "",
            variable: "V",
            file: "f",
            line: 1,
          },
        ],
      }); },
    ).toThrow(/no Help text/);
  });
});

describe("PluginAbiExtractor", () => {
  it("reads which plugin types the host actually wires up", async () => {
    const result = await new PluginAbiExtractor(FIXTURE_PIPELINE.pluginAbi).extract(repo);
    // A service in the proto is a specification; this is what the host will accept.
    expect(result.wiredTypes).toEqual(["auth", "challenge_type", "scoring"]);
    expect(result.capabilities).toEqual(["password", "redirect"]);
  });

  it("fails when an RPC references a message that was not parsed", () => {
    expect(() =>
      { new PluginAbiExtractor().validate({
        source: "p.proto",
        wiredTypes: ["auth"],
        capabilities: [],
        proto: {
          package: "x",
          messages: [{ name: "In", fields: [], comment: "", line: 1 }],
          services: [
            "Auth",
            "ChallengeType",
            "Notification",
            "Scoring",
          ].map((name) => ({
            name,
            comment: "",
            line: 1,
            rpcs: [{ name: "Do", input: "In", output: "Missing", comment: "", line: 2 }],
          })),
        },
      }); },
    ).toThrow(/references message "Missing"/);
  });
});

describe("ChallengeExtractor", () => {
  it("counts programmatically", async () => {
    const result = await new ChallengeExtractor().extract(repo);
    expect(result.count).toBe(result.challenges.length);
    expect(result.count).toBe(1);
    expect(result.challenges[0]).toMatchObject({
      slug: "demo-web",
      kind: "container",
      instancing: "per_team",
      hasSource: true,
    });
  });

  it("fails on a container challenge that names no image", () => {
    expect(() =>
      { new ChallengeExtractor().validate({
        source: "x",
        count: 1,
        fieldsUsed: [],
        challenges: [
          {
            slug: "a",
            directory: "d",
            title: "A",
            category: "web",
            difficulty: null,
            kind: "container",
            scoring: "static",
            instancing: "shared",
            flagMode: "static",
            pointsInitial: 1,
            description: "d",
            fields: {},
            hasSource: false,
          },
        ],
      }); },
    ).toThrow(/kind: container but sets no image/);
  });

  it("fails when the examples directory yields nothing", () => {
    expect(() =>
      { new ChallengeExtractor().validate({ source: "x", count: 0, challenges: [], fieldsUsed: [] }); },
    ).toThrow(/would render empty/);
  });
});

describe("OpenApiExtractor", () => {
  it("counts paths and operations rather than trusting a written figure", async () => {
    const result = await new OpenApiExtractor().extract(repo);
    expect(result.pathCount).toBe(3);
    expect(result.operationCount).toBe(3);
    expect(result.securitySchemes).toEqual(["sessionCookie"]);
  });

  it("carries path-level parameters down onto each operation", async () => {
    const result = await new OpenApiExtractor().extract(repo);
    const submit = result.operations.find((o) => o.operationId === "submitFlag");
    expect(submit?.parameters.map((p) => p.name)).toEqual(["slug"]);
    expect(submit?.responses.map((r) => r.status)).toEqual(["200", "429"]);
  });

  it("resolves a $ref parameter rather than rendering a blank one", async () => {
    // Shared parameters are declared once and referenced from many operations. An
    // unresolved reference has no name and no `in`, and the page showed an empty bullet
    // where "slug, in path, required" belonged.
    const result = await new OpenApiExtractor().extract(repo);
    const submit = result.operations.find((o) => o.operationId === "submitFlag");
    expect(submit?.parameters[0]).toMatchObject({
      name: "slug",
      in: "path",
      required: true,
      description: "Challenge slug.",
    });
  });

  it("fails on a parameter that resolved to nothing", () => {
    expect(() => {
      new OpenApiExtractor().validate({
        source: "openapi/openapi.yaml",
        title: "t",
        version: "1.0.0",
        paths: ["/a"],
        tags: [],
        securitySchemes: [],
        pathCount: 1,
        operationCount: 1,
        operations: [
          {
            path: "/a",
            method: "GET",
            operationId: "a",
            summary: "A",
            description: "",
            tags: [],
            deprecated: false,
            parameters: [{ name: "", in: "", required: false, description: "" }],
            requestBody: null,
            responses: [{ status: "200", description: "ok" }],
            security: [],
          },
        ],
      });
    }).toThrow(/unresolved \$ref/);
  });

  it("preserves the deprecation flag, which the v0 alias depends on", async () => {
    const result = await new OpenApiExtractor().extract(repo);
    expect(result.operations.find((o) => o.path === "/api/v0/challenges")?.deprecated).toBe(true);
  });
});

describe("ChangelogExtractor", () => {
  it("separates released versions from unreleased work", async () => {
    const result = await new ChangelogExtractor().extract(repo);
    expect(result.releases.map((r) => r.version)).toEqual(["Unreleased", "v0.2.0", "v0.1.0"]);
    expect(result.releaseCount).toBe(2);
    expect(result.latest).toBe("v0.2.0");
    expect(result.releases[0]?.unreleased).toBe(true);
  });

  it("keeps the sentence that stops a design being read as a feature", async () => {
    const result = await new ChangelogExtractor().extract(repo);
    const body = result.releases[0]?.sections.map((s) => s.body).join(" ");
    expect(body).toContain("No code — a design, not shipped functionality");
  });
});

describe("DiagramExtractor", () => {
  it("renders SVG far below the size ceiling and records what was avoided", async () => {
    const extractor = new DiagramExtractor();
    const result = await extractor.extract(repo);
    expect(result.diagrams).toHaveLength(1);
    expect(result.svgBytesTotal).toBeLessThan(DiagramExtractor.MAX_BYTES);
    expect(extractor.files(result).map((f) => f.path)).toEqual([
      "generated/diagrams.json",
      "diagrams/00-fixture-flow.svg",
    ]);
  });

  it("fails a diagram heavier than the page it illustrates", () => {
    expect(() =>
      { new DiagramExtractor().validate({
        source: "x",
        pngBytesAvoided: 0,
        svgBytesTotal: 0,
        diagrams: [
          {
            file: "diagrams/huge.svg",
            sourceFile: "s",
            title: "t",
            width: 10,
            height: 10,
            bytes: DiagramExtractor.MAX_BYTES + 1,
            elements: 5,
          },
        ],
      }); },
    ).toThrow(/over the 150 KB ceiling/);
  });
});

describe("InvariantsExtractor", () => {
  const extractor = new InvariantsExtractor(FIXTURE_PIPELINE.invariants);

  it("reads each invariant with the tests that pin it", async () => {
    const result = await extractor.extract(repo);
    expect(result.invariants.map((i) => i.title)).toEqual([
      "Postgres is the authority",
      "Plugins never receive secrets",
      "The one that is a tradeoff: async work happens after commit",
    ]);
    expect(result.invariants[0]?.pinnedBy).toEqual([
      "scoreboard.TestReadRepair",
      "runtime.TestReconcileDecisions",
    ]);
  });

  it("skips headings that frame the document rather than stating an invariant", async () => {
    const titles = (await extractor.extract(repo)).invariants.map((i) => i.title);
    expect(titles).not.toContain("How to read this");
    expect(titles).not.toContain("Keeping this honest");
  });

  it("records an unpinned invariant rather than hiding it", async () => {
    // The tradeoff invariant carries a repair table instead of a single test, and the page
    // says so — failing here would push the project toward deleting the honest admission.
    const result = await extractor.extract(repo);
    expect(result.unpinned).toEqual([
      "The one that is a tradeoff: async work happens after commit",
    ]);
    expect(() => {
      extractor.validate(result);
    }).not.toThrow();
  });

  it("takes the Pinned by sentence out of the body it renders", async () => {
    const result = await extractor.extract(repo);
    expect(result.invariants[1]?.body).not.toMatch(/Pinned by/);
    expect(result.invariants[1]?.body).toContain("never the flag");
  });

  it("fails when the whole document stops naming any test", () => {
    expect(() => {
      extractor.validate({
        source: "INVARIANTS.md",
        count: 3,
        invariants: [
          { title: "A", slug: "a", body: "x", pinnedBy: [], line: 1 },
          { title: "B", slug: "b", body: "x", pinnedBy: [], line: 2 },
          { title: "C", slug: "c", body: "x", pinnedBy: [], line: 3 },
        ],
        unpinned: ["A", "B", "C"],
      });
    }).toThrow(/no invariant names an enforcing test/);
  });
});

describe("SetupPromptExtractor", () => {
  it("builds one prompt per OS from the repo's own facts", async () => {
    const result = await new SetupPromptExtractor().extract(repo);
    expect(result.defaultAdminPassword).toBe("change-me-now");
    expect(result.healthUrl).toBe("http://localhost:8080/healthz");
    expect(Object.keys(result.prompts).sort()).toEqual(["linux", "macos", "windows"]);
  });

  it("puts the Docker GID step on Linux only", async () => {
    const { prompts } = await new SetupPromptExtractor().extract(repo);
    expect(prompts.linux).toContain("OSCTF_DOCKER_GID");
    expect(prompts.macos).not.toContain("OSCTF_DOCKER_GID");
    // Numbering stays correct rather than skipping a step.
    expect(prompts.macos).toContain("  6. Verify");
    expect(prompts.linux).toContain("  7. Verify");
  });

  it("makes the non-Linux prompts refuse to disable isolation unprompted", async () => {
    const { prompts } = await new SetupPromptExtractor().extract(repo);
    for (const os of ["macos", "windows"] as const) {
      expect(prompts[os]).toMatch(/REFUSED by design/);
      expect(prompts[os]).toContain("Ask me first, every time");
      expect(prompts[os]).toContain("OSCTF_ALLOW_UNISOLATED_INSTANCES");
    }
    expect(prompts.linux).not.toMatch(/REFUSED by design/);
  });

  it("never bakes in a hostname; the site URL is substituted at render time", async () => {
    const { prompts } = await new SetupPromptExtractor().extract(repo);
    for (const prompt of Object.values(prompts)) {
      expect(prompt).toContain("{{SITE}}/llms.txt");
      expect(prompt).not.toMatch(/https?:\/\/(?!localhost|github\.com)/);
    }
  });
});

describe("ProseExtractor", () => {
  it("stamps provenance onto every copy", async () => {
    const extractor = new ProseExtractor();
    const result = await extractor.extract(repo);
    const readme = extractor.files(result).find((f) => f.path.endsWith("README.md"));
    expect(readme?.contents).toContain("sourceFile: 'README.md'");
    expect(readme?.contents).toContain(`sourceCommit: '${repo.sha}'`);
    expect(readme?.contents).toContain("generated: true");
  });

  it("writes copies outside the authored content tree", async () => {
    const extractor = new ProseExtractor();
    const result = await extractor.extract(repo);
    for (const file of extractor.files(result).slice(1)) {
      expect(file.path.startsWith("generated/prose/")).toBe(true);
    }
  });
});

describe("the registry", () => {
  class Boom extends Extractor<number> {
    readonly id: string = "boom";
    readonly name = "Always fails";
    readonly sources: string[] = [];
    readonly output: string = "generated/boom.json";
    extract(): Promise<number> {
      return Promise.resolve(1);
    }
    validate(): void {
      throw new Error("deliberate");
    }
  }
  class Bang extends Boom {
    override readonly id: string = "bang";
    override readonly output: string = "generated/bang.json";
  }

  const stub: SourceRepo = {
    remote: "r",
    sha: "s",
    tag: null,
    dirty: false,
    read: () => Promise.reject(new MissingSourceError("x", "read")),
    readBytes: () => Promise.reject(new MissingSourceError("x", "readBytes")),
    exists: () => Promise.resolve(false),
    glob: () => Promise.resolve([]),
  };

  it("reports EVERY failure in one run, not just the first", async () => {
    const results = await new ExtractorRegistry().register(new Boom()).register(new Bang()).run(stub);
    expect(results.filter((r) => !r.ok)).toHaveLength(2);
    expect(() => {
      ExtractorRegistry.assertAllSucceeded(results);
    }).toThrow(ExtractionFailure);
    expect(() => {
      ExtractorRegistry.assertAllSucceeded(results);
    }).toThrow(/2 extractor\(s\) failed[\s\S]*boom[\s\S]*bang/);
  });

  it("names every registered extractor when asked for one that is not", async () => {
    await expect(new ExtractorRegistry().register(new Boom()).run(stub, ["nope"])).rejects.toThrow(
      /unknown extractor\(s\) nope\. Registered: boom/,
    );
  });
});

describe("the pipeline", () => {
  it("runs end to end against the fixture repository", async () => {
    const results = await createPipeline(FIXTURE_PIPELINE).run(repo);
    expect(results.every((r) => r.ok)).toBe(true);
    expect(results.map((r) => r.id)).toEqual([
      "config",
      "schema",
      "openapi",
      "openapi-spec",
      "metrics",
      "plugin-abi",
      "challenges",
      "changelog",
      "invariants",
      "setup-prompt",
      "diagrams",
      "prose",
    ]);
  });

  it("writes every artifact the site reads", async () => {
    const results = await createPipeline(FIXTURE_PIPELINE).run(repo);
    const paths = results.flatMap((r) => r.files ?? []).map((f) => f.path);
    for (const expected of [
      "generated/config.json",
      "generated/schema.json",
      "generated/openapi.json",
      "generated/openapi.yaml",
      "generated/metrics.json",
      "generated/plugin-abi.json",
      "generated/challenges.json",
      "generated/changelog.json",
      "generated/invariants.json",
      "generated/setup-prompt.json",
      "generated/diagrams.json",
      "generated/prose.json",
    ]) {
      expect(paths).toContain(expected);
    }
  });

  it("produces byte-identical output when run twice", async () => {
    const [first, second] = await Promise.all([
      createPipeline(FIXTURE_PIPELINE).run(repo),
      createPipeline(FIXTURE_PIPELINE).run(repo),
    ]);
    const flatten = (r: typeof first): string =>
      JSON.stringify(r.flatMap((x) => x.files ?? []).map((f) => [f.path, f.contents]));
    expect(flatten(first)).toBe(flatten(second));
  });
});
