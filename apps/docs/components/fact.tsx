import { configVar, counts } from "@/lib/generated";

/**
 * Renders a number or a default that came out of the platform repository.
 *
 * Prose never types a count. `docs/guides/authoring.md` upstream says "the eight bundled
 * examples" and the directory holds eleven — that is what typing one costs. Every figure
 * on this site goes through here or through `@/lib/generated`, and a name that does not
 * resolve fails the build rather than rendering blank.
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
    if (of === "name") return <code>{v.name}</code>;
    if (of === "type") return <code>{v.type}</code>;
    return <code>{v.default ?? (v.required ? "required" : "unset")}</code>;
  }

  throw new Error("<Fact> needs either a `count` or a `variable`.");
}
