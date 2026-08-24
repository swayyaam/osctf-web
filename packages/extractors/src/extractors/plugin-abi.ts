import { Extractor } from "../base";
import { type ProtoFile, parseProto } from "../parse/proto";
import type { SourceRepo } from "../repo";

const PROTO = "internal/plugin/proto/plugin.proto";
const REGISTRAR = "cmd/platform/plugin_registrar.go";

export interface PluginAbiArtifact {
  readonly source: string;
  readonly proto: ProtoFile;
  /**
   * Which plugin types the host actually wires up, read from the registrar's dispatch.
   *
   * A service existing in the proto does NOT mean the host can load a plugin that
   * serves it. Checking the registrar is the difference between "auth plugins are
   * specified" and "auth plugins work", and the site must not blur the two.
   */
  readonly wiredTypes: readonly string[];
  /** Capability strings a plugin may advertise, taken from the RPC comments. */
  readonly capabilities: readonly string[];
}

export interface PluginAbiExtractorOptions {
  /** Services the interfaces page documents. A missing one is a broken parse, not news. */
  readonly requiredServices?: readonly string[];
}

/**
 * The plugin ABI: four services, their RPCs, and the messages they exchange.
 *
 * It also answers a question the brief flagged as open — whether auth plugins are wired
 * up or merely specified — by reading the registrar's dispatch rather than assuming.
 */
export class PluginAbiExtractor extends Extractor<PluginAbiArtifact> {
  readonly id = "plugin-abi";
  readonly name = "Plugin ABI";
  readonly sources = [PROTO, REGISTRAR];
  readonly output = "generated/plugin-abi.json";

  readonly #requiredServices: readonly string[];

  constructor(options: PluginAbiExtractorOptions = {}) {
    super();
    this.#requiredServices = options.requiredServices ?? [
      "Auth",
      "ChallengeType",
      "Notification",
      "Scoring",
    ];
  }

  async extract(repo: SourceRepo): Promise<PluginAbiArtifact> {
    const proto = parseProto(await repo.read(PROTO));
    const registrar = await repo.read(REGISTRAR);

    // The registrar dispatches on a plugin-type string inside Register(). Reading the
    // case labels is how we know what the host will actually accept.
    const registerBody =
      /func\s*\([^)]*\)\s*Register\([^)]*\)\s*error\s*\{([\s\S]*?)\n\}/.exec(registrar)?.[1] ?? "";
    const wiredTypes = [...registerBody.matchAll(/case\s+"([a-z_]+)"\s*:/g)]
      .map((m) => m[1] ?? "")
      .sort();

    const capabilities = [
      ...new Set(
        proto.services
          .flatMap((s) => s.rpcs)
          .flatMap((r) => [...r.comment.matchAll(/capability\s+"([a-z_]+)"/g)].map((m) => m[1] ?? "")),
      ),
    ].sort();

    return { source: PROTO, proto, wiredTypes, capabilities };
  }

  validate(result: PluginAbiArtifact): void {
    const problems: string[] = [];
    const { services, messages } = result.proto;

    if (services.length === 0) problems.push(`no services parsed from ${PROTO}.`);

    const found = services.map((s) => s.name).sort();
    const missing = this.#requiredServices.filter((e) => !found.includes(e));
    if (missing.length > 0) {
      problems.push(
        `service(s) missing from the parse: ${missing.join(", ")}. Expected ` +
          `${this.#requiredServices.join(", ")}; found ${found.join(", ") || "none"}.`,
      );
    }

    for (const service of services) {
      if (service.rpcs.length === 0) {
        problems.push(`service ${service.name} parsed with no RPCs.`);
      }
    }

    // Every RPC's input and output must resolve to a message in the same file, or the
    // reference page would link to a type that is not documented anywhere.
    const known = new Set(messages.map((m) => m.name));
    for (const service of services) {
      for (const rpc of service.rpcs) {
        for (const type of [rpc.input, rpc.output]) {
          if (!known.has(type)) {
            problems.push(
              `${service.name}.${rpc.name} references message "${type}", which was not parsed ` +
                `from ${PROTO}. The page would show an undefined type.`,
            );
          }
        }
      }
    }

    if (result.wiredTypes.length === 0) {
      problems.push(
        `no plugin types found in ${REGISTRAR}'s dispatch. Without them the site cannot tell a ` +
          `specified plugin interface from a working one, which is the distinction that matters most.`,
      );
    }

    if (problems.length > 0) {
      throw new Error(
        `plugin-abi: ${String(problems.length)} problem(s):\n  - ${problems.join("\n  - ")}`,
      );
    }
  }
}
