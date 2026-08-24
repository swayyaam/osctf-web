import { AppShell, Button } from "@osctf/ui";
import type { Metadata } from "next";
import Link from "next/link";

import { SiteHeader } from "@/components/site-header";
import { project } from "@/lib/site";

export const metadata: Metadata = {
  title: `${project.name} — ${project.tagline}`,
  description:
    "OSCTF is an open-source, self-hostable platform for running cybersecurity competitions, " +
    "labs and training, with per-team isolated challenge instances and a plugin ABI.",
  alternates: { canonical: "/" },
};

/**
 * The landing page says what this is, what makes it different, and how to start. It has
 * no hero image, no feature grid and no testimonials, because none of those help
 * somebody decide whether to run this at their event.
 */
export default function HomePage(): React.JSX.Element {
  return (
    <AppShell header={<SiteHeader />}>
      <h1 className="text-3xl font-semibold tracking-tight">{project.name}</h1>
      <p className="mt-3 text-lg text-muted-foreground">{project.tagline}</p>

      <p className="mt-8">
        OSCTF runs a capture-the-flag event end to end on hardware you control: challenge
        authoring, scoring, a live scoreboard, and per-team isolated challenge containers.
        It is a single Go binary plus Postgres, Redis and S3-compatible storage, and it is{" "}
        {project.licence}-licensed.
      </p>

      <p className="mt-4">
        The differentiator is <strong>per-team instances</strong>: a container challenge is
        deployed once per team, on its own network, with a flag unique to that team. Sharing a
        flag between teams is therefore detectable rather than invisible.
      </p>

      <div className="mt-8 flex items-center gap-3">
        <Button asChild variant="solid">
          <Link href="/docs/quickstart">Quickstart</Link>
        </Button>
        <Button asChild variant="outline">
          <a href={project.repo} rel="noreferrer noopener" target="_blank">
            Source
          </a>
        </Button>
      </div>

      <p className="mt-10 border-t border-border pt-4 text-sm text-muted-foreground">
        Per-team network isolation is enforced on native Linux Docker only. On Docker Desktop
        container challenges are refused by design — see{" "}
        <Link href="/docs/introduction" className="text-primary underline-offset-4 hover:underline">
          Introduction
        </Link>
        .
      </p>
    </AppShell>
  );
}
