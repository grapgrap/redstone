import { describe, it, expect } from "vitest";
import { validate } from "../validator";
import { infer } from "../infer";
import type { Expression } from "../../ast/model";
import type { ContextSchema } from "../../schema/model";
import type { Diagnostic } from "../model";
import { createTypeRegistry } from "../../type-system/registry";
import { createOperatorRegistry } from "../../operator/registry";
import { createFunctionRegistry } from "../../function/registry";
import { createConversionRegistry } from "../../conversion/registry";
import { registerBuiltins } from "../../builtins";

// ─── 공통 셋업 ─────────────────────────────────

const types = createTypeRegistry();
const operators = createOperatorRegistry();
const functions = createFunctionRegistry();
const conversions = createConversionRegistry();
registerBuiltins(types, operators, functions, conversions);

const schema: ContextSchema = {
  fields: {
    price: { type: "number" },
    quantity: { type: "number" },
    isActive: { type: "boolean" },
    name: { type: "string" },
    discount: { type: "number", optional: true },
    total: { type: "currency" },
    orders: {
      type: "array",
      items: {
        type: "object",
        properties: {
          amount: { type: "number" },
          status: { type: "string" },
          active: { type: "boolean" },
        },
      },
    },
    user: {
      type: "object",
      properties: {
        name: { type: "string" },
        age: { type: "number", optional: true },
      },
    },
  },
};

// ─── 구조 검증 ─────────────────────────────────

describe("구조 검증", () => {
  it("유효한 AST → 빈 diagnostic", () => {
    const expression: Expression = { type: "number", value: 42 };
    const result = validate(expression, schema, types, operators, functions, conversions);
    expect(result).toEqual([]);
  });

  it("미등록 함수 → diagnostic", () => {
    const expression: Expression = { type: "function", name: "unknown", params: [] };
    const result = validate(expression, schema, types, operators, functions, conversions);
    expect(result.some((d) => d.category === "reference")).toBe(true);
  });

  it("함수 인자 수 불일치 → diagnostic", () => {
    const expression: Expression = { type: "function", name: "sum", params: [] };
    const result = validate(expression, schema, types, operators, functions, conversions);
    expect(result.some((d) => d.category === "structure")).toBe(true);
  });

  it("연산자 항수 불일치 → diagnostic", () => {
    const expression: Expression = {
      type: "operator",
      operator: "+",
      operands: [{ type: "number", value: 1 }],
    };
    const result = validate(expression, schema, types, operators, functions, conversions);
    expect(result.some((d) => d.category === "structure")).toBe(true);
  });
});

// ─── 타입 추론 ─────────────────────────────────

describe("타입 추론", () => {
  const inferType = (
    expression: Expression,
    scope?: Record<string, import("../../type-system/type-expression").TypeExpression>,
  ) => {
    const diagnostics: Diagnostic[] = [];
    const result = infer(
      expression,
      schema,
      types,
      operators,
      functions,
      conversions,
      diagnostics,
      scope,
    );
    return { result, diagnostics };
  };

  it("리터럴 → 해당 타입", () => {
    expect(inferType({ type: "number", value: 42 }).result).toEqual({ type: "number" });
    expect(inferType({ type: "string", value: "hello" }).result).toEqual({ type: "string" });
    expect(inferType({ type: "boolean", value: true }).result).toEqual({ type: "boolean" });
  });

  it("identifier → schema 기반 타입", () => {
    expect(inferType({ type: "identifier", name: "price" }).result).toEqual({ type: "number" });
    expect(inferType({ type: "identifier", name: "name" }).result).toEqual({ type: "string" });
  });

  it("미존재 identifier → diagnostic", () => {
    const { diagnostics } = inferType({ type: "identifier", name: "unknown" });
    expect(diagnostics.length).toBeGreaterThan(0);
  });

  it("access 체인 → 중첩 타입 추론", () => {
    const expression: Expression = {
      type: "access",
      object: { type: "identifier", name: "user" },
      property: "name",
    };
    expect(inferType(expression).result).toEqual({ type: "string" });
  });

  it("currency.amount → TypeRegistry 경유", () => {
    const expression: Expression = {
      type: "access",
      object: { type: "identifier", name: "total" },
      property: "amount",
    };
    expect(inferType(expression).result).toEqual({ type: "number" });
  });

  it("currency.code → TypeRegistry 경유", () => {
    const expression: Expression = {
      type: "access",
      object: { type: "identifier", name: "total" },
      property: "code",
    };
    expect(inferType(expression).result).toEqual({ type: "string" });
  });

  it("연산자 → returnType 추론", () => {
    const expression: Expression = {
      type: "operator",
      operator: "+",
      operands: [
        { type: "identifier", name: "price" },
        { type: "identifier", name: "quantity" },
      ],
    };
    expect(inferType(expression).result).toEqual({ type: "number" });
  });

  it("비교 연산자 → boolean", () => {
    const expression: Expression = {
      type: "operator",
      operator: ">",
      operands: [
        { type: "identifier", name: "price" },
        { type: "number", value: 100 },
      ],
    };
    expect(inferType(expression).result).toEqual({ type: "boolean" });
  });

  it("미지원 타입 조합 → diagnostic", () => {
    const expression: Expression = {
      type: "operator",
      operator: "+",
      operands: [
        { type: "identifier", name: "name" },
        { type: "identifier", name: "price" },
      ],
    };
    const { diagnostics } = inferType(expression);
    expect(diagnostics.length).toBeGreaterThan(0);
  });
});

