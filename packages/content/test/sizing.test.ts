import { describe, expect, it } from "vitest";

import { type SizingInputs, type SizingLimits, calculateSizing } from "../src/sizing";

/** The real platform's limits, as the sync extracts them. */
const LIMITS: SizingLimits = {
  portRangeStart: 30000,
  portRangeEnd: 32767,
  memLimitMbMin: 16,
  memLimitMbMax: 8192,
  cpuMillisMin: 100,
  cpuMillisMax: 8000,
  wsMaxConns: 20000,
  platformMemoryGb: 4,
};

const base: SizingInputs = {
  hostMemoryGb: 64,
  hostVcpu: 16,
  teams: 40,
  containerChallenges: 6,
  quota: 3,
  avgMemLimitMb: 256,
  avgCpuMillis: 500,
  scoreboardViewers: 200,
};

const ids = (r: ReturnType<typeof calculateSizing>): string[] => r.warnings.map((w) => w.id);

describe("calculateSizing", () => {
  it("takes whichever of quota and challenge count binds first", () => {
    // 40 teams × quota 3 = 120, and 6 challenges × 40 teams = 240. The quota binds.
    expect(calculateSizing(base, LIMITS).peakContainers).toBe(120);
    // With only 2 container challenges, the challenge count binds instead.
    expect(calculateSizing({ ...base, containerChallenges: 2 }, LIMITS).peakContainers).toBe(80);
  });

  it("derives memory, ports and CPU from the peak", () => {
    const r = calculateSizing(base, LIMITS);
    expect(r.peakMemoryMb).toBe(120 * 256);
    expect(r.portsUsed).toBe(120);
    expect(r.portsAvailable).toBe(2768);
    expect(r.vcpuRequired).toBe(60);
  });

  it("is quiet when the plan fits", () => {
    const r = calculateSizing({ ...base, teams: 10, hostVcpu: 32 }, LIMITS);
    expect(r.warnings).toEqual([]);
  });

  it("blocks when the port range cannot hold the peak", () => {
    // 2000 teams × quota 3 = 6000 instances against 2768 ports.
    const r = calculateSizing({ ...base, teams: 2000, containerChallenges: 10 }, LIMITS);
    expect(ids(r)).toContain("ports");
    expect(r.warnings.find((w) => w.id === "ports")?.severity).toBe("blocking");
    // The message must say WHY it is hard, or an operator will try to push past it.
    expect(r.warnings.find((w) => w.id === "ports")?.message).toMatch(/CHECK constraint/);
  });

  it("blocks when challenge containers alone exceed host memory", () => {
    const r = calculateSizing({ ...base, hostMemoryGb: 8, avgMemLimitMb: 1024 }, LIMITS);
    expect(ids(r)).toContain("memory");
  });

  it("cautions rather than blocks on oversubscribed CPU, because limits are ceilings", () => {
    const r = calculateSizing({ ...base, hostVcpu: 2 }, LIMITS);
    expect(r.warnings.find((w) => w.id === "cpu")?.severity).toBe("caution");
  });

  it("blocks a mem_limit_mb the database would reject", () => {
    expect(ids(calculateSizing({ ...base, avgMemLimitMb: 9000 }, LIMITS))).toContain(
      "mem-limit-range",
    );
    expect(ids(calculateSizing({ ...base, avgMemLimitMb: 8 }, LIMITS))).toContain(
      "mem-limit-range",
    );
  });

  it("blocks a cpu_millis the database would reject", () => {
    expect(ids(calculateSizing({ ...base, avgCpuMillis: 50 }, LIMITS))).toContain(
      "cpu-millis-range",
    );
  });

  it("warns that the WebSocket cap is clamped rather than granted", () => {
    const r = calculateSizing({ ...base, scoreboardViewers: 25_000 }, LIMITS);
    expect(r.warnings.find((w) => w.id === "ws")?.message).toMatch(/RLIMIT_NOFILE/);
  });

  it("mentions file descriptors well before the cap is reached", () => {
    expect(ids(calculateSizing({ ...base, scoreboardViewers: 4000 }, LIMITS))).toContain("ws-fds");
  });

  it("treats nonsense input as zero rather than producing NaN", () => {
    const r = calculateSizing({ ...base, teams: Number.NaN, quota: -3 }, LIMITS);
    expect(r.peakContainers).toBe(0);
    expect(Number.isFinite(r.peakMemoryGb)).toBe(true);
  });
});
