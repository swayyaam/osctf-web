import { constraintSummary, parseDuration } from "@osctf/content";

import { generated } from "@/lib/generated";

type Variable = (typeof generated.config.variables)[number];
type Metric = (typeof generated.metrics.metrics)[number];

const VARIABLES = new Map<string, Variable>(generated.config.variables.map((v) => [v.name, v]));
const METRICS = new Map<string, Metric>(generated.metrics.metrics.map((m) => [m.name, m]));

/**
 * The definition for an identifier, or null.
 *
 * Returning the VALUE rather than a discriminant string means the caller never has to look
 * it up a second time and assert it exists — the lookup and the proof are the same step.
 */
export type Definition =
  | { readonly kind: "config"; readonly variable: Variable }
  | { readonly kind: "metric"; readonly metric: Metric };

export function definitionFor(text: string): Definition | null {
  const variable = VARIABLES.get(text);
  if (variable) return { kind: "config", variable };
  const metric = METRICS.get(text);
  if (metric) return { kind: "metric", metric };
  return null;
}

/**
 * An identifier in prose that carries its own definition.
 *
 * Hovering or focusing any `OSCTF_*` variable or `osctf_*` metric shows its type, default
 * and constraint without navigating anywhere. The definition is rendered server-side and
 * revealed with CSS — **no JavaScript at all**.
 *
 * That is deliberate rather than clever. The obvious build uses a Radix popover, and a
 * popover used inline in prose lands in every content page's bundle, which is precisely
 * what the design forbids: overlays are supposed to be dynamically imported and content
 * pages are supposed to ship almost nothing. A hover card that is already in the document
 * costs nothing to open and works before hydration.
 *
 * It is focusable, so it is reachable by keyboard, and the card is a sibling rather than a
 * `title` attribute so it can hold structure.
 */
export function Term({ name }: { name: string }): React.JSX.Element {
  const definition = definitionFor(name);
  if (definition === null) return <code>{name}</code>;

  const href =
    definition.kind === "config"
      ? `/docs/configuration#${name}`
      : `/docs/operations/monitoring#${name}`;

  return (
    <span className="group/term relative inline-block">
      <a
        href={href}
        className="cursor-help border-b border-dotted border-border no-underline"
        aria-describedby={`term-${name}`}
      >
        <code>{name}</code>
      </a>
      <span
        id={`term-${name}`}
        role="note"
        className={
          "pointer-events-none invisible absolute left-0 top-full z-50 mt-1 w-max max-w-[22rem] " +
          "rounded-md border border-border bg-popover p-3 text-xs leading-relaxed opacity-0 " +
          "shadow-[var(--overlay-shadow)] transition-opacity " +
          "group-hover/term:visible group-hover/term:opacity-100 " +
          "group-focus-within/term:visible group-focus-within/term:opacity-100"
        }
      >
        {definition.kind === "config" ? (
          <ConfigDefinition variable={definition.variable} />
        ) : (
          <MetricDefinition metric={definition.metric} />
        )}
      </span>
    </span>
  );
}

function ConfigDefinition({ variable }: { variable: Variable }): React.JSX.Element {
  const duration = variable.default === null ? null : parseDuration(variable.default);
  const constraint = constraintSummary(variable.constraints, variable.name);

  return (
    <>
      <span className="block font-mono text-foreground">{variable.name}</span>
      <span className="mt-1 block text-muted-foreground">
        <span className="font-mono">{variable.type}</span>
        {" · "}
        {variable.required ? (
          <span className="font-mono">required</span>
        ) : variable.default === null || variable.default === "" ? (
          <span className="font-mono">no default</span>
        ) : (
          <span className="font-mono">
            {variable.default}
            {duration?.human ? ` (${duration.human})` : ""}
          </span>
        )}
      </span>
      {constraint ? <span className="mt-1 block text-muted-foreground">{constraint}</span> : null}
      {variable.doc.trim() !== "" ? (
        <span className="mt-2 block text-muted-foreground">{firstSentence(variable.doc)}</span>
      ) : null}
    </>
  );
}

function MetricDefinition({ metric }: { metric: Metric }): React.JSX.Element {
  return (
    <>
      <span className="block font-mono text-foreground">{metric.name}</span>
      <span className="mt-1 block text-muted-foreground">
        {metric.kind}
        {metric.labels.length > 0 ? ` · ${metric.labels.join(", ")}` : ""}
      </span>
      <span className="mt-2 block text-muted-foreground">{metric.help}</span>
    </>
  );
}

function firstSentence(doc: string): string {
  const first = doc.split("\n\n")[0] ?? doc;
  const stop = /(?<=\.)\s/.exec(first);
  const sentence = stop ? first.slice(0, stop.index + 1) : first;
  return sentence.length > 220 ? `${sentence.slice(0, 217)}…` : sentence;
}
