import { describe, expect, it } from "vitest";

import {
  compareOperations,
  configGroup,
  constraintSummary,
  groupBy,
  metricSubsystem,
  operationSlug,
  parseDuration,
} from "../src/reference";

describe("parseDuration", () => {
  it("reads a Go duration and says it in units a person plans around", () => {
    // 2160h is correct and useless to read: nobody budgets a token in hours.
    expect(parseDuration("2160h")).toMatchObject({ seconds: 7_776_000, human: "90 days" });
    expect(parseDuration("168h")).toMatchObject({ human: "7 days" });
    expect(parseDuration("3600s")).toMatchObject({ human: "1 hour" });
    expect(parseDuration("1800s")).toMatchObject({ human: "30 minutes" });
    expect(parseDuration("14400s")).toMatchObject({ human: "4 hours" });
  });

  it("adds nothing when the literal already reads as seconds", () => {
    expect(parseDuration("5s")?.human).toBeNull();
    expect(parseDuration("30s")?.human).toBeNull();
  });

  it("handles a compound duration", () => {
    expect(parseDuration("1h30m")?.seconds).toBe(5400);
  });

  it("returns null for something that is not a duration", () => {
    expect(parseDuration("change-me-now")).toBeNull();
    expect(parseDuration("")).toBeNull();
  });
});

describe("grouping", () => {
  it("puts a metric in the subsystem an operator would look under", () => {
    expect(metricSubsystem("osctf_ws_connections")).toBe("WebSocket");
    expect(metricSubsystem("osctf_plugin_call_duration_seconds")).toBe("Plugins");
    expect(metricSubsystem("osctf_scoreboard_stale_reads_total")).toBe("Scoreboard");
    expect(metricSubsystem("osctf_unadopted_networks")).toBe("Reconciliation");
    expect(metricSubsystem("osctf_team_instances")).toBe("Instances");
  });

  it("puts a configuration variable in the operator's own vocabulary", () => {
    expect(configGroup("OSCTF_INSTANCE_TTL")).toBe("Instances");
    expect(configGroup("OSCTF_ALLOW_UNISOLATED_INSTANCES")).toBe("Instances");
    expect(configGroup("OSCTF_WS_MAX_CONNS")).toBe("Live scoreboard");
    expect(configGroup("OSCTF_PLUGIN_MAX_INFLIGHT")).toBe("Plugins");
    expect(configGroup("OSCTF_TOKEN_MAX_TTL")).toBe("API tokens");
    expect(configGroup("OSCTF_DATABASE_URL")).toBe("Datastores");
  });

  it("preserves first-seen order", () => {
    expect(groupBy(["b1", "a1", "b2"], (s) => s[0] ?? "")).toEqual([
      ["b", ["b1", "b2"]],
      ["a", ["a1"]],
    ]);
  });
});

describe("constraintSummary", () => {
  it("drops the variable name, which is already the row it sits in", () => {
    expect(
      constraintSummary(["OSCTF_TEAM_INSTANCE_QUOTA must be >= 1"], "OSCTF_TEAM_INSTANCE_QUOTA"),
    ).toBe("must be >= 1");
  });

  it("joins several rules", () => {
    expect(
      constraintSummary(
        ["OSCTF_INSTANCE_TTL must be >= 0", "OSCTF_INSTANCE_MAX_TTL must be >= OSCTF_INSTANCE_TTL"],
        "OSCTF_INSTANCE_TTL",
      ),
    ).toContain(" · ");
  });

  it("is empty when there are no rules, rather than saying 'none'", () => {
    expect(constraintSummary([], "OSCTF_X")).toBe("");
  });
});

describe("operations", () => {
  it("sorts by path, then by a method order somebody reads in", () => {
    const ops = [
      { path: "/b", method: "GET" },
      { path: "/a", method: "DELETE" },
      { path: "/a", method: "GET" },
      { path: "/a", method: "POST" },
    ];
    expect([...ops].sort(compareOperations).map((o) => `${o.method} ${o.path}`)).toEqual([
      "GET /a",
      "POST /a",
      "DELETE /a",
      "GET /b",
    ]);
  });

  it("makes a stable anchor from a templated path", () => {
    expect(operationSlug("POST", "/api/v1/challenges/{slug}/submit")).toBe(
      "post-api-v1-challenges-slug-submit",
    );
  });
});
