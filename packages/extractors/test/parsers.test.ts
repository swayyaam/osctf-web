import { describe, expect, it } from "vitest";

import { parseConfigStruct, parseConstraints, parseDotenv } from "../src/parse/go-config";
import { parseGoMetrics } from "../src/parse/go-metrics";
import { parseProto } from "../src/parse/proto";
import {
  type ExcalidrawScene,
  renderExcalidrawSvg,
  UnsupportedElementError,
} from "../src/parse/excalidraw";
import {
  betweenRange,
  enumValues,
  gooseUp,
  replayMigrations,
  splitStatements,
} from "../src/parse/sql-replay";
import { globToRegExp } from "../src/repos/local";
import { FixtureRepo } from "./fixture-repo";

const repo = new FixtureRepo();
const read = (p: string): Promise<string> => repo.read(p);

describe("go config", () => {
  it("reads name, type, default and required from the struct tag", async () => {
    const vars = parseConfigStruct(await read("internal/config/config.go"));
    const byName = new Map(vars.map((v) => [v.name, v]));

    expect(byName.get("OSCTF_BASE_URL")).toMatchObject({
      type: "string",
      required: true,
      default: null,
    });
    expect(byName.get("OSCTF_INSTANCE_TTL")).toMatchObject({
      type: "time.Duration",
      required: false,
      default: "3600s",
    });
    expect(byName.get("OSCTF_ALLOW_UNISOLATED_INSTANCES")?.default).toBe("false");
  });

  it("keeps the doc comment, which is often the only record of a hazard", async () => {
    const vars = parseConfigStruct(await read("internal/config/config.go"));
    const ttl = vars.find((v) => v.name === "OSCTF_INSTANCE_TTL");
    expect(ttl?.doc).toContain("per-team instance lives");
    // A blank comment line is a paragraph break, not a lost sentence.
    expect(ttl?.doc).toContain("\n\n");
    expect(ttl?.doc).toContain("Zero disables expiry");
  });

  it("keeps a trailing comment written after the tag", async () => {
    const vars = parseConfigStruct(await read("internal/config/config.go"));
    expect(vars.find((v) => v.name === "OSCTF_TEAM_INSTANCE_QUOTA")?.doc).toContain(
      "concurrent per team",
    );
  });

  it("attaches finalize() rules to every variable they name", async () => {
    const source = await read("internal/config/config.go");
    expect(parseConstraints(source)).toHaveLength(3);

    const vars = parseConfigStruct(source);
    expect(vars.find((v) => v.name === "OSCTF_LOG_FORMAT")?.constraints).toEqual([
      "OSCTF_LOG_FORMAT must be 'json' or 'text'",
    ]);
    expect(vars.find((v) => v.name === "OSCTF_BASE_URL")?.constraints).toEqual([]);
  });

  it("treats KEY= as an empty default, not an absent variable", () => {
    const env = parseDotenv("# note\nA=1\n\nB=\nnot a pair\n");
    expect([...env.keys()]).toEqual(["A", "B"]);
    expect(env.get("B")).toBe("");
  });
});

