import { Badge } from "@osctf/ui";

import { generated } from "@/lib/generated";
import { provenance } from "@/lib/generated";
import { project } from "@/lib/site";
import { ProseBlock } from "./prose-block";

/**
 * The bundled example challenges.
 *
 * The count is rendered, never typed. The platform's own authoring guide says "the eight
 * bundled examples" while the directory holds eleven — the prose was true when it was
 * written and nothing told it otherwise. This page cannot go stale that way.
 */
export function ChallengeExamples(): React.JSX.Element {
  const { challenges, count } = generated.challenges;

  return (
    <div className="max-w-none">
      <p className="text-sm text-muted-foreground">
        {count} challenges ship in <code className="text-xs">examples/challenges/</code>, seeded on
        boot. Those of <code className="text-xs">kind: container</code> need their images built
        locally first with <code className="text-xs">make examples</code>.
      </p>

      {challenges.map((challenge) => (
        <section
          key={challenge.slug}
          id={challenge.slug}
          className="group mt-8 scroll-mt-20 border-t border-border pt-4"
        >
          <div className="flex flex-wrap items-baseline gap-2">
            <h3 className="!mt-0 text-base font-semibold">{challenge.title}</h3>
            <code className="text-xs text-muted-foreground">{challenge.slug}</code>
            <Badge tone="neutral">{challenge.category}</Badge>
            {challenge.difficulty === "" ? null : (
              <Badge tone="neutral">{challenge.difficulty}</Badge>
            )}
            {challenge.kind === "container" ? <Badge tone="neutral">container</Badge> : null}
            {challenge.instancing === "per_team" ? <Badge tone="neutral">per-team</Badge> : null}
            <a
              href={`#${challenge.slug}`}
              aria-label={`Link to ${challenge.slug}`}
              className="text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
            >
              #
            </a>
          </div>

          <ProseBlock text={challenge.description} />

          <dl className="mt-3 grid gap-x-6 gap-y-1 text-xs sm:grid-cols-[8rem_1fr]">
            <dt className="text-muted-foreground">Scoring</dt>
            <dd className="font-mono">
              {challenge.scoring}
              {challenge.pointsInitial === null ? "" : ` · ${String(challenge.pointsInitial)} pts`}
            </dd>
            <dt className="text-muted-foreground">Flag mode</dt>
            <dd className="font-mono">{challenge.flagMode}</dd>
            <dt className="text-muted-foreground">Source</dt>
            <dd>
              <a
                href={`${project.repo}/tree/${provenance.sha}/${challenge.directory}`}
                rel="noreferrer noopener"
                target="_blank"
                className="font-mono text-primary underline-offset-4 hover:underline"
              >
                {challenge.directory}
              </a>
            </dd>
          </dl>
        </section>
      ))}
    </div>
  );
}
