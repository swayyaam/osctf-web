import { describe, expect, it } from "vitest";

import { DuplicateRegistrationError, Registry, UnknownRegistrationError } from "../src/index";

const entry = (id: string) => ({ id });

describe("Registry", () => {
  it("preserves insertion order, because order is often meaningful", () => {
    const r = new Registry<{ id: string }>("test");
    r.register(entry("c")).register(entry("a")).register(entry("b"));
    expect(r.ids()).toEqual(["c", "a", "b"]);
  });

  it("refuses a silent duplicate", () => {
    const r = new Registry<{ id: string }>("extractor");
    r.register(entry("config"));
    expect(() => r.register(entry("config"))).toThrow(DuplicateRegistrationError);
  });

  it("allows a deliberate override", () => {
    const r = new Registry<{ id: string; v?: number }>("tool");
    r.register({ id: "x", v: 1 });
    r.register({ id: "x", v: 2 }, { replace: true });
    expect(r.get("x").v).toBe(2);
    expect(r.size).toBe(1);
  });

  it("names what IS registered when asked for something that is not", () => {
    const r = new Registry<{ id: string }>("renderer");
    r.register(entry("prose"));
    expect(() => r.get("api-operation")).toThrow(UnknownRegistrationError);
    expect(() => r.get("api-operation")).toThrow(/prose/);
  });
});
