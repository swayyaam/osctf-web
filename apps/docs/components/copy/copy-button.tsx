"use client";

import { Button } from "@osctf/ui";
import { useCallback, useRef, useState } from "react";

/**
 * Copies a payload and confirms inline for a second.
 *
 * No toast. A notification for an action the reader just took is telling them what they
 * already know, and it costs a floating layer on a site that has exactly one.
 *
 * The payload arrives as a prop rather than being fetched, because it is built on the
 * server from the same corpus everything else reads — a client that assembled it would be
 * a second implementation that could disagree.
 */
export function CopyButton({
  payload,
  label,
  copiedLabel = "Copied",
  variant = "outline",
}: {
  payload: string;
  label: string;
  copiedLabel?: string;
  variant?: "outline" | "solid" | "ghost";
}): React.JSX.Element {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const copy = useCallback(() => {
    void navigator.clipboard.writeText(payload).then(() => {
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        setCopied(false);
      }, 1000);
    });
  }, [payload]);

  return (
    <Button type="button" onClick={copy} variant={variant} aria-live="polite">
      {copied ? copiedLabel : label}
    </Button>
  );
}
