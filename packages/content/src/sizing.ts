/**
 * Capacity arithmetic for an event.
 *
 * Pure functions with the limits passed IN rather than baked in, because every one of
 * those limits is extracted from the platform at sync time — the host port range is a
 * database check constraint, the memory bounds are another, and the WebSocket cap is a
 * configuration default that gets clamped at startup. Hard-coding any of them here would
 * reintroduce exactly the drift the pipeline exists to prevent.
 */

export interface SizingInputs {
  /** Host memory in gigabytes. */
  readonly hostMemoryGb: number;
  readonly hostVcpu: number;
  readonly teams: number;
  /** Container challenges a team could have running at once, before the quota applies. */
  readonly containerChallenges: number;
  /** `OSCTF_TEAM_INSTANCE_QUOTA`. */
  readonly quota: number;
  /** Average `mem_limit_mb` across the container challenges. */
  readonly avgMemLimitMb: number;
  /** Average `cpu_millis` across the container challenges. */
  readonly avgCpuMillis: number;
  /** Expected simultaneous live scoreboard viewers. */
  readonly scoreboardViewers: number;
}

/** The platform limits this calculation is measured against, all extracted at sync time. */
export interface SizingLimits {
  readonly portRangeStart: number;
  readonly portRangeEnd: number;
  readonly memLimitMbMin: number;
  readonly memLimitMbMax: number;
  readonly cpuMillisMin: number;
  readonly cpuMillisMax: number;
  /** `OSCTF_WS_MAX_CONNS` default. A ceiling, not a promise — it is clamped at startup. */
  readonly wsMaxConns: number;
  /** Memory the platform stack itself needs, in gigabytes. */
  readonly platformMemoryGb: number;
}

export interface SizingWarning {
  readonly id: string;
  readonly severity: "blocking" | "caution";
  readonly message: string;
}

export interface SizingResult {
  /** `min(teams × quota, containerChallenges × teams)`. */
  readonly peakContainers: number;
  readonly peakMemoryMb: number;
  readonly peakMemoryGb: number;
  /** One host port per concurrent instance. */
  readonly portsUsed: number;
  readonly portsAvailable: number;
  /** Total cpu_millis at peak, against 1000 per vCPU. */
  readonly peakCpuMillis: number;
  readonly vcpuRequired: number;
  /** Memory left for the platform stack after challenge containers. */
  readonly headroomGb: number;
  readonly warnings: readonly SizingWarning[];
}

const clampPositive = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);

export function calculateSizing(inputs: SizingInputs, limits: SizingLimits): SizingResult {
  const teams = clampPositive(inputs.teams);
  const quota = clampPositive(inputs.quota);
  const challenges = clampPositive(inputs.containerChallenges);

  // A team cannot run more instances than the quota, and cannot run more than there are
  // container challenges to run. Whichever binds first is the real peak.
  const peakContainers = Math.min(teams * quota, challenges * teams);

  const peakMemoryMb = peakContainers * clampPositive(inputs.avgMemLimitMb);
  const peakMemoryGb = peakMemoryMb / 1024;
  const peakCpuMillis = peakContainers * clampPositive(inputs.avgCpuMillis);

  const portsAvailable = limits.portRangeEnd - limits.portRangeStart + 1;
  const headroomGb = clampPositive(inputs.hostMemoryGb) - peakMemoryGb - limits.platformMemoryGb;

  const warnings: SizingWarning[] = [];

  if (peakContainers > portsAvailable) {
    warnings.push({
      id: "ports",
      severity: "blocking",
      message:
        `${String(peakContainers)} concurrent instances need ${String(peakContainers)} host ports, ` +
        `and the range ${String(limits.portRangeStart)}–${String(limits.portRangeEnd)} provides ` +
        `${String(portsAvailable)}. This is a database CHECK constraint, so allocation past it ` +
        `fails rather than degrading — lower the quota, ship fewer container challenges, or widen ` +
        `the range on both the configuration and the firewall.`,
    });
  } else if (peakContainers > portsAvailable * 0.8) {
    warnings.push({
      id: "ports-tight",
      severity: "caution",
      message:
        `${String(peakContainers)} of ${String(portsAvailable)} ports at peak leaves little room ` +
        `for a stuck instance holding a port until the reaper clears it.`,
    });
  }

  if (headroomGb < 0) {
    warnings.push({
      id: "memory",
      severity: "blocking",
      message:
        `Challenge containers alone need ${peakMemoryGb.toFixed(1)} GB at peak, and the platform ` +
        `stack needs about ${String(limits.platformMemoryGb)} GB on top. This host has ` +
        `${String(inputs.hostMemoryGb)} GB.`,
    });
  } else if (headroomGb < 1) {
    warnings.push({
      id: "memory-tight",
      severity: "caution",
      message:
        `Under 1 GB of headroom after challenge containers and the platform stack. Postgres and ` +
        `Redis will be the first to suffer, and both are on the scoreboard's path.`,
    });
  }

  const vcpuRequired = peakCpuMillis / 1000;
  if (vcpuRequired > clampPositive(inputs.hostVcpu)) {
    warnings.push({
      id: "cpu",
      severity: "caution",
      message:
        `Peak container CPU reservation is ${vcpuRequired.toFixed(1)} vCPU against ` +
        `${String(inputs.hostVcpu)} on the host. Limits are ceilings rather than reservations, so ` +
        `this oversubscribes rather than fails — but a CPU-bound challenge will feel it.`,
    });
  }

  if (inputs.avgMemLimitMb < limits.memLimitMbMin || inputs.avgMemLimitMb > limits.memLimitMbMax) {
    warnings.push({
      id: "mem-limit-range",
      severity: "blocking",
      message:
        `mem_limit_mb must be between ${String(limits.memLimitMbMin)} and ` +
        `${String(limits.memLimitMbMax)}; the database rejects anything outside that, so a ` +
        `challenge authored with this value cannot be saved.`,
    });
  }

  if (inputs.avgCpuMillis < limits.cpuMillisMin || inputs.avgCpuMillis > limits.cpuMillisMax) {
    warnings.push({
      id: "cpu-millis-range",
      severity: "blocking",
      message:
        `cpu_millis must be between ${String(limits.cpuMillisMin)} and ` +
        `${String(limits.cpuMillisMax)}, enforced by the same constraint.`,
    });
  }

  if (inputs.scoreboardViewers > limits.wsMaxConns) {
    warnings.push({
      id: "ws",
      severity: "caution",
      message:
        `${String(inputs.scoreboardViewers)} viewers exceeds the OSCTF_WS_MAX_CONNS default of ` +
        `${String(limits.wsMaxConns)}. Note that the configured value is itself clamped at ` +
        `startup to a share of RLIMIT_NOFILE, so raise the host's file-descriptor limit first.`,
    });
  } else if (inputs.scoreboardViewers > 1000) {
    warnings.push({
      id: "ws-fds",
      severity: "caution",
      message:
        `Every live viewer is a file descriptor. At ${String(inputs.scoreboardViewers)} viewers, ` +
        `set the host limit explicitly (LimitNOFILE=65536 is a reasonable start) rather than ` +
        `relying on the default.`,
    });
  }

  return {
    peakContainers,
    peakMemoryMb,
    peakMemoryGb,
    portsUsed: peakContainers,
    portsAvailable,
    peakCpuMillis,
    vcpuRequired,
    headroomGb,
    warnings,
  };
}
