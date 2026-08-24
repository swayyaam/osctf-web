"use client";

import { type SizingInputs, type SizingLimits, calculateSizing } from "@osctf/content";
import { Input } from "@osctf/ui";
import { useMemo, useState } from "react";

/**
 * A plain form and some numbers.
 *
 * No chart. A chart of six derived scalars is decoration, and the thing an operator
 * actually needs is the formula next to the number so they can check the arithmetic
 * against their own host rather than trust it.
 *
 * Every limit it measures against is passed in from the sync artifacts — the port range is
 * a database CHECK, the memory bounds are another, and the WebSocket cap is a default that
 * gets clamped at startup. None of them is written here.
 */
export function SizingCalculator({ limits }: { limits: SizingLimits }): React.JSX.Element {
  const [inputs, setInputs] = useState<SizingInputs>({
    hostMemoryGb: 32,
    hostVcpu: 8,
    teams: 40,
    containerChallenges: 6,
    quota: 3,
    avgMemLimitMb: 256,
    avgCpuMillis: 500,
    scoreboardViewers: 200,
  });

  const result = useMemo(() => calculateSizing(inputs, limits), [inputs, limits]);

  const field = (
    key: keyof SizingInputs,
    label: string,
    hint?: string,
  ): React.JSX.Element => (
    <div key={key} className="border-t border-border pt-2">
      <label htmlFor={`sizing-${key}`} className="block text-xs text-muted-foreground">
        {label}
      </label>
      <Input
        id={`sizing-${key}`}
        type="number"
        inputMode="numeric"
        min={0}
        value={String(inputs[key])}
        onChange={(e) => {
          setInputs((prev) => ({ ...prev, [key]: Number(e.target.value) }));
        }}
      />
      {hint ? <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p> : null}
    </div>
  );

  const output = (label: string, value: string, formula: string): React.JSX.Element => (
    <div key={label} className="border-t border-border pt-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-mono text-base">{value}</dd>
      <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">{formula}</p>
    </div>
  );

  return (
    <div className="not-prose my-8 max-w-none">
      <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
        {field("hostMemoryGb", "Host memory (GB)")}
        {field("hostVcpu", "Host vCPU")}
        {field("teams", "Teams")}
        {field("containerChallenges", "Container challenges", "Standard challenges cost nothing here")}
        {field("quota", "Instances per team", "OSCTF_TEAM_INSTANCE_QUOTA")}
        {field("avgMemLimitMb", "Average mem_limit_mb", `${String(limits.memLimitMbMin)}–${String(limits.memLimitMbMax)}`)}
        {field("avgCpuMillis", "Average cpu_millis", `${String(limits.cpuMillisMin)}–${String(limits.cpuMillisMax)}`)}
        {field("scoreboardViewers", "Live scoreboard viewers", "Each one is a file descriptor")}
      </div>

      <dl className="mt-8 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
        {output(
          "Peak containers",
          String(result.peakContainers),
          "min(teams × quota, challenges × teams)",
        )}
        {output(
          "Peak memory",
          `${result.peakMemoryGb.toFixed(1)} GB`,
          "containers × avg mem_limit_mb",
        )}
        {output(
          "Ports used",
          `${String(result.portsUsed)} / ${String(result.portsAvailable)}`,
          `${String(limits.portRangeStart)}–${String(limits.portRangeEnd)}`,
        )}
        {output(
          "Memory headroom",
          `${result.headroomGb.toFixed(1)} GB`,
          `host − containers − ${String(limits.platformMemoryGb)} GB stack`,
        )}
      </dl>

      <div className="mt-8">
        {result.warnings.length === 0 ? (
          <p className="border-t border-border pt-3 text-sm text-muted-foreground">
            This plan fits, against the limits the platform actually enforces.
          </p>
        ) : (
          <ul className="space-y-3">
            {result.warnings.map((warning) => (
              <li
                key={warning.id}
                className={
                  warning.severity === "blocking"
                    ? "border-l-2 border-foreground pl-4 text-sm"
                    : "border-l-2 border-border pl-4 text-sm text-muted-foreground"
                }
              >
                <strong className="text-foreground">
                  {warning.severity === "blocking" ? "Will not work." : "Worth checking."}
                </strong>{" "}
                {warning.message}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