describe("goose-aware SQL replay", () => {
  it("discards everything after +goose Down", () => {
    const up = gooseUp("-- +goose Up\nCREATE TABLE a ();\n-- +goose Down\nDROP TABLE a;\n");
    expect(up).toContain("CREATE TABLE a");
    expect(up).not.toContain("DROP TABLE a");
  });

  it("does not split on a semicolon inside a dollar-quoted block", () => {
    const statements = splitStatements("DO $$ BEGIN x; y; END $$;\nSELECT 1;");
    expect(statements).toHaveLength(2);
  });

  const load = async () => {
    const paths = await repo.glob("internal/db/migrations/*.sql");
    return replayMigrations(
      await Promise.all(paths.map(async (path) => ({ path, sql: await read(path) }))),
    );
  };

  it("understands every statement in the fixture", async () => {
    expect((await load()).unhandled).toEqual([]);
  });

  it("applies a later migration's widened range, not the original", async () => {
    const instances = (await load()).tables.find((t) => t.name === "instances");
    // 0001 declared 30000..30999 inline; 0002 drops it and adds 30000..32767.
    expect(instances?.columns.find((c) => c.name === "host_port")?.check).toBeNull();
    const named = instances?.constraints.find((c) => c.name === "chk_instances_host_port_range");
    expect(betweenRange(named?.definition ?? "")).toEqual({ min: 30000, max: 32767 });
  });

  it("drops an INLINE check when a migration drops it by its generated name", async () => {
    const challenges = (await load()).tables.find((t) => t.name === "challenges");
    // 0002 drops challenges_scoring_check: the valid modes are a runtime registry now.
    expect(challenges?.columns.find((c) => c.name === "scoring")?.check).toBeNull();
    // The neighbouring enum on the same table must survive.
    expect(enumValues(challenges?.columns.find((c) => c.name === "category")?.check ?? "")).toEqual(
      ["web", "pwn", "crypto"],
    );
  });

  it("never reads the Down section back in as current schema", async () => {
    const all = (await load()).tables.flatMap((t) => [
      ...t.constraints.map((c) => c.definition),
      ...t.columns.map((c) => c.check ?? ""),
    ]);
    expect(all.join(" ")).not.toContain("30999");
  });

  it("applies ADD COLUMN from a later migration", async () => {
    const challenges = (await load()).tables.find((t) => t.name === "challenges");
    expect(challenges?.columns.find((c) => c.name === "type")?.default).toBe("'standard'");
  });

  it("reads a multi-line enum and a BETWEEN range", async () => {
    const challenges = (await load()).tables.find((t) => t.name === "challenges");
    const mem = challenges?.columns.find((c) => c.name === "mem_limit_mb");
    expect(betweenRange(mem?.check ?? "")).toEqual({ min: 16, max: 8192 });
    expect(mem?.default).toBe("256");
  });
});

describe("go metrics", () => {
  it("reads declarations, not every string with the prefix", async () => {
    const metrics = parseGoMetrics(
      "internal/metrics/metrics.go",
      await read("internal/metrics/metrics.go"),
    );
    expect(metrics.map((m) => m.name).sort()).toEqual([
      "osctf_http_requests_total",
      "osctf_instance_spawns_total",
      "osctf_ws_connections",
    ]);
    // The cookie name in the same file is not a metric and must not appear.
    expect(metrics.map((m) => m.name)).not.toContain("osctf_session");
  });

  it("reads kind, labels and help", async () => {
    const metrics = parseGoMetrics(
      "internal/metrics/metrics.go",
      await read("internal/metrics/metrics.go"),
    );
    expect(metrics.find((m) => m.name === "osctf_http_requests_total")).toMatchObject({
      kind: "Counter",
      vector: true,
      labels: ["route", "method", "status"],
    });
    expect(metrics.find((m) => m.name === "osctf_ws_connections")).toMatchObject({
      kind: "Gauge",
      vector: false,
      labels: [],
      help: "Current number of open WebSocket connections.",
    });
  });
});

