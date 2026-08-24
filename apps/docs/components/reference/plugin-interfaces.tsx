import { Badge } from "@osctf/ui";

import { generated } from "@/lib/generated";
import { provenance } from "@/lib/generated";
import { project } from "@/lib/site";

/**
 * The plugin ABI's services, RPCs and messages, rendered from the proto file.
 *
 * The `Wired` badge is the part that matters most and the part a hand-written page would
 * get wrong: a service existing in the ABI does not mean the host will load a plugin that
 * serves it. That is read separately, from the registrar's own dispatch.
 */
export function PluginInterfaces(): React.JSX.Element {
  const { proto, wiredTypes, capabilities } = generated.pluginAbi;

  /** `ChallengeType` in the proto is `challenge_type` in the registrar's switch. */
  const isWired = (service: string): boolean =>
    wiredTypes.includes(service.replace(/([a-z])([A-Z])/g, "$1_$2").toLowerCase());

  return (
    <div className="max-w-none">
      <p className="text-sm text-muted-foreground">
        {proto.services.length} services in <code className="text-xs">{proto.package}</code>.
        Capabilities a plugin may advertise: {capabilities.map((c) => `"${c}"`).join(", ")}.
      </p>

      {proto.services.map((service) => (
        <section
          key={service.name}
          id={service.name.toLowerCase()}
          className="group mt-8 scroll-mt-20 border-t border-border pt-4"
        >
          <div className="flex flex-wrap items-baseline gap-2">
            <h3 className="!mt-0 font-mono text-base font-semibold">{service.name}</h3>
            {isWired(service.name) ? (
              <Badge tone="shipped" title="Dispatched by the host's plugin registrar">
                Wired
              </Badge>
            ) : (
              <Badge
                tone="design-only"
                title="Defined in the ABI, not dispatched by the registrar"
              >
                Not wired
              </Badge>
            )}
            <a
              href={`#${service.name.toLowerCase()}`}
              aria-label={`Link to ${service.name}`}
              className="text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
            >
              #
            </a>
          </div>

          {service.comment ? (
            <p className="mt-1 text-sm text-muted-foreground">{service.comment}</p>
          ) : null}

          <ul className="mt-3 space-y-2">
            {service.rpcs.map((rpc) => (
              <li key={rpc.name} className="text-sm">
                <code className="text-xs">
                  {rpc.name}({rpc.input}) → {rpc.output}
                </code>
                {rpc.comment ? (
                  <div className="mt-0.5 text-xs text-muted-foreground">{rpc.comment}</div>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ))}

      <h3 className="mt-10 border-t border-border pt-4 text-base font-semibold">Messages</h3>
      <ul className="mt-3 space-y-3">
        {proto.messages.map((message) => (
          <li key={message.name} id={`message-${message.name.toLowerCase()}`} className="scroll-mt-20">
            <code className="text-xs text-foreground">{message.name}</code>
            {message.fields.length === 0 ? (
              <span className="pl-2 text-xs text-muted-foreground">(empty)</span>
            ) : (
              <ul className="mt-1 space-y-0.5">
                {message.fields.map((field) => (
                  <li key={field.name} className="text-xs text-muted-foreground">
                    <span className="font-mono">
                      {field.repeated ? "repeated " : ""}
                      {field.type} {field.name} = {field.number}
                    </span>
                    {field.comment ? <span className="pl-2">— {field.comment}</span> : null}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>

      <p className="mt-8 border-t border-border pt-4 text-xs text-muted-foreground">
        Rendered from{" "}
        <a
          href={`${project.repo}/blob/${provenance.sha}/${generated.pluginAbi.source}`}
          rel="noreferrer noopener"
          target="_blank"
          className="font-mono transition-colors hover:text-foreground"
        >
          {generated.pluginAbi.source}
        </a>{" "}
        and the registrar&rsquo;s dispatch.
      </p>
    </div>
  );
}
