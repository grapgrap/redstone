import { describe, it, expect, beforeAll } from "vitest";
import type { Expression } from "../ast/model";
import type { ContextSchema } from "../schema/model";
import { createTypeRegistry } from "../type-system/registry";
import { createOperatorRegistry } from "../operator/registry";
import { createFunctionRegistry } from "../function/registry";
import { createConversionRegistry } from "../conversion/registry";
import { registerBuiltins } from "../builtins";
import { validate } from "../validator/validator";
import { infer } from "../validator/infer";
import type { Diagnostic } from "../validator/model";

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
    tags: {
      type: "array",
      items: { type: "string" },
    },
    category: {
      type: "enum",
      values: ["food", "electronics", "clothing"],
    },
    createdAt: { type: "datetime" },
    birthDate: { type: "date" },
    checkInTime: { type: "time" },
    unitPrice: { type: "currency" },
  },
};

const runValidate = (expression: Expression) =>
  validate(expression, schema, types, operators, functions, conversions);

const runInfer = (expression: Expression) => {
  const diagnostics: Diagnostic[] = [];
  const result = infer(expression, schema, types, operators, functions, conversions, diagnostics);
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

  it("datetime 리터럴", () => {
    expect(runValidate({ type: "datetime", value: "2026-03-28T12:00:00Z" })).toEqual([]);
  });

  it("date 리터럴", () => {
    expect(
      runValidate({ type: "date", value: { date: "2026-03-28", timezone: "Asia/Seoul" } }),
    ).toEqual([]);
  });

  it("time 리터럴", () => {
    expect(runValidate({ type: "time", value: { time: "14:30:00", timezone: "UTC" } })).toEqual([]);
  });

  it("통화 비교", () => {
    const expr: Expression = {
      type: "operator",
      operator: ">",
      operands: [
        { type: "identifier", name: "total" },
        { type: "currency", value: { amount: 10000, code: "KRW" } },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("통화 * 숫자 스케일링", () => {
    const expr: Expression = {
      type: "operator",
      operator: "*",
      operands: [
        { type: "identifier", name: "unitPrice" },
        { type: "identifier", name: "quantity" },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("숫자 * 통화 (교환법칙)", () => {
    const expr: Expression = {
      type: "operator",
      operator: "*",
      operands: [
        { type: "identifier", name: "quantity" },
        { type: "identifier", name: "unitPrice" },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("통화 / 숫자", () => {
    const expr: Expression = {
      type: "operator",
      operator: "/",
      operands: [
        { type: "identifier", name: "unitPrice" },
        { type: "number", value: 2 },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("통화 / 통화 → number 비율", () => {
    const expr: Expression = {
      type: "operator",
      operator: "/",
      operands: [
        { type: "identifier", name: "unitPrice" },
        { type: "identifier", name: "total" },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("contains: string", () => {
    const expr: Expression = {
      type: "operator",
      operator: "contains",
      operands: [
        { type: "identifier", name: "name" },
        { type: "string", value: "Kim" },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("contains: array", () => {
    const expr: Expression = {
      type: "operator",
      operator: "contains",
      operands: [
        { type: "identifier", name: "tags" },
        { type: "string", value: "vip" },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("enum 필드 문자열 비교", () => {
    const expr: Expression = {
      type: "operator",
      operator: "==",
      operands: [
        { type: "identifier", name: "category" },
        { type: "string", value: "food" },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("명시적 형변환 toDate", () => {
    const expr: Expression = {
      type: "function",
      name: "toDate",
      params: [{ type: "datetime", value: "2026-03-28T12:00:00Z" }],
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("명시적 형변환 toTime", () => {
    const expr: Expression = {
      type: "function",
      name: "toTime",
      params: [{ type: "datetime", value: "2026-03-28T12:00:00Z" }],
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("datetime 비교", () => {
    const expr: Expression = {
      type: "operator",
      operator: ">",
      operands: [
        { type: "identifier", name: "createdAt" },
        { type: "datetime", value: "2026-01-01T00:00:00Z" },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("date 비교", () => {
    const expr: Expression = {
      type: "operator",
      operator: ">=",
      operands: [
        { type: "identifier", name: "birthDate" },
        { type: "date", value: { date: "2000-01-01", timezone: "UTC" } },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("time 비교", () => {
    const expr: Expression = {
      type: "operator",
      operator: "<",
      operands: [
        { type: "identifier", name: "checkInTime" },
        { type: "time", value: { time: "18:00:00", timezone: "UTC" } },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("toDate 후 비교 체인", () => {
    const expr: Expression = {
      type: "operator",
      operator: ">",
      operands: [
        { type: "function", name: "toDate", params: [{ type: "identifier", name: "createdAt" }] },
        { type: "identifier", name: "birthDate" },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("date 구조체 필드 접근", () => {
    const expr: Expression = {
      type: "access",
      object: { type: "identifier", name: "birthDate" },
      property: "date",
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("time 구조체 필드 접근", () => {
    const expr: Expression = {
      type: "access",
      object: { type: "identifier", name: "checkInTime" },
      property: "time",
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("배열 인덱스 접근", () => {
    const expr: Expression = {
      type: "index",
      object: { type: "identifier", name: "orders" },
      index: { type: "number", value: 0 },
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
    const expr: Expression = { type: "function", name: "sum", params: [] };
    const diagnostics = runValidate(expr);
    expect(diagnostics.some((d) => d.category === "structure")).toBe(true);
  });

  it("복수 에러 한 번에 수집", () => {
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

  it("이종 타입 동등 비교 → diagnostic", () => {
    const expr: Expression = {
      type: "operator",
      operator: "==",
      operands: [
        { type: "identifier", name: "name" },
        { type: "identifier", name: "price" },
      ],
    };
    const diagnostics = runValidate(expr);
    expect(diagnostics.some((d) => d.category === "type")).toBe(true);
  });

  it("not(string) → diagnostic", () => {
    const expr: Expression = {
      type: "operator",
      operator: "not",
      operands: [{ type: "identifier", name: "name" }],
    };
    const diagnostics = runValidate(expr);
    expect(diagnostics.some((d) => d.category === "type")).toBe(true);
  });

  it("number contains → diagnostic", () => {
    const expr: Expression = {
      type: "operator",
      operator: "contains",
      operands: [
        { type: "identifier", name: "price" },
        { type: "number", value: 1 },
      ],
    };
    const diagnostics = runValidate(expr);
    expect(diagnostics.some((d) => d.category === "type")).toBe(true);
  });

  it("string contains number → diagnostic", () => {
    const expr: Expression = {
      type: "operator",
      operator: "contains",
      operands: [
        { type: "identifier", name: "name" },
        { type: "number", value: 1 },
      ],
    };
    const diagnostics = runValidate(expr);
    expect(diagnostics.some((d) => d.category === "type")).toBe(true);
  });

  it("비배열 인덱스 접근 → diagnostic", () => {
    const expr: Expression = {
      type: "index",
      object: { type: "identifier", name: "name" },
      index: { type: "number", value: 0 },
    };
    const diagnostics = runValidate(expr);
    expect(diagnostics.some((d) => d.category === "type")).toBe(true);
  });

  it("미존재 속성 접근 → diagnostic", () => {
    const expr: Expression = {
      type: "access",
      object: { type: "identifier", name: "user" },
      property: "email",
    };
    const diagnostics = runValidate(expr);
    expect(diagnostics.some((d) => d.category === "reference")).toBe(true);
  });

  it("형변환 소스 타입 불일치 → diagnostic", () => {
    const expr: Expression = {
      type: "function",
      name: "toDate",
      params: [{ type: "string", value: "not-datetime" }],
    };
    const diagnostics = runValidate(expr);
    expect(diagnostics.some((d) => d.category === "type")).toBe(true);
  });

  it("형변환 인자 수 불일치 → diagnostic", () => {
    const expr: Expression = {
      type: "function",
      name: "toDate",
      params: [
        { type: "datetime", value: "2026-03-28T00:00:00Z" },
        { type: "datetime", value: "2026-03-29T00:00:00Z" },
      ],
    };
    const diagnostics = runValidate(expr);
    expect(diagnostics.some((d) => d.category === "structure")).toBe(true);
  });

  it("array<string> contains number → diagnostic", () => {
    const expr: Expression = {
      type: "operator",
      operator: "contains",
      operands: [
        { type: "identifier", name: "tags" },
        { type: "number", value: 42 },
      ],
    };
    const diagnostics = runValidate(expr);
    expect(diagnostics.some((d) => d.category === "type")).toBe(true);
  });

  it("lambda 단독 사용 → diagnostic", () => {
    const expr: Expression = {
      type: "lambda",
      params: ["x"],
      body: { type: "identifier", name: "x" },
    };
    const diagnostics = runValidate(expr);
    expect(diagnostics.some((d) => d.category === "structure")).toBe(true);
  });

  it("연산자 피연산자 수 불일치 → diagnostic", () => {
    const expr: Expression = {
      type: "operator",
      operator: "+",
      operands: [{ type: "number", value: 1 }],
    };
    const diagnostics = runValidate(expr);
    expect(diagnostics.some((d) => d.category === "structure")).toBe(true);
  });

  it("미존재 구조체 필드 접근 → diagnostic", () => {
    const expr: Expression = {
      type: "access",
      object: { type: "identifier", name: "total" },
      property: "unknown",
    };
    const diagnostics = runValidate(expr);
    expect(diagnostics.some((d) => d.category === "reference")).toBe(true);
  });

  it("optional contains → diagnostic", () => {
    const expr: Expression = {
      type: "operator",
      operator: "contains",
      operands: [
        { type: "identifier", name: "discount" },
        { type: "number", value: 1 },
      ],
    };
    const diagnostics = runValidate(expr);
    expect(diagnostics.some((d) => d.message.includes("optional"))).toBe(true);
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

  it("currency.code → string", () => {
    const expr: Expression = {
      type: "access",
      object: { type: "identifier", name: "total" },
      property: "code",
    };
    expect(runInfer(expr).result).toEqual({ type: "string" });
  });

  it("date.date → string", () => {
    const expr: Expression = {
      type: "access",
      object: { type: "identifier", name: "birthDate" },
      property: "date",
    };
    expect(runInfer(expr).result).toEqual({ type: "string" });
  });

  it("time.timezone → string", () => {
    const expr: Expression = {
      type: "access",
      object: { type: "identifier", name: "checkInTime" },
      property: "timezone",
    };
    expect(runInfer(expr).result).toEqual({ type: "string" });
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

  it("enum 필드 → string", () => {
    expect(runInfer({ type: "identifier", name: "category" }).result).toEqual({ type: "string" });
  });

  it("contains → boolean", () => {
    const expr: Expression = {
      type: "operator",
      operator: "contains",
      operands: [
        { type: "identifier", name: "name" },
        { type: "string", value: "K" },
      ],
    };
    expect(runInfer(expr).result).toEqual({ type: "boolean" });
  });

  it("array contains → boolean", () => {
    const expr: Expression = {
      type: "operator",
      operator: "contains",
      operands: [
        { type: "identifier", name: "tags" },
        { type: "string", value: "vip" },
      ],
    };
    expect(runInfer(expr).result).toEqual({ type: "boolean" });
  });

  it("toDate → date", () => {
    const expr: Expression = {
      type: "function",
      name: "toDate",
      params: [{ type: "datetime", value: "2026-03-28T12:00:00Z" }],
    };
    expect(runInfer(expr).result).toEqual({ type: "date" });
  });

  it("toTime → time", () => {
    const expr: Expression = {
      type: "function",
      name: "toTime",
      params: [{ type: "datetime", value: "2026-03-28T12:00:00Z" }],
    };
    expect(runInfer(expr).result).toEqual({ type: "time" });
  });

  it("datetime > datetime → boolean", () => {
    const expr: Expression = {
      type: "operator",
      operator: ">",
      operands: [
        { type: "identifier", name: "createdAt" },
        { type: "datetime", value: "2026-01-01T00:00:00Z" },
      ],
    };
    expect(runInfer(expr).result).toEqual({ type: "boolean" });
  });

  it("date >= date → boolean", () => {
    const expr: Expression = {
      type: "operator",
      operator: ">=",
      operands: [
        { type: "identifier", name: "birthDate" },
        { type: "date", value: { date: "2000-01-01", timezone: "UTC" } },
      ],
    };
    expect(runInfer(expr).result).toEqual({ type: "boolean" });
  });

  it("currency / currency → number (비율)", () => {
    const expr: Expression = {
      type: "operator",
      operator: "/",
      operands: [
        { type: "identifier", name: "unitPrice" },
        { type: "identifier", name: "total" },
      ],
    };
    expect(runInfer(expr).result).toEqual({ type: "number" });
  });

  it("currency * number → currency", () => {
    const expr: Expression = {
      type: "operator",
      operator: "*",
      operands: [
        { type: "identifier", name: "unitPrice" },
        { type: "identifier", name: "quantity" },
      ],
    };
    expect(runInfer(expr).result).toEqual({ type: "currency" });
  });

  it("number * currency → currency", () => {
    const expr: Expression = {
      type: "operator",
      operator: "*",
      operands: [
        { type: "identifier", name: "quantity" },
        { type: "identifier", name: "unitPrice" },
      ],
    };
    expect(runInfer(expr).result).toEqual({ type: "currency" });
  });

  it("currency / number → currency", () => {
    const expr: Expression = {
      type: "operator",
      operator: "/",
      operands: [
        { type: "identifier", name: "unitPrice" },
        { type: "number", value: 2 },
      ],
    };
    expect(runInfer(expr).result).toEqual({ type: "currency" });
  });

  it("배열 인덱스 접근 → 원소 타입 (object)", () => {
    const expr: Expression = {
      type: "index",
      object: { type: "identifier", name: "orders" },
      index: { type: "number", value: 0 },
    };
    const { result } = runInfer(expr);
    expect(result.type).toBe("object");
  });

  it("배열 인덱스 → 속성 접근 체인", () => {
    const expr: Expression = {
      type: "access",
      object: {
        type: "index",
        object: { type: "identifier", name: "orders" },
        index: { type: "number", value: 0 },
      },
      property: "amount",
    };
    expect(runInfer(expr).result).toEqual({ type: "number" });
  });

  it("datetime 리터럴 → datetime", () => {
    expect(runInfer({ type: "datetime", value: "2026-03-28T12:00:00Z" }).result).toEqual({
      type: "datetime",
    });
  });

  it("filter → array 타입 보존", () => {
    const expr: Expression = {
      type: "function",
      name: "filter",
      params: [
        { type: "identifier", name: "orders" },
        {
          type: "lambda",
          params: ["o"],
          body: { type: "access", object: { type: "identifier", name: "o" }, property: "active" },
        },
      ],
    };
    const { result } = runInfer(expr);
    expect(result.type).toBe("array");
  });

  it("map → 변환된 타입의 array", () => {
    const expr: Expression = {
      type: "function",
      name: "map",
      params: [
        { type: "identifier", name: "orders" },
        {
          type: "lambda",
          params: ["o"],
          body: { type: "access", object: { type: "identifier", name: "o" }, property: "amount" },
        },
      ],
    };
    const { result } = runInfer(expr);
    expect(result.type).toBe("array");
  });

  it("sum → number", () => {
    const expr: Expression = {
      type: "function",
      name: "sum",
      params: [
        {
          type: "function",
          name: "map",
          params: [
            { type: "identifier", name: "orders" },
            {
              type: "lambda",
              params: ["o"],
              body: {
                type: "access",
                object: { type: "identifier", name: "o" },
                property: "amount",
              },
            },
          ],
        },
      ],
    };
    expect(runInfer(expr).result).toEqual({ type: "number" });
  });

  it("any → boolean", () => {
    const expr: Expression = {
      type: "function",
      name: "any",
      params: [
        { type: "identifier", name: "orders" },
        {
          type: "lambda",
          params: ["o"],
          body: { type: "access", object: { type: "identifier", name: "o" }, property: "active" },
        },
      ],
    };
    expect(runInfer(expr).result).toEqual({ type: "boolean" });
  });

  it("every → boolean", () => {
    const expr: Expression = {
      type: "function",
      name: "every",
      params: [
        { type: "identifier", name: "orders" },
        {
          type: "lambda",
          params: ["o"],
          body: { type: "access", object: { type: "identifier", name: "o" }, property: "active" },
        },
      ],
    };
    expect(runInfer(expr).result).toEqual({ type: "boolean" });
  });

  it("coalesce → unwrapped 타입", () => {
    const expr: Expression = {
      type: "function",
      name: "coalesce",
      params: [
        { type: "identifier", name: "discount" },
        { type: "number", value: 0 },
      ],
    };
    expect(runInfer(expr).result).toEqual({ type: "number" });
  });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("복합 비즈니스 규칙 — validator", () => {
  it("filter + map + sum 파이프라인 유효성", () => {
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
        { type: "access", object: { type: "identifier", name: "user" }, property: "vip" },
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

  it("unitPrice * quantity > total (통화 교차 타입 + 비교)", () => {
    const expr: Expression = {
      type: "operator",
      operator: ">",
      operands: [
        {
          type: "operator",
          operator: "*",
          operands: [
            { type: "identifier", name: "unitPrice" },
            { type: "identifier", name: "quantity" },
          ],
        },
        { type: "identifier", name: "total" },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("tags contains category (enum을 string으로 비교)", () => {
    const expr: Expression = {
      type: "operator",
      operator: "contains",
      operands: [
        { type: "identifier", name: "tags" },
        { type: "identifier", name: "category" },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("any(orders, o => o.status == category) — lambda 안에서 외부 참조", () => {
    const expr: Expression = {
      type: "function",
      name: "any",
      params: [
        { type: "identifier", name: "orders" },
        {
          type: "lambda",
          params: ["o"],
          body: {
            type: "operator",
            operator: "==",
            operands: [
              { type: "access", object: { type: "identifier", name: "o" }, property: "status" },
              { type: "identifier", name: "category" },
            ],
          },
        },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("name contains 'Kim' and isActive — 복합 조건", () => {
    const expr: Expression = {
      type: "operator",
      operator: "and",
      operands: [
        {
          type: "operator",
          operator: "contains",
          operands: [
            { type: "identifier", name: "name" },
            { type: "string", value: "Kim" },
          ],
        },
        { type: "identifier", name: "isActive" },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("toDate(createdAt) >= birthDate — 변환 후 비교", () => {
    const expr: Expression = {
      type: "operator",
      operator: ">=",
      operands: [
        { type: "function", name: "toDate", params: [{ type: "identifier", name: "createdAt" }] },
        { type: "identifier", name: "birthDate" },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });

  it("between 패턴 유효성: start <= date and date <= end", () => {
    const target: Expression = { type: "identifier", name: "birthDate" };
    const expr: Expression = {
      type: "operator",
      operator: "and",
      operands: [
        {
          type: "operator",
          operator: ">=",
          operands: [target, { type: "date", value: { date: "2000-01-01", timezone: "UTC" } }],
        },
        {
          type: "operator",
          operator: "<=",
          operands: [target, { type: "date", value: { date: "2010-12-31", timezone: "UTC" } }],
        },
      ],
    };
    expect(runValidate(expr)).toEqual([]);
  });
});
