/**
 * Colour may be declared in exactly one place: `packages/tokens`. Everything else
 * reads a CSS custom property. This rule catches the TypeScript/TSX half of that
 * invariant; the CSS half is checked by `scripts/check-design-invariants.mjs`,
 * because ESLint does not parse stylesheets.
 *
 * Flags: hex (#abc, #aabbcc, #aabbccdd), rgb()/rgba(), hsl()/hsla(), and the
 * `oklch()` form Tailwind v4 emits by default.
 */
const COLOR = /(#[0-9a-fA-F]{3,8}\b)|(\b(rgba?|hsla?|oklch|oklab|lab|lch|color-mix)\s*\()/;

/** @type {import('eslint').Rule.RuleModule} */
export const noColorLiterals = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow colour literals outside @osctf/tokens; read a CSS custom property instead.",
    },
    schema: [],
    messages: {
      literal:
        "Colour literal {{ value }} — colour is declared only in packages/tokens. " +
        "Use a token (e.g. `text-fg-muted`, `hsl(var(--border))`) instead.",
    },
  },
  create(context) {
    /** @param {import('estree').Node & { value?: unknown }} node */
    const check = (node, raw) => {
      if (typeof raw !== "string") return;
      const m = COLOR.exec(raw);
      if (m) context.report({ node, messageId: "literal", data: { value: m[0] } });
    };
    return {
      Literal(node) {
        check(node, node.value);
      },
      TemplateElement(node) {
        check(node, node.value.raw);
      },
    };
  },
};
