import { describe, it, expect } from "vitest";
import { createConversionRegistry } from "../registry";
import type { ConversionDefinition } from "../model";
import { success } from "../../evaluator/model";

const ToNumber: ConversionDefinition = {
  targetType: "number",
  convert: (value) =>
    success({ type: "number", value: value.type === "boolean" && value.value ? 1 : 0 }),
};

const ToString: ConversionDefinition = {
  targetType: "string",
  convert: (value) =>
    success({ type: "string", value: String("value" in value ? value.value : null) }),
};

describe("ConversionRegistry", () => {
  it("등록된 형변환을 (source, target)로 조회한다", () => {
    const registry = createConversionRegistry();
    registry.register("boolean", [ToNumber, ToString]);

    expect(registry.lookup("boolean", "number")).toBe(ToNumber);
    expect(registry.lookup("boolean", "string")).toBe(ToString);
  });

  it("미등록 조합은 undefined를 반환한다", () => {
    const registry = createConversionRegistry();
    registry.register("boolean", [ToNumber]);

    expect(registry.lookup("string", "number")).toBeUndefined();
  });
});
