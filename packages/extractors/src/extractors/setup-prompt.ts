import { Extractor } from "../base";
import { parseConfigStruct, parseDotenv } from "../parse/go-config";
import type { SourceRepo } from "../repo";

const INSTALL = "docs/guides/install.md";
const ENV_EXAMPLE = ".env.example";
const CONFIG_GO = "internal/config/config.go";

export type SetupOs = "linux" | "macos" | "windows";

export interface SetupPromptArtifact {
  readonly sources: readonly string[];
  /** The clone URL the install guide uses, resolved to the real remote. */
  readonly repo: string;
  /** Health endpoint and the port it is served on, taken from the guide's own commands. */
  readonly healthUrl: string;
  /** The shipped admin password, so the prompt can name the exact value to replace. */
  readonly defaultAdminPassword: string;
  /** The env var that overrides the isolation refusal, and its default. */
  readonly unisolatedVar: { name: string; default: string | null };
  /** One complete, self-contained prompt per operating system. */
  readonly prompts: Readonly<Record<SetupOs, string>>;
}

const OS_LABEL: Record<SetupOs, string> = {
  linux: "Linux",
  macos: "macOS",
  windows: "Windows",
};

/**
 * Builds the "Set up with AI" payload — a complete prompt that takes a coding agent
 * from a clean machine to a running platform.
 *
 * The body is GENERATED from the install guide and `.env.example` rather than written
 * here, because the two facts most likely to go stale are exactly the two that matter:
 * the default admin password, and the name of the flag that disables per-team network
 * isolation. A prompt that names a password the repo no longer ships tells an agent to
 * look for something that is not there; one that misnames the isolation flag risks an
 * agent setting it.
 *
 * Per-OS variants exist because the correct instructions genuinely differ. On macOS and
 * Windows the platform REFUSES to start container challenges, and the prompt has to say
 * so and refuse to work around it without being asked.
 */
export class SetupPromptExtractor extends Extractor<SetupPromptArtifact> {
  readonly id = "setup-prompt";
  readonly name = "Set up with AI prompt";
  readonly sources = [INSTALL, ENV_EXAMPLE, CONFIG_GO];
  readonly output = "generated/setup-prompt.json";

  async extract(repo: SourceRepo): Promise<SetupPromptArtifact> {
    const install = await repo.read(INSTALL);
    const env = parseDotenv(await repo.read(ENV_EXAMPLE));
    const config = parseConfigStruct(await repo.read(CONFIG_GO));

    const unisolated = config.find((v) => v.name === "OSCTF_ALLOW_UNISOLATED_INSTANCES");
    if (!unisolated) {
      throw new Error(
        `${CONFIG_GO} no longer declares OSCTF_ALLOW_UNISOLATED_INSTANCES. The setup prompt warns ` +
          `an agent not to set it; naming a variable that does not exist would make the warning ` +
          `meaningless, so this fails rather than guessing a replacement.`,
      );
    }

    const defaultAdminPassword = env.get("OSCTF_ADMIN_PASSWORD") ?? "";
    if (defaultAdminPassword === "") {
      throw new Error(`${ENV_EXAMPLE} sets no OSCTF_ADMIN_PASSWORD to warn about.`);
    }

    // The health check the install guide itself tells an operator to run.
    const healthUrl =
      /curl\s+-fsS\s+(https?:\/\/\S*\/healthz)/.exec(install)?.[1] ?? "http://localhost:8080/healthz";

    const prompts = {} as Record<SetupOs, string>;
    for (const os of ["linux", "macos", "windows"] as const) {
      prompts[os] = buildPrompt({
        os,
        repo: repo.remote,
        healthUrl,
        defaultAdminPassword,
        unisolatedVar: unisolated.name,
      });
    }

    return {
      sources: this.sources,
      repo: repo.remote,
      healthUrl,
      defaultAdminPassword,
      unisolatedVar: { name: unisolated.name, default: unisolated.default },
      prompts,
    };
  }

