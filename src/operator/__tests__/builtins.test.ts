import { describe, it, expect } from "vitest";
import { createOperatorRegistry } from "../registry";
import { NumberArithmetic, NumberComparable } from "../number";
import {
  CurrencyAddSubtract,
  CurrencyDivision,
  CurrencyModulo,
  CurrencyComparable,
  CurrencyNumberScale,
  NumberCurrencyScale,
  CurrencyNumberDivide,
} from "../currency";
import { Equalable } from "../equalable";
import {
  BooleanLogical,
  BooleanNot,
  NullLogical,
  NullNot,
  BooleanNullLogical,
  NullBooleanLogical,
} from "../logical";
import type { Value } from "../../type-system/model";

const registry = createOperatorRegistry();
registry.register("number", [NumberArithmetic, NumberComparable, Equalable]);
registry.register("string", [Equalable]);
registry.register("boolean", [Equalable, BooleanLogical, BooleanNot, BooleanNullLogical]);
registry.register("null", [Equalable, NullLogical, NullNot, NullBooleanLogical]);
registry.register("currency", [
  CurrencyAddSubtract,
  CurrencyDivision,
  CurrencyModulo,
  CurrencyComparable,
  Equalable,
  CurrencyNumberScale,
  NumberCurrencyScale,
  CurrencyNumberDivide,
]);

const execute = (operator: string, operands: Value[]) => {
  const types = operands.map((o) => o.type);
  const definition = registry.lookup(operator as never, types as never);
  expect(definition).toBeDefined();
  return definition!.execute(operator as never, operands);
};

describe("Arithmetic", () => {
  it("number + number", () => {
    const result = execute("+", [
      { type: "number", value: 1 },
      { type: "number", value: 2 },
    ]);
    expect(result).toEqual({ ok: true, value: { type: "number", value: 3 } });
  });

  it("number / 0 → failure", () => {
    const result = execute("/", [
      { type: "number", value: 10 },
      { type: "number", value: 0 },
    ]);
    expect(result.ok).toBe(false);
  });

  it("currency + currency (동종)", () => {
    const result = execute("+", [
      { type: "currency", value: { amount: 1000, code: "KRW" } },
      { type: "currency", value: { amount: 2000, code: "KRW" } },
    ]);
    expect(result).toEqual({
      ok: true,
      value: { type: "currency", value: { amount: 3000, code: "KRW" } },
    });
  });

  it("currency + currency (이종) → failure", () => {
    const result = execute("+", [
      { type: "currency", value: { amount: 1000, code: "KRW" } },
      { type: "currency", value: { amount: 10, code: "USD" } },
    ]);
    expect(result.ok).toBe(false);
  });
});

describe("Comparable", () => {
  it("number > number", () => {
    const result = execute(">", [
      { type: "number", value: 10 },
      { type: "number", value: 5 },
    ]);
    expect(result).toEqual({ ok: true, value: { type: "boolean", value: true } });
  });

  it("currency 비교 (이종) → failure", () => {
    const result = execute(">", [
      { type: "currency", value: { amount: 1000, code: "KRW" } },
      { type: "currency", value: { amount: 10, code: "USD" } },
    ]);
    expect(result.ok).toBe(false);
  });
});

describe("Equalable", () => {
  it("같은 값 == → true", () => {
    const result = execute("==", [
      { type: "number", value: 42 },
      { type: "number", value: 42 },
    ]);
    expect(result).toEqual({ ok: true, value: { type: "boolean", value: true } });
  });

  it("다른 값 == → false", () => {
    const result = execute("==", [
      { type: "string", value: "a" },
      { type: "string", value: "b" },
    ]);
    expect(result).toEqual({ ok: true, value: { type: "boolean", value: false } });
  });

  it("!= 는 == 의 부정", () => {
    const result = execute("!=", [
      { type: "number", value: 1 },
      { type: "number", value: 2 },
    ]);
    expect(result).toEqual({ ok: true, value: { type: "boolean", value: true } });
  });

  it("null == null → true", () => {
    const result = execute("==", [{ type: "null" } as Value, { type: "null" } as Value]);
    expect(result).toEqual({ ok: true, value: { type: "boolean", value: true } });
  });
});

describe("Logical", () => {
  it("true and true → true", () => {
    const result = execute("and", [
      { type: "boolean", value: true },
      { type: "boolean", value: true },
    ]);
    expect(result).toEqual({ ok: true, value: { type: "boolean", value: true } });
  });

  it("true and false → false", () => {
    const result = execute("and", [
      { type: "boolean", value: true },
      { type: "boolean", value: false },
    ]);
    expect(result).toEqual({ ok: true, value: { type: "boolean", value: false } });
  });

  it("null and null → false (null은 falsy)", () => {
    const result = execute("and", [{ type: "null" } as Value, { type: "null" } as Value]);
    expect(result).toEqual({ ok: true, value: { type: "boolean", value: false } });
  });

  it("boolean or null → truthy 기반", () => {
    const result = execute("or", [{ type: "boolean", value: true }, { type: "null" } as Value]);
    expect(result).toEqual({ ok: true, value: { type: "boolean", value: true } });
  });

  it("not(true) → false", () => {
    const result = execute("not", [{ type: "boolean", value: true }]);
    expect(result).toEqual({ ok: true, value: { type: "boolean", value: false } });
  });

  it("not(null) → true", () => {
    const result = execute("not", [{ type: "null" } as Value]);
    expect(result).toEqual({ ok: true, value: { type: "boolean", value: true } });
  });

  it("미지원 타입 조합 → lookup 실패", () => {
    expect(registry.lookup("+", ["string", "string"])).toBeUndefined();
  });
});
