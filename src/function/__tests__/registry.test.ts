import { describe, it, expect } from "vitest";
import { createFunctionRegistry } from "../registry";
import type { FunctionDefinition } from "../model";
import { success } from "../../evaluator/model";

const Filter: FunctionDefinition = {
  name: "filter",
  signature: {
    typeParameters: ["T"],
    parameters: [
      { type: "array", typeParameters: [{ type: "T" }] },
      { type: "lambda", parameters: [{ type: "T" }], returns: { type: "boolean" } },
    ],
    returns: { type: "array", typeParameters: [{ type: "T" }] },
  },
  execute: () => success({ type: "array" as const, items: [] }),
};

const Sum: FunctionDefinition = {
  name: "sum",
  signature: {
    typeParameters: [],
    parameters: [{ type: "array", typeParameters: [{ type: "number" }] }],
    returns: { type: "number" },
  },
  execute: () => success({ type: "number" as const, value: 0 }),
};

describe("FunctionRegistry", () => {
  it("등록된 함수를 이름으로 조회한다", () => {
    const registry = createFunctionRegistry();
    registry.register(Filter, Sum);

    expect(registry.lookup("filter")).toBe(Filter);
    expect(registry.lookup("sum")).toBe(Sum);
  });

  it("미등록 함수는 undefined를 반환한다", () => {
    const registry = createFunctionRegistry();

    expect(registry.lookup("unknown")).toBeUndefined();
  });
});
