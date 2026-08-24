import type { NavTree } from "./nav";

/**
 * The navigation tree — DATA, not JSX.
 *
 * Adding a page to the site means adding a `NavLink` here. The sidebar, the breadcrumbs,
 * prev/next, the `[` and `]` shortcuts, the search index, `/llms.txt` and the sitemap all
 * read this one structure, so none of them can disagree about what exists. A link that
 * resolves to no page fails the build (`apps/docs/lib/nav-check.ts`).
 *
 * Order here is READING ORDER: it is what `[` and `]` walk and what prev/next follows, so
 * the sequence should be the one someone would actually read, not alphabetical.
 *
 * Sections render expanded. An accordion would hide the shape of the documentation to
 * reclaim vertical space nobody asked for, and cost a reader an interaction on every
 * navigation.
 */
export const siteNav: NavTree = {
  nodes: [
    {
      kind: "section",
      title: "Getting started",
      children: [
        { kind: "link", title: "Introduction", href: "/docs/introduction" },
        { kind: "link", title: "Quickstart", href: "/docs/quickstart" },
        { kind: "link", title: "Install", href: "/docs/install" },
        { kind: "link", title: "Running an event", href: "/docs/running-an-event" },
        { kind: "link", title: "Configuration", href: "/docs/configuration", generated: true },
        { kind: "link", title: "Sizing", href: "/docs/sizing", generated: true },
        { kind: "link", title: "Keyboard", href: "/docs/keyboard" },
      ],
    },
    {
      kind: "section",
      title: "Challenges",
      children: [
        { kind: "link", title: "Authoring", href: "/docs/challenges/authoring" },
        { kind: "link", title: "Format reference", href: "/docs/challenges/format", generated: true },
        { kind: "link", title: "Examples", href: "/docs/challenges/examples", generated: true },
        { kind: "link", title: "Container challenges", href: "/docs/challenges/container-challenges" },
        { kind: "link", title: "Per-team instances", href: "/docs/challenges/per-team-instances" },
      ],
    },
    {
      kind: "section",
      title: "Architecture",
      children: [
        { kind: "link", title: "Overview", href: "/docs/architecture/overview" },
        { kind: "link", title: "Request flows", href: "/docs/architecture/flows" },
        { kind: "link", title: "Scoring", href: "/docs/architecture/scoring" },
        { kind: "link", title: "Scoreboard", href: "/docs/architecture/scoreboard" },
        { kind: "link", title: "Database", href: "/docs/architecture/database" },
      ],
    },
    {
      kind: "section",
      title: "Plugins",
      children: [
        { kind: "link", title: "Overview", href: "/docs/plugins/overview" },
        { kind: "link", title: "ABI", href: "/docs/plugins/abi" },
        { kind: "link", title: "Interfaces", href: "/docs/plugins/interfaces", generated: true },
        { kind: "link", title: "Authoring", href: "/docs/plugins/authoring" },
        { kind: "link", title: "Reference plugins", href: "/docs/plugins/reference-plugins" },
        { kind: "link", title: "Lifecycle", href: "/docs/plugins/lifecycle" },
      ],
    },
    {
      kind: "section",
      title: "Operations",
      children: [
        { kind: "link", title: "Deployment", href: "/docs/operations/deployment" },
        { kind: "link", title: "Monitoring", href: "/docs/operations/monitoring", generated: true },
        { kind: "link", title: "Backup and restore", href: "/docs/operations/backup-restore" },
        { kind: "link", title: "Upgrading", href: "/docs/operations/upgrading" },
        { kind: "link", title: "Troubleshooting", href: "/docs/operations/troubleshooting" },
      ],
    },
    {
      kind: "section",
      title: "Security",
      children: [
        { kind: "link", title: "Threat model", href: "/docs/security/threat-model" },
        { kind: "link", title: "Invariants", href: "/docs/security/invariants", generated: true },
        { kind: "link", title: "Disclosure", href: "/docs/security/disclosure" },
      ],
    },
    {
      kind: "section",
      title: "Project",
      children: [
        { kind: "link", title: "API reference", href: "/api", generated: true },
        { kind: "link", title: "For agents", href: "/for-agents" },
        { kind: "link", title: "Changelog", href: "/changelog", generated: true },
        { kind: "link", title: "Roadmap", href: "/roadmap" },
      ],
    },
  ],
};
