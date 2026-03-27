import { describe, it, expect, beforeAll } from "vitest";
import type { Expression } from "../ast";
import type { ContextSchema } from "../schema";
import {
  createTypeRegistry,
  createOperatorRegistry,
  createFunctionRegistry,
  createConversionRegistry,
} from "../registry";
import { registerBuiltins } from "../builtins";
import { validate } from "../validator/validator";
import { infer } from "../validator/infer";
import type { Diagnostic } from "../validator/diagnostic";

const types = createTypeRegistry();
const operators = createOperatorRegistry();
const functions = createFunctionRegistry();
const conversions = createConversionRegistry();

beforeAll(() => {
  registerBuiltins(types, operators, functions, conversions);
});

const schema: ContextSchema = {
  fields: {
    price: { type: "number" },
    quantity: { type: "number" },
    name: { type: "string" },
    isActive: { type: "boolean" },
    discount: { type: "number", optional: true },
    total: { type: "currency" },
    user: {
      type: "object",
      properties: {
        name: { type: "string" },
        age: { type: "number", optional: true },
        vip: { type: "boolean" },
      },
    },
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
  },
};

const runValidate = (expression: Expression) =>
  validate(expression, schema, types, operators, functions);

const runInfer = (expression: Expression) => {
  const diagnostics: Diagnostic[] = [];
  const result = infer(expression, schema, types, operators, functions, diagnostics);
  return { result, diagnostics };
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("유효한 AST — 빈 diagnostic", () => {
  it("리터럴", () => {
    expect(runValidate({ type: "number", value: 42 })).toEqual([]);
  });

  it("identifier + 산술", () => {
    const expr: Expression = {
      type: "operator",
      operator: "+",
      operands: [
        { type: "identifier", name: "price" },
        { type: "identifier", name: "quantity" },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("access 체인", () => {
    const expr: Expression = {
      type: "access",
      object: { type: "identifier", name: "user" },
      property: "name",
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("currency 필드 접근 + 산술", () => {
    const expr: Expression = {
      type: "operator",
      operator: "*",
      operands: [
        { type: "access", object: { type: "identifier", name: "total" }, property: "amount" },
        { type: "number", value: 1.1 },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("coalesce 후 연산", () => {
    const expr: Expression = {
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
        { type: "number", value: 100 },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("타입 에러 검출", () => {
  it("string + number → diagnostic", () => {
    const expr: Expression = {
      type: "operator",
      operator: "+",
      operands: [
        { type: "identifier", name: "name" },
        { type: "identifier", name: "price" },
      ],
    };
    const diagnostics = runValidate(expr);
    expect(diagnostics.length).toBeGreaterThan(0);
    expect(diagnostics.some((d) => d.category === "type")).toBe(true);
  });

  it("미존재 identifier → diagnostic", () => {
    const expr: Expression = { type: "identifier", name: "unknown" };
    const diagnostics = runValidate(expr);
    expect(diagnostics.some((d) => d.category === "reference")).toBe(true);
  });

  it("optional 타입에 직접 연산 → diagnostic", () => {
    const expr: Expression = {
      type: "operator",
      operator: "+",
      operands: [
        { type: "identifier", name: "discount" },
        { type: "number", value: 1 },
      ],
    };
    const diagnostics = runValidate(expr);
    expect(diagnostics.some((d) => d.message.includes("optional"))).toBe(true);
  });

  it("미등록 함수 → diagnostic", () => {
    const expr: Expression = { type: "function", name: "nonexistent", params: [] };
    const diagnostics = runValidate(expr);
    expect(diagnostics.some((d) => d.category === "reference")).toBe(true);
  });

  it("함수 인자 수 불일치 → diagnostic", () => {
    const expr: Expression = {
      type: "function",
      name: "sum",
      params: [],
    };
    const diagnostics = runValidate(expr);
    expect(diagnostics.some((d) => d.category === "structure")).toBe(true);
  });

  it("복수 에러 한 번에 수집", () => {
    // 미존재 identifier + 미등록 함수
    const expr: Expression = {
      type: "operator",
      operator: "+",
      operands: [
        { type: "identifier", name: "unknown1" },
        {
          type: "function",
          name: "nonexistent",
          params: [{ type: "identifier", name: "unknown2" }],
        },
      ],
    };
    const diagnostics = runValidate(expr);
    expect(diagnostics.length).toBeGreaterThanOrEqual(2);
  });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("타입 추론 정확성", () => {
  it("currency.amount → number", () => {
    const expr: Expression = {
      type: "access",
      object: { type: "identifier", name: "total" },
      property: "amount",
    };
    expect(runInfer(expr).result).toEqual({ type: "number" });
  });

  it("price > 100 → boolean", () => {
    const expr: Expression = {
      type: "operator",
      operator: ">",
      operands: [
        { type: "identifier", name: "price" },
        { type: "number", value: 100 },
      ],
    };
    expect(runInfer(expr).result).toEqual({ type: "boolean" });
  });

  it("optional 필드 → optional 타입", () => {
    expect(runInfer({ type: "identifier", name: "discount" }).result.type).toBe("optional");
  });

  it("optional 객체 필드 → optional 전파", () => {
    const expr: Expression = {
      type: "access",
      object: { type: "identifier", name: "user" },
      property: "age",
    };
    expect(runInfer(expr).result.type).toBe("optional");
  });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("복합 비즈니스 규칙 — validator", () => {
  it("filter + map + sum 파이프라인 유효성", () => {
    // sum(map(filter(orders, o => o.active), o => o.amount))
    const expr: Expression = {
      type: "function",
      name: "sum",
      params: [
        {
          type: "function",
          name: "map",
          params: [
            {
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
            },
            {
              type: "lambda",
              params: ["order"],
              body: {
                type: "access",
                object: { type: "identifier", name: "order" },
                property: "amount",
              },
            },
          ],
        },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("(price * quantity > threshold) and user.vip 유효성", () => {
    const expr: Expression = {
      type: "operator",
      operator: "and",
      operands: [
        {
          type: "operator",
          operator: ">",
          operands: [
            {
              type: "operator",
              operator: "*",
              operands: [
                { type: "identifier", name: "price" },
                { type: "identifier", name: "quantity" },
              ],
            },
            { type: "number", value: 10000 },
          ],
        },
        {
          type: "access",
          object: { type: "identifier", name: "user" },
          property: "vip",
        },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("coalesce(user.age, 0) + 10 유효성", () => {
    const expr: Expression = {
      type: "operator",
      operator: "+",
      operands: [
        {
          type: "function",
          name: "coalesce",
          params: [
            { type: "access", object: { type: "identifier", name: "user" }, property: "age" },
            { type: "number", value: 0 },
          ],
        },
        { type: "number", value: 10 },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });
});