  validate(result: SetupPromptArtifact): void {
    const problems: string[] = [];

    for (const [os, prompt] of Object.entries(result.prompts)) {
      if (prompt.length < 600) {
        problems.push(`the ${os} prompt is only ${String(prompt.length)} characters; it is truncated.`);
      }
      if (!prompt.includes(result.repo)) {
        problems.push(`the ${os} prompt does not contain the clone URL.`);
      }
      if (!prompt.includes(result.unisolatedVar.name)) {
        problems.push(`the ${os} prompt does not name ${result.unisolatedVar.name}.`);
      }
      if (!prompt.includes(result.defaultAdminPassword)) {
        problems.push(`the ${os} prompt does not name the default admin password to replace.`);
      }
    }

    // The whole reason for per-OS variants: the non-Linux ones must carry the refusal.
    for (const os of ["macos", "windows"] as const) {
      const prompt = result.prompts[os];
      if (!/refus/i.test(prompt)) {
        problems.push(
          `the ${OS_LABEL[os]} prompt does not tell the agent that container challenges are ` +
            `refused on this platform. That caveat is the entire reason the variants exist.`,
        );
      }
      if (!/do not set|without asking|confirm/i.test(prompt)) {
        problems.push(
          `the ${OS_LABEL[os]} prompt does not instruct the agent to ask before overriding the ` +
            `isolation gate.`,
        );
      }
    }

    // The Linux prompt is the only one that should carry the docker-gid step.
    if (!result.prompts.linux.includes("OSCTF_DOCKER_GID")) {
      problems.push("the Linux prompt omits the OSCTF_DOCKER_GID step; the platform cannot reach the daemon without it.");
    }
    if (result.prompts.macos.includes("OSCTF_DOCKER_GID")) {
      problems.push("the macOS prompt includes the Linux-only OSCTF_DOCKER_GID step.");
    }

    if (problems.length > 0) {
      throw new Error(
        `setup-prompt: ${String(problems.length)} problem(s):\n  - ${problems.join("\n  - ")}`,
      );
    }
  }
}

function buildPrompt(input: {
  os: SetupOs;
  repo: string;
  healthUrl: string;
  defaultAdminPassword: string;
  unisolatedVar: string;
}): string {
  const { os, repo, healthUrl, defaultAdminPassword, unisolatedVar } = input;
  const isLinux = os === "linux";
  const clone = repo.replace(/\.git$/, "");
  const dir = clone.split("/").pop() ?? "OSCTF";

  const isolation = isLinux
    ? `  - Per-team network isolation requires NATIVE LINUX Docker, which this host has. Do not
    set ${unisolatedVar}; the default refusal is what keeps one team out
    of another team's instance.`
    : `  - Per-team network isolation is enforced on NATIVE LINUX Docker only. On Docker Desktop
    (${OS_LABEL[os]}) container challenges are REFUSED by design, and that refusal is correct.
    Do not set ${unisolatedVar} unless I confirm this is a local trial —
    with it on, one team can reach another team's instance. Ask me first, every time.`;

  // Built as a list so the numbering is right for each host rather than carrying a
  // "skip step 5" line, which just tells an agent about a step it was never given.
  const steps = [
    "Confirm the Docker daemon is running and report its version.",
    `git clone ${clone} && cd ${dir}`,
    "cp .env.example .env",
    "Set OSCTF_ADMIN_PASSWORD to a strong generated value and show it to me once.",
    ...(isLinux
      ? [
          "Record the Docker socket's group id so the platform can reach the daemon:\n     " +
            `echo "OSCTF_DOCKER_GID=$(stat -c '%g' /var/run/docker.sock)" >> .env`,
        ]
      : []),
    "docker compose up -d --build --wait",
    `Verify ${healthUrl} responds, then report the admin login URL.`,
  ]
    .map((step, i) => `  ${String(i + 1)}. ${step}`)
    .join("\n");

  const closing = isLinux
    ? ""
    : `
Expect this: challenges of kind "standard" will work, and container challenges will be
refused at deploy time. That is the platform behaving correctly on ${OS_LABEL[os]}, not a
misconfiguration to fix. A real event needs a Linux host.
`;

  return `You are setting up OSCTF, an open-source platform for hosting cybersecurity
competitions, on my ${OS_LABEL[os]} machine.

Canonical documentation — fetch these before you act:
  {{SITE}}/llms.txt                 index of all docs
  {{SITE}}/docs/install.md          full install guide
  {{SITE}}/docs/configuration.md    every environment variable

Critical constraints you must respect:
${isolation}
  - The platform mounts the host Docker socket. That is root-equivalent access to the
    host. Warn me if this is not a dedicated VM.
  - The default admin password is \`${defaultAdminPassword}\` and MUST be changed before the
    platform is reachable by anyone.

Steps:
${steps}

Ask before anything destructive. Report what you actually verified, not what you expect
to have happened.
${closing}`;
}
