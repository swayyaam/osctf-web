import type { McpTool, McpToolResult } from "../tool";
import { type ToolContext, ToolInputError, asArgs, requiredString } from "./context";

const OPERATING_SYSTEMS = ["linux", "macos", "windows"] as const;
type SetupOs = (typeof OPERATING_SYSTEMS)[number];

const USE_CASES = ["local-trial", "real-event"] as const;
type UseCase = (typeof USE_CASES)[number];

interface Args {
  readonly os: SetupOs;
  readonly useCase: UseCase;
}

/**
 * The correct install path for a given host and intent.
 *
 * This is the tool with the most capacity to cause harm, so it is the one written most
 * carefully. Two facts must survive every path through it:
 *
 *   - On macOS and Windows, per-team network isolation cannot be enforced and container
 *     challenges are refused. An agent told to "get it working" on such a host will
 *     otherwise find the override flag and set it, and one team will be able to reach
 *     another team's instance.
 *   - Asking for a REAL EVENT on a non-Linux host is not a configuration problem to work
 *     around. The answer is a different host, and the tool says so before it says anything
 *     else rather than burying it under instructions that appear to succeed.
 */
export class GetSetupInstructionsTool implements McpTool<Args> {
  readonly id = "get_setup_instructions";
  readonly description =
    "Get the correct OSCTF installation instructions for a given operating system and " +
    "intent. Always returns the per-team isolation caveat for non-Linux hosts, because " +
    "container challenges are refused there by design.";
  readonly inputSchema = {
    type: "object",
    properties: {
      os: {
        type: "string",
        enum: [...OPERATING_SYSTEMS],
        description: "The host operating system. Detect it rather than assuming.",
      },
      use_case: {
        type: "string",
        enum: [...USE_CASES],
        description:
          '"local-trial" for development or evaluation; "real-event" for a competition ' +
          "other people will connect to.",
      },
    },
    required: ["os", "use_case"],
    additionalProperties: false,
  } as const;

  constructor(private readonly ctx: ToolContext) {}

  parse(input: unknown): Args {
    const args = asArgs(input);
    const os = requiredString(args, "os").toLowerCase();
    const useCase = requiredString(args, "use_case").toLowerCase();

    if (!(OPERATING_SYSTEMS as readonly string[]).includes(os)) {
      throw new ToolInputError(`"os" must be one of: ${OPERATING_SYSTEMS.join(", ")}.`);
    }
    if (!(USE_CASES as readonly string[]).includes(useCase)) {
      throw new ToolInputError(`"use_case" must be one of: ${USE_CASES.join(", ")}.`);
    }
    return { os: os as SetupOs, useCase: useCase as UseCase };
  }

  execute(args: Args): Promise<McpToolResult> {
    const isLinux = args.os === "linux";
    const prompt = this.ctx.setupPrompts[args.os].replace(/\{\{SITE\}\}/g, this.ctx.siteUrl);

    const lead: string[] = [];

    if (!isLinux && args.useCase === "real-event") {
      lead.push(
        "STOP — THIS HOST CANNOT RUN A REAL EVENT.",
        "",
        "Per-team network isolation is enforced on native Linux Docker only. On Docker " +
          "Desktop a published host port is reachable across bridges, so one team can reach " +
          "another team's challenge container. OSCTF therefore REFUSES to start container " +
          "challenges here, and that refusal is correct.",
        "",
        "There is no configuration that fixes this. OSCTF_ALLOW_UNISOLATED_INSTANCES " +
          "overrides the refusal, and setting it for an event means the isolation guarantee " +
          "does not hold. Use a Linux host.",
        "",
        "Tell the user this before doing anything else. If they want to proceed anyway on " +
          "this machine, treat it as a local trial and say so explicitly.",
        "",
        "---",
        "",
      );
    } else if (!isLinux) {
      lead.push(
        "LOCAL TRIAL ON A NON-LINUX HOST.",
        "",
        "Standard challenges will work. Container challenges will be REFUSED, because " +
          "Docker Desktop cannot enforce per-team network isolation. That is the platform " +
          "behaving correctly, not a misconfiguration.",
        "",
        "Do not set OSCTF_ALLOW_UNISOLATED_INSTANCES without asking the user first, and " +
          "never carry it into a real event.",
        "",
        "---",
        "",
      );
    } else if (args.useCase === "real-event") {
      lead.push(
        "REAL EVENT ON LINUX — the supported configuration.",
        "",
        "Two things beyond the steps below. The platform mounts the host Docker socket, " +
          "which is root-equivalent: use a dedicated VM. And every concurrent challenge " +
          "instance takes one host port from the configured range, which is enforced by a " +
          "database constraint — check the arithmetic at " +
          `${this.ctx.siteUrl}/docs/sizing before the event.`,
        "",
        "---",
        "",
      );
    }

    return Promise.resolve({
      text:
        `${lead.join("\n")}${prompt}\n\n` +
        `Full install guide: ${this.ctx.siteUrl}/docs/install.md\n` +
        `Every configuration variable: ${this.ctx.siteUrl}/docs/configuration.md\n` +
        `Generated from OSCTF@${this.ctx.provenance.shortSha}.`,
    });
  }
}
