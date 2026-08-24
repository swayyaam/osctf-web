"use client";

import { Button } from "@osctf/ui";
import { useState, useSyncExternalStore } from "react";

import { CopyButton } from "./copy-button";

type SetupOs = "linux" | "macos" | "windows";

const LABELS: Record<SetupOs, string> = { linux: "Linux", macos: "macOS", windows: "Windows" };

/**
 * The headline feature: copies a complete, self-contained setup prompt for a coding agent.
 *
 * The body is GENERATED at sync time from the install guide and `.env.example`, so the two
 * facts most likely to go stale are the two it cannot get wrong — the default admin
 * password, and the name of the flag that disables per-team network isolation. A prompt
 * naming a password the repo no longer ships sends an agent looking for something that is
 * not there; one misnaming the isolation flag risks an agent setting it.
 *
 * The OS selector defaults to the visitor's own platform, because the correct instructions
 * genuinely differ: on macOS and Windows container challenges are refused, and the prompt
 * has to say so and refuse to work around it without being asked.
 */
/**
 * The visitor's platform, read once.
 *
 * `useSyncExternalStore` rather than an effect that calls `setState`: the value never
 * changes, so an effect would exist solely to cascade one render, and React reports that
 * as a fault. The server snapshot is Linux, which is also the supported host — so the
 * pre-hydration paint is the right answer more often than any other default.
 */
const noop = (): (() => void) => () => undefined;
const detectOs = (): SetupOs => {
  const agent = navigator.userAgent.toLowerCase();
  if (agent.includes("mac")) return "macos";
  if (agent.includes("win")) return "windows";
  return "linux";
};

export function SetupWithAi({
  prompts,
}: {
  prompts: Readonly<Record<SetupOs, string>>;
}): React.JSX.Element {
  const serverOs = (): SetupOs => "linux";
  const detected = useSyncExternalStore(noop, detectOs, serverOs);
  const [chosen, setChosen] = useState<SetupOs | null>(null);
  const os = chosen ?? detected;
  const setOs = setChosen;

  return (
    <div className="not-prose my-6">
      <div className="flex flex-wrap items-center gap-2">
        <CopyButton
          payload={prompts[os]}
          label={`Copy setup prompt for ${LABELS[os]}`}
          copiedLabel="Copied — paste it into your agent"
          variant="solid"
        />
        <div
          role="group"
          aria-label="Operating system"
          className="flex items-center gap-1 text-xs"
        >
          {(Object.keys(LABELS) as SetupOs[]).map((option) => (
            <Button
              key={option}
              type="button"
              size="sm"
              variant={option === os ? "outline" : "ghost"}
              aria-pressed={option === os}
              onClick={() => {
                setOs(option);
              }}
            >
              {LABELS[option]}
            </Button>
          ))}
        </div>
      </div>

      {/*
        The height is reserved whether or not the caveat is shown. The server renders Linux
        and the client may switch to macOS after hydration, and letting a paragraph appear
        at that moment moves everything below it — a layout shift for a change the reader
        did not ask for.
      */}
      <div className="mt-3 min-h-[3.25rem]">
      {os === "linux" ? null : (
        <p className="border-l-2 border-border pl-4 text-sm text-muted-foreground">
          <strong className="text-foreground">On {LABELS[os]}, container challenges are refused.</strong>{" "}
          Per-team network isolation cannot be enforced on Docker Desktop, so the platform fails
          closed. The copied prompt says so and tells the agent to ask before overriding it.
        </p>
      )}
      </div>
    </div>
  );
}
