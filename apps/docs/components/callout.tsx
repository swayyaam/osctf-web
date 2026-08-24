/**
 * A left hairline and a bold lead word. No background fill, no icon, no emoji.
 *
 * The lead runs INTO the first paragraph rather than sitting above it, which is what makes
 * this read as an emphasised sentence rather than as a box with a title. That is done by
 * making the first child paragraph inline, because wrapping the children in a paragraph of
 * our own produces `<p>` inside `<p>` — invalid HTML that React reports as a hydration
 * failure, since MDX already gives block children their own paragraph.
 *
 * There is one visual treatment for all of them. A callout that shouts in three different
 * colours trains a reader to skip the colour they see most, and here the ones that matter
 * are the two that can cost somebody an event.
 */
export function Callout({
  lead,
  children,
}: {
  lead: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <div className="my-6 border-l-2 border-border pl-4 [&>*]:!mt-0 [&>*+*]:!mt-3">
      <strong className="pr-1">{lead}</strong>
      <div className="inline [&>p:first-child]:inline">{children}</div>
    </div>
  );
}
