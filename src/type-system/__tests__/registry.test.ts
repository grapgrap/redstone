import { describe, it, expect } from "vitest";
import { createTypeRegistry } from "../registry";

describe("TypeRegistry", () => {
  it("등록된 타입을 이름으로 조회한다", () => {
    const registry = createTypeRegistry();
    registry.register({ name: "string" });

    expect(registry.lookup("string")).toEqual({ name: "string" });
  });

  it("필드가 있는 구조체 타입의 fields에 접근한다", () => {
    const registry = createTypeRegistry();
    registry.register({
      name: "currency",
      fields: {
        amount: { type: "number" },
        code: { type: "string" },
      },
    });

    const type = registry.lookup("currency");
    expect(type?.fields?.amount).toEqual({ type: "number" });
    expect(type?.fields?.code).toEqual({ type: "string" });
  });

  it("필드가 없는 스칼라 타입은 fields가 undefined이다", () => {
    const registry = createTypeRegistry();
    registry.register({ name: "number" });

    expect(registry.lookup("number")?.fields).toBeUndefined();
  });

  it("미등록 타입은 undefined를 반환한다", () => {
    const registry = createTypeRegistry();

    expect(registry.lookup("unknown")).toBeUndefined();
  });

  it("여러 타입을 한 번에 등록한다", () => {
    const registry = createTypeRegistry();
    registry.register(
      { name: "string" },
      { name: "number" },
      { name: "currency", fields: { amount: { type: "number" }, code: { type: "string" } } },
    );

    expect(registry.lookup("string")).toBeDefined();
    expect(registry.lookup("number")).toBeDefined();
    expect(registry.lookup("currency")?.fields?.amount).toEqual({ type: "number" });
  });
});
