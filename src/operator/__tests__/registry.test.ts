import { describe, it, expect } from "vitest";
import { createOperatorRegistry } from "../registry";
import type { OperatorDefinition } from "../model";
import { success } from "../../evaluator/model";

const stubExecute = () => success({ type: "number" as const, value: 0 });

const Arithmetic: OperatorDefinition = {
  name: "arithmetic",
  operators: ["+", "-", "*", "/", "%"],
  operands: ["number", "number"],
  returnType: { type: "number" },
  execute: stubExecute,
};

const CurrencyArithmetic: OperatorDefinition = {
  name: "arithmetic",
  operators: ["+", "-", "*", "/", "%"],
  operands: ["currency", "currency"],
  returnType: { type: "currency" },
  execute: stubExecute,
};

const Equalable: OperatorDefinition = {
  name: "equalable",
  operators: ["==", "!="],
  operands: [],
  returnType: { type: "boolean" },
  execute: stubExecute,
};

const BooleanNot: OperatorDefinition = {
  name: "logical",
  operators: ["not"],
  operands: ["boolean"],
  returnType: { type: "boolean" },
  execute: stubExecute,
};

describe("OperatorRegistry", () => {
  it("등록된 연산자를 (operator, operandTypes)로 조회한다", () => {
    const registry = createOperatorRegistry();
    registry.register("number", [Arithmetic]);

    const result = registry.lookup("+", ["number", "number"]);
    expect(result).toBe(Arithmetic);
  });

  it("같은 연산자, 다른 타입 조합은 각각 다른 정의를 반환한다", () => {
    const registry = createOperatorRegistry();
    registry.register("number", [Arithmetic]);
    registry.register("currency", [CurrencyArithmetic]);

    expect(registry.lookup("+", ["number", "number"])).toBe(Arithmetic);
    expect(registry.lookup("+", ["currency", "currency"])).toBe(CurrencyArithmetic);
  });

  it("미등록 조합은 undefined를 반환한다", () => {
    const registry = createOperatorRegistry();
    registry.register("number", [Arithmetic]);

    expect(registry.lookup("+", ["string", "string"])).toBeUndefined();
  });

  it("operands가 빈 배열이면 selfType으로 도출한다", () => {
    const registry = createOperatorRegistry();
    registry.register("string", [Equalable]);

    expect(registry.lookup("==", ["string", "string"])).toBe(Equalable);
  });

  it("Equalable을 여러 타입에 재사용할 수 있다", () => {
    const registry = createOperatorRegistry();
    registry.register("string", [Equalable]);
    registry.register("number", [Equalable]);

    expect(registry.lookup("==", ["string", "string"])).toBe(Equalable);
    expect(registry.lookup("==", ["number", "number"])).toBe(Equalable);
  });

  it("단항 연산자를 operandTypes 길이 1로 조회한다", () => {
    const registry = createOperatorRegistry();
    registry.register("boolean", [BooleanNot]);

    expect(registry.lookup("not", ["boolean"])).toBe(BooleanNot);
  });
});
