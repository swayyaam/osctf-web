/**
 * "Retheme at the token layer. Never at the call site."
 *
 * A `className` sprinkled onto a shared primitive is how a codebase drifts into five
 * slightly different buttons. If a primitive needs a new look it gets a NAMED VARIANT
 * in its own CVA definition inside packages/ui — once, reusable, reviewable.
 *
 * This rule flags `className` (and `style`) on any JSX element whose name is in the
 * component allowlist. It deliberately does not care where the component was imported
 * from: a locally-shadowed `Button` is still a Button to a reader.
 *
 * packages/ui itself is exempt — that is where the variants are defined.
 */
const DEFAULT_COMPONENTS = [
  "Badge",
  "Button",
  "Command",
  "CommandDialog",
  "CommandEmpty",
  "CommandGroup",
  "CommandInput",
  "CommandItem",
  "CommandList",
  "Dialog",
  "DialogContent",
  "DropdownMenu",
  "DropdownMenuContent",
  "DropdownMenuItem",
  "Input",
  "Popover",
  "PopoverContent",
  "Separator",
  "Sheet",
  "SheetContent",
  "Table",
  "TableBody",
  "TableCell",
  "TableHead",
  "TableHeader",
  "TableRow",
  "Tabs",
  "TabsContent",
  "TabsList",
  "TabsTrigger",
  "Tooltip",
  "TooltipContent",
];

/** @type {import('eslint').Rule.RuleModule} */
export const noClassnameOnPrimitives = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow className/style overrides on shared UI primitives at call sites; add a CVA variant instead.",
    },
    schema: [
      {
        type: "object",
        properties: {
          components: { type: "array", items: { type: "string" } },
          attributes: { type: "array", items: { type: "string" } },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      override:
        "`{{ attr }}` on <{{ name }}> at a call site. Retheme at the token layer: add a named " +
        "variant to {{ name }}'s CVA definition in packages/ui, or change the token. " +
        "Call sites choose a variant, never a class.",
    },
  },
  create(context) {
    const opts = context.options[0] ?? {};
    const components = new Set(opts.components ?? DEFAULT_COMPONENTS);
    const attributes = new Set(opts.attributes ?? ["className", "style"]);

    return {
      JSXOpeningElement(node) {
        const id = node.name;
        const name =
          id.type === "JSXIdentifier"
            ? id.name
            : id.type === "JSXMemberExpression" && id.property.type === "JSXIdentifier"
              ? id.property.name
              : null;
        if (!name || !components.has(name)) return;

        for (const attr of node.attributes) {
          if (attr.type !== "JSXAttribute") continue;
          if (attr.name.type !== "JSXIdentifier") continue;
          if (!attributes.has(attr.name.name)) continue;
          context.report({
            node: attr,
            messageId: "override",
            data: { attr: attr.name.name, name },
          });
        }
      },
    };
  },
};
