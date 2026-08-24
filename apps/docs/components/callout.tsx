/**
 * A left hairline and a bold lead word. No background fill, no icon, no emoji.
 *
 * There is one visual treatment for all of them: a callout that shouts in three different
 * colours trains a reader to skip the colour they see most, and on this site the ones that
 * matter are the two that can cost somebody an event.
 */
export function Callout({
  lead,
  children,
}: {
  lead: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <div className="my-6 border-l-2 border-border pl-4">
      <p className="!mt-0">
        <strong>{lead}</strong> {children}
      </p>
    </div>
  );
}
