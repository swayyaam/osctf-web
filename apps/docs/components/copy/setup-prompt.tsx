import { generated } from "@/lib/generated";
import { siteUrl } from "@/lib/site";
import { SetupWithAi } from "./setup-with-ai";

/**
 * Substitutes the site URL into the generated setup prompts and hands them to the client.
 *
 * The extractor emits `{{SITE}}` rather than a hostname, because a sync artifact that
 * hard-coded one would be wrong the moment the domain changed — and it is committed, so it
 * would be wrong in the repository too.
 */
export function SetupPrompt(): React.JSX.Element {
  const prompts = generated.setupPrompt.prompts;
  const resolved = {
    linux: prompts.linux.replaceAll("{{SITE}}", siteUrl),
    macos: prompts.macos.replaceAll("{{SITE}}", siteUrl),
    windows: prompts.windows.replaceAll("{{SITE}}", siteUrl),
  };

  return <SetupWithAi prompts={resolved} />;
}
