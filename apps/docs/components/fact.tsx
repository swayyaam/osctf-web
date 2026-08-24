import { parseDuration } from "@osctf/content";

import { configVar, counts } from "@/lib/generated";
import { Term } from "./term";

/**
 * Renders a number or a default that came out of the platform repository.
 *
 * Prose never types a count. The platform's own authoring guide says "the eight bundled
 * examples" and the directory holds eleven — that is what typing one costs. A name that
 * does not resolve fails the build rather than rendering blank.
 *
 * A variable rendered by NAME goes through `Term`, so it carries its own definition on
 * hover exactly like a backtick span would. Returning a bare `<code>` here meant the
 * identifiers that appear most often in prose were the only ones without a definition.
 */
export function Fact({
  count,
  variable,
  of = "default",
}: {
  /** A key from the generated counts, e.g. `apiPaths`. */
  count?: keyof typeof counts;
  /** A configuration variable name, e.g. `OSCTF_INSTANCE_TTL`. */
  variable?: string;
  /** Which part of the variable to show. */
  of?: "default" | "name" | "type";
}): React.JSX.Element {
  if (count !== undefined) return <>{counts[count]}</>;

  if (variable !== undefined) {
    const v = configVar(variable);
    if (of === "name") return <Term name={v.name} />;
    if (of === "type") return <code>{v.type}</code>;

    const value = v.default ?? (v.required ? "required" : "unset");
    // "lives for 1 hour" reads; "lives for 3600s" makes the reader do arithmetic. The
    // literal stays alongside, because that is what goes in the environment file.
    const duration = parseDuration(value);
    if (duration?.human) {
      return (
        <>
          <code>{value}</code> ({duration.human})
        </>
      );
    }
    return <code>{value}</code>;
  }

  throw new Error("<Fact> needs either a `count` or a `variable`.");
}
