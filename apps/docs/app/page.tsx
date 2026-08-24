import { AppShell, Button } from "@osctf/ui";
import type { Metadata } from "next";
import Link from "next/link";

import { PageFooter } from "@/components/page-footer";
import { SetupPrompt } from "@/components/copy/setup-prompt";
import { SiteHeader } from "@/components/site-header";
import { counts } from "@/lib/generated";
import { project } from "@/lib/site";

export const metadata: Metadata = {
  title: `${project.name} — ${project.tagline}`,
  description:
    "OSCTF is an open-source, self-hostable platform for running cybersecurity competitions, " +
    "labs and training, built around per-team isolated challenge instances and an out-of-process plugin ABI.",
  alternates: { canonical: "/" },
};

/**
 * What this is, what makes it different, and how to start. No hero image, no feature grid,
 * no testimonials — none of those help somebody decide whether to run this at their event,
 * which is the only decision this page exists to support.
 */
export default function HomePage(): React.JSX.Element {
  return (
    <AppShell header={<SiteHeader />} footer={<PageFooter sourceFile="README.md" />}>
      <h1 className="text-3xl font-semibold tracking-tight">{project.name}</h1>
      <p className="mt-3 text-lg text-muted-foreground">{project.tagline}</p>

      <p className="mt-8">
        OSCTF runs a capture-the-flag event end to end on hardware you control: challenge
        authoring, scoring, a live scoreboard, and per-team isolated challenge containers. It is
        one Go binary alongside Postgres, Redis and S3-compatible storage, and it is{" "}
        {project.licence}-licensed. There is no hosted offering and no license key.
      </p>

      <h2 className="mt-10 border-t border-border pt-4 text-lg font-semibold">
        The difference
      </h2>
      <p className="mt-3">
        Most platforms hand every team the same challenge instance and the same flag. OSCTF
        deploys a container challenge <strong>once per team</strong>, on its own network, with a
        flag unique to that team. A team cannot break another team&rsquo;s copy, and a flag
        submitted by the team it was not issued to is{" "}
        <Link
          href="/docs/challenges/per-team-instances"
          className="text-primary underline decoration-primary/40 underline-offset-4 transition-[text-decoration-color] hover:decoration-primary"
        >
          detectable rather than invisible
        </Link>
        .
      </p>

      {/*
        The one page-level action the design allows a filled button for. It copies a
        complete setup prompt whose body is generated from the install guide, so it cannot
        name a password or an isolation flag the platform no longer has.
      */}
      <SetupPrompt />

      <div className="mt-2 flex flex-wrap items-center gap-3">
        <Button asChild variant="outline">
          <Link href="/docs/quickstart">Quickstart</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/docs/introduction">What it is, and is not</Link>
        </Button>
        <Button asChild variant="outline">
          <a href={project.repo} rel="noreferrer noopener" target="_blank">
            Source
          </a>
        </Button>
      </div>

      <h2 className="mt-12 border-t border-border pt-4 text-lg font-semibold">
        Reference, extracted rather than written
      </h2>
      <p className="mt-3">
        Nothing on this site types a number that can be counted. Every figure below is pulled
        from the platform repository at the commit stamped in the footer, so none of it can
        drift from the code it describes.
      </p>

      <dl className="mt-6 grid grid-cols-2 gap-x-8 gap-y-3 text-sm sm:grid-cols-3">
        {(
          [
            ["Environment variables", counts.configVariables],
            ["API paths", counts.apiPaths],
            ["API operations", counts.apiOperations],
            ["Prometheus metrics", counts.metrics],
            ["Example challenges", counts.exampleChallenges],
            ["Database tables", counts.tables],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="border-t border-border pt-2">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-mono text-base">{value}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-12 border-t border-border pt-4 text-lg font-semibold">
        Before you install it
      </h2>
      <p className="mt-3">
        Two constraints decide whether OSCTF fits your environment.{" "}
        <strong>Per-team network isolation is enforced on native Linux Docker only</strong> — on
        Docker Desktop, container challenges are refused by design rather than deployed
        unisolated. And <strong>the platform mounts the host Docker socket</strong>, which is
        root-equivalent on the host, so it belongs on a dedicated VM.
      </p>
      <p className="mt-3">
        Both are covered in{" "}
        <Link
          href="/docs/introduction"
          className="text-primary underline decoration-primary/40 underline-offset-4 transition-[text-decoration-color] hover:decoration-primary"
        >
          the introduction
        </Link>
        , and neither is a surprise you want to meet during an event.
      </p>
    </AppShell>
  );
}
