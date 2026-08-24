import base from "@osctf/eslint-config";

export default [
  ...base,
  {
    // This is the one package permitted to write a colour value. Everywhere else,
    // `osctf/no-color-literals` is what stops a second palette from appearing.
    files: ["src/**/*.ts", "scripts/**/*.ts"],
    rules: { "osctf/no-color-literals": "off" },
  },
];
