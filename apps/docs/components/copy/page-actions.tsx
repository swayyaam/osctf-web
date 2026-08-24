"use client";

import { useEffect, useRef, useState } from "react";

import { CopyButton } from "./copy-button";
import { type PagePayloads, setPagePayloads } from "./payload-store";

/**
 * "Copy page for AI", bound to `.` as well as to a control.
 *
 * The control has no permanent chrome — it appears when the page heading is hovered or
 * when something in it has focus, which is the same bargain the rest of the design makes:
 * ship the utility, give it no standing footprint.
 *
 * It also publishes the page's payloads so the command palette's copy actions use exactly
 * these bytes rather than assembling their own.
 */
export function PageActions({ payloads }: { payloads: PagePayloads }): React.JSX.Element {
  const [flash, setFlash] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Published during render rather than in an effect: the palette can be opened before an
  // effect has run, and an empty clipboard is a worse answer than a slightly early write.
  setPagePayloads(payloads);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "." || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement) {
        if (target.isContentEditable) return;
        if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      }
      event.preventDefault();
      void navigator.clipboard.writeText(payloads.page).then(() => {
        setFlash(true);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          setFlash(false);
        }, 1200);
      });
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [payloads.page]);

  return (
    <span className="inline-flex items-center gap-2">
      <span className="opacity-0 transition-opacity focus-within:opacity-100 group-hover/page:opacity-100">
        <CopyButton payload={payloads.page} label="Copy page for AI" variant="ghost" />
      </span>
      {flash ? <span className="font-mono text-xs text-primary">Copied</span> : null}
    </span>
  );
}
