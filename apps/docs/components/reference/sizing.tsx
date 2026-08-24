import type { SizingLimits } from "@osctf/content";

import { SizingCalculator } from "@/components/sizing-calculator";
import { configVar, generated } from "@/lib/generated";

/**
 * Supplies the calculator with the limits the platform actually enforces.
 *
 * Every one of these is read from a sync artifact rather than written here: the port range
 * and the resource bounds are database CHECK constraints, and the WebSocket cap is a
 * configuration default. If the platform widens any of them, this page moves with it.
 */
export function Sizing(): React.JSX.Element {
  const range = (column: string): { min: number; max: number } => {
    const found = generated.schema.ranges.find(
      (r) => r.table === "challenges" && r.column === column,
    );
    if (!found) {
      throw new Error(
        `sizing: the schema no longer constrains challenges.${column}. The calculator would ` +
          `invent a limit, so this fails instead.`,
      );
    }
    return { min: found.min, max: found.max };
  };

  const mem = range("mem_limit_mb");
  const cpu = range("cpu_millis");

  const limits: SizingLimits = {
    portRangeStart: Number(configVar("OSCTF_PORT_RANGE_START").default ?? 0),
    portRangeEnd: Number(configVar("OSCTF_PORT_RANGE_END").default ?? 0),
    memLimitMbMin: mem.min,
    memLimitMbMax: mem.max,
    cpuMillisMin: cpu.min,
    cpuMillisMax: cpu.max,
    wsMaxConns: Number(configVar("OSCTF_WS_MAX_CONNS").default ?? 0),
    // The install guide's own figure for the platform stack at around 100 participants.
    platformMemoryGb: 4,
  };

  return <SizingCalculator limits={limits} />;
}
