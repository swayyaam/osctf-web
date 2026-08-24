/**
 * Shipped vs. roadmap must never blur.
 *
 * The platform's own CHANGELOG says of its AI-challenge work: "No code — a design, not
 * shipped functionality." A website that renders that as a feature turns an honest
 * project into marketing. Every feature the site names carries one of these, and the
 * value is derived from the repository rather than from enthusiasm.
 */
export const FEATURE_STATUSES = ["shipped", "in-progress", "design-only", "roadmap"] as const;
export type FeatureStatus = (typeof FEATURE_STATUSES)[number];

export interface StatusDefinition {
  readonly id: FeatureStatus;
  readonly label: string;
  /** What must be true in the source repository for this status to be correct. */
  readonly evidence: string;
}

export const STATUS_DEFINITIONS: Readonly<Record<FeatureStatus, StatusDefinition>> = {
  shipped: {
    id: "shipped",
    label: "Shipped",
    evidence: "Listed under a released version heading in CHANGELOG.md.",
  },
  "in-progress": {
    id: "in-progress",
    label: "In progress",
    evidence: "On main, under the ## Unreleased heading in CHANGELOG.md.",
  },
  "design-only": {
    id: "design-only",
    label: "Design only",
    evidence: "A specification exists under docs/ with no implementing code.",
  },
  roadmap: {
    id: "roadmap",
    label: "Roadmap",
    evidence: "Named as a phase in docs/project-desc.md, not yet specified.",
  },
};

export function isFeatureStatus(value: string): value is FeatureStatus {
  return (FEATURE_STATUSES as readonly string[]).includes(value);
}
