/**
 * Parses `internal/plugin/proto/plugin.proto` into services, RPCs and messages.
 *
 * The plugin ABI is the contract a third party writes against, so the reference page
 * for it must be the proto file rather than a description of the proto file. The
 * trailing comments matter as much as the signatures: `rpc Authenticate(...) returns
 * (Identity); // capability "password"` is where the capability names are defined, and
 * a hand-written page loses them.
 */

export interface ProtoField {
  readonly name: string;
  readonly type: string;
  readonly number: number;
  readonly repeated: boolean;
  readonly comment: string;
}

export interface ProtoMessage {
  readonly name: string;
  readonly fields: readonly ProtoField[];
  readonly comment: string;
  readonly line: number;
}

export interface ProtoRpc {
  readonly name: string;
  readonly input: string;
  readonly output: string;
  /** Trailing comment, which is where capability names are declared. */
  readonly comment: string;
  readonly line: number;
}

export interface ProtoService {
  readonly name: string;
  readonly rpcs: readonly ProtoRpc[];
  readonly comment: string;
  readonly line: number;
}

export interface ProtoFile {
  readonly package: string;
  readonly services: readonly ProtoService[];
  readonly messages: readonly ProtoMessage[];
}

/** `// ------ Auth`: a divider between sections of the file. It documents nothing. */
const DIVIDER = /^\s*\/\/\s*-{4,}/;

const stripComment = (line: string): string => line.replace(/^\s*\/\/ ?/, "").trimEnd();

function joinDoc(lines: readonly string[]): string {
  return lines
    .map((l) => l.trim())
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

const trailing = (line: string): string => /\/\/\s*(.+)$/.exec(line)?.[1]?.trim() ?? "";

function parseFields(body: string): ProtoField[] {
  const out: ProtoField[] = [];
  // `map<string, string> config = 1;` and `repeated string names = 1;` and `bool ok = 2;`
  const re =
    /(?:^|\n)\s*(repeated\s+)?((?:map\s*<[^>]*>)|[\w.]+)\s+([a-z_]\w*)\s*=\s*(\d+)\s*;([^\n]*)/g;
  for (const m of body.matchAll(re)) {
    out.push({
      name: m[3] ?? "",
      type: (m[2] ?? "").replace(/\s+/g, ""),
      number: Number(m[4]),
      repeated: m[1] !== undefined,
      comment: trailing(m[5] ?? ""),
    });
  }
  return out;
}

export function parseProto(source: string): ProtoFile {
  const lines = source.split("\n");
  const services: ProtoService[] = [];
  const messages: ProtoMessage[] = [];
  let pending: string[] = [];

  const pkg = /^\s*package\s+([\w.]+)\s*;/m.exec(source)?.[1] ?? "";

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? "";

    if (DIVIDER.test(line)) {
      // Whatever came before it belongs to the section it closes.
      pending = [];
      continue;
    }

    if (/^\s*\/\//.test(line)) {
      pending.push(stripComment(line));
      continue;
    }

    const service = /^\s*service\s+(\w+)\s*\{/.exec(line);
    if (service) {
      const rpcs: ProtoRpc[] = [];
      let j = i + 1;
      let rpcDoc: string[] = [];
      for (; j < lines.length && !/^\s*\}/.test(lines[j] ?? ""); j += 1) {
        const inner = lines[j] ?? "";
        if (/^\s*\/\//.test(inner)) {
          rpcDoc.push(stripComment(inner));
          continue;
        }
        const rpc = /^\s*rpc\s+(\w+)\s*\(\s*([\w.]+)\s*\)\s*returns\s*\(\s*([\w.]+)\s*\)/.exec(
          inner,
        );
        if (rpc) {
          const note = trailing(inner);
          rpcs.push({
            name: rpc[1] ?? "",
            input: rpc[2] ?? "",
            output: rpc[3] ?? "",
            comment: joinDoc([...rpcDoc, ...(note ? [note] : [])]),
            line: j + 1,
          });
        }
        rpcDoc = [];
      }
      services.push({
        name: service[1] ?? "",
        rpcs,
        comment: joinDoc(pending),
        line: i + 1,
      });
      pending = [];
      i = j;
      continue;
    }

    const message = /^\s*message\s+(\w+)\s*\{/.exec(line);
    if (message) {
      // Single-line form: `message NotifyAck { bool handled = 1; }`.
      //
      // The trailing comment has to come off FIRST. Several of these carry one
      // (`message BeginRequest { ... }  // host's callback URL`), and testing for a
      // closing brace at end-of-line without stripping it makes the declaration look
      // multi-line — at which point the scan runs on and swallows the NEXT message
      // whole. That is how BeginResponse and Event went missing.
      const code = line.replace(/\/\/.*$/, "").trimEnd();
      const sameLine = /\{(.*)\}\s*$/.exec(code);
      let body: string;
      let end = i;
      if (sameLine) {
        body = sameLine[1] ?? "";
      } else {
        let j = i + 1;
        const collected: string[] = [];
        for (; j < lines.length && !/^\s*\}/.test(lines[j] ?? ""); j += 1) {
          collected.push(lines[j] ?? "");
        }
        body = collected.join("\n");
        end = j;
      }
      messages.push({
        name: message[1] ?? "",
        fields: parseFields(`\n${body}`),
        comment: joinDoc(pending),
        line: i + 1,
      });
      pending = [];
      i = end;
      continue;
    }

    if (line.trim() !== "") pending = [];
  }

  return { package: pkg, services, messages };
}