describe("proto", () => {
  it("does not mistake a section divider for documentation", () => {
    const proto = parseProto(
      [
        "// Trailing note about the previous section.",
        "// ---------------------------------- Auth",
        "service Auth {",
        "  rpc Info(A) returns (A);",
        "}",
        "// ---------------------------------- Scoring",
        "// Turns solves into points.",
        "service Scoring {",
        "  rpc Info(A) returns (A);",
        "}",
      ].join("\n"),
    );
    expect(proto.services.map((s) => s.comment)).toEqual(["", "Turns solves into points."]);
  });

  it("reads services and their RPCs", async () => {
    const proto = parseProto(await read("internal/plugin/proto/plugin.proto"));
    expect(proto.package).toBe("osctf.plugin.v1");
    expect(proto.services.map((s) => s.name)).toEqual(["Auth", "Scoring"]);
    expect(proto.services[0]?.rpcs.map((r) => r.name)).toEqual([
      "Info",
      "Authenticate",
      "Begin",
    ]);
  });

  it("keeps the trailing comment, where capability names are declared", async () => {
    const proto = parseProto(await read("internal/plugin/proto/plugin.proto"));
    const authenticate = proto.services[0]?.rpcs.find((r) => r.name === "Authenticate");
    expect(authenticate?.comment).toContain('capability "password"');
  });

  it("does not swallow the message after a single-line one with a trailing comment", async () => {
    // `message BeginRequest { ... }  // host's callback URL` used to make the scan run
    // on and consume BeginResponse whole.
    const proto = parseProto(await read("internal/plugin/proto/plugin.proto"));
    const names = proto.messages.map((m) => m.name);
    expect(names).toContain("BeginRequest");
    expect(names).toContain("BeginResponse");
    expect(proto.messages.find((m) => m.name === "BeginResponse")?.fields.map((f) => f.name)).toEqual(
      ["authorize_url", "state"],
    );
  });

  it("reads repeated and map field types", async () => {
    const proto = parseProto(await read("internal/plugin/proto/plugin.proto"));
    const identity = proto.messages.find((m) => m.name === "Identity");
    expect(identity?.fields.find((f) => f.name === "claims")?.type).toBe("map<string,string>");
    expect(identity?.fields.find((f) => f.name === "email_verified")?.type).toBe("bool");
  });

  it("every RPC's input and output resolves to a parsed message", async () => {
    const proto = parseProto(await read("internal/plugin/proto/plugin.proto"));
    const known = new Set(proto.messages.map((m) => m.name));
    for (const service of proto.services) {
      for (const rpc of service.rpcs) {
        expect(known).toContain(rpc.input);
        expect(known).toContain(rpc.output);
      }
    }
  });
});

describe("excalidraw renderer", () => {
  const scene = async (): Promise<ExcalidrawScene> =>
    JSON.parse(await read("docs/architecture/00-fixture-flow.excalidraw")) as ExcalidrawScene;

  it("renders rectangles, arrows and text, and skips deleted elements", async () => {
    const { svg, elements } = renderExcalidrawSvg("fixture", await scene(), "Fixture");
    expect(elements).toBe(6); // seven in the file, one deleted
    expect(svg).toContain("<rect");
    expect(svg).toContain("<path");
    expect(svg).toContain("Platform");
    expect(svg).not.toContain('y="400"'); // the deleted rectangle
  });

  it("re-expresses neutral colours as currentColor so one asset serves both themes", async () => {
    const { svg } = renderExcalidrawSvg("fixture", await scene(), "Fixture");
    expect(svg).toContain("currentColor");
    // The authored accent carries meaning and is preserved.
    expect(svg).toContain("#1971c2");
  });

  it("carries an accessible title", async () => {
    const { svg } = renderExcalidrawSvg("fixture", await scene(), "Request flow");
    expect(svg).toContain('role="img"');
    expect(svg).toContain("<title id=\"dgm-title\">Request flow</title>");
  });

  it("refuses an element type it would otherwise drop silently", () => {
    expect(() =>
      renderExcalidrawSvg(
        "bad.excalidraw",
        { elements: [{ type: "freedraw", x: 0, y: 0, width: 1, height: 1 }] },
        "Bad",
      ),
    ).toThrow(UnsupportedElementError);
  });
});

describe("glob", () => {
  it("matches within a segment and across directories", () => {
    expect(globToRegExp("internal/**/*.go").test("internal/db/migrations/embed.go")).toBe(true);
    expect(globToRegExp("internal/**/*.go").test("internal/metrics.go")).toBe(true);
    expect(globToRegExp("internal/**/*.go").test("cmd/main.go")).toBe(false);
    expect(globToRegExp("docs/*.md").test("docs/a/b.md")).toBe(false);
    expect(globToRegExp("examples/challenges/*/challenge.yaml").test(
      "examples/challenges/demo-web/challenge.yaml",
    )).toBe(true);
  });
});
