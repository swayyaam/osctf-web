import { type FeatureStatus, STATUS_DEFINITIONS } from "@osctf/content";
import { Badge } from "@osctf/ui";

/**
 * Shipped / In progress / Design only / Roadmap.
 *
 * The status is derived from the platform repository, never from enthusiasm, and the
 * evidence for each is spelled out in `title` so a reader can check the claim rather than
 * take it. The platform's own changelog says of its AI-challenge work: "No code — a
 * design, not shipped functionality." A site that renders that as a feature turns an
 * honest project into marketing.
 */
export function StatusBadge({ status }: { status: FeatureStatus }): React.JSX.Element {
  const definition = STATUS_DEFINITIONS[status];
  return (
    <Badge tone={status} title={definition.evidence}>
      {definition.label}
    </Badge>
  );
}