// ─── 함수 타입 추론 ────────────────────────────

describe("함수 타입 추론", () => {
  const inferType = (expression: Expression) => {
    const diagnostics: Diagnostic[] = [];
    const result = infer(expression, schema, types, operators, functions, conversions, diagnostics);
    return { result, diagnostics };
  };

  it("비제네릭 함수 (sum) → number", () => {
    const expression: Expression = {
      type: "function",
      name: "sum",
      params: [{ type: "identifier", name: "orders" }],
    };
    expect(inferType(expression).result).toEqual({ type: "number" });
  });

  it("filter → 타입 변수 해소 + 반환 타입", () => {
    const expression: Expression = {
      type: "function",
      name: "filter",
      params: [
        { type: "identifier", name: "orders" },
        {
          type: "lambda",
          params: ["order"],
          body: {
            type: "access",
            object: { type: "identifier", name: "order" },
            property: "active",
          },
        },
      ],
    };
    const { result } = inferType(expression);
    expect(result.type).toBe("array");
  });
});

// ─── optional 처리 ─────────────────────────────

describe("optional 처리", () => {
  const inferType = (expression: Expression) => {
    const diagnostics: Diagnostic[] = [];
    const result = infer(expression, schema, types, operators, functions, conversions, diagnostics);
    return { result, diagnostics };
  };

  it("optional 필드 → optional 타입", () => {
    const { result } = inferType({ type: "identifier", name: "discount" });
    expect(result.type).toBe("optional");
  });

  it("optional 타입에 직접 연산 → diagnostic", () => {
    const expression: Expression = {
      type: "operator",
      operator: "+",
      operands: [
        { type: "identifier", name: "discount" },
        { type: "number", value: 1 },
      ],
    };
    const { diagnostics } = inferType(expression);
    expect(diagnostics.some((d) => d.message.includes("optional"))).toBe(true);
  });

  it("coalesce 후 연산 → 유효", () => {
    const expression: Expression = {
      type: "operator",
      operator: "+",
      operands: [
        {
          type: "function",
          name: "coalesce",
          params: [
            { type: "identifier", name: "discount" },
            { type: "number", value: 0 },
          ],
        },
        { type: "number", value: 1 },
      ],
    };
    const { result, diagnostics } = inferType(expression);
    expect(diagnostics).toEqual([]);
    expect(result).toEqual({ type: "number" });
  });

  it("optional 객체 필드 접근 → optional 전파", () => {
    const expression: Expression = {
      type: "access",
      object: { type: "identifier", name: "user" },
      property: "age",
    };
    const { result } = inferType(expression);
    expect(result.type).toBe("optional");
  });
});
