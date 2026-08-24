import { noColorLiterals } from "./no-color-literals.js";
import { noClassnameOnPrimitives } from "./no-classname-on-primitives.js";

/** The workspace's own rules, exposed as a plugin so flat config can enable them by name. */
export const osctfPlugin = {
  rules: {
    "no-color-literals": noColorLiterals,
    "no-classname-on-primitives": noClassnameOnPrimitives,
  },
};
