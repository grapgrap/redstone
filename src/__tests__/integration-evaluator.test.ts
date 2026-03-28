import { describe, it, expect, beforeAll } from "vitest";
import type { Expression } from "../ast/model";
import type { Value } from "../type-system/model";
import { createTypeRegistry } from "../type-system/registry";
import { createOperatorRegistry } from "../operator/registry";
import { createFunctionRegistry } from "../function/registry";
import { createConversionRegistry } from "../conversion/registry";
import { registerBuiltins } from "../builtins";
import { createContext } from "../context/context";
import { evaluate } from "../evaluator/evaluator";

const types = createTypeRegistry();
const operators = createOperatorRegistry();
const functions = createFunctionRegistry();
const conversions = createConversionRegistry();

beforeAll(() => {
  registerBuiltins(types, operators, functions, conversions);
});

const run = (expression: Expression, context: Record<string, unknown> = {}): Value => {
  const ctx = createContext(context, types);
  const result = evaluate(expression, ctx, types, operators, functions, conversions);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};

const runFailure = (expression: Expression, context: Record<string, unknown> = {}): string => {
  const ctx = createContext(context, types);
  const result = evaluate(expression, ctx, types, operators, functions, conversions);
  if (result.ok) throw new Error("Expected failure but got success");
  return result.error.message;
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("리터럴", () => {
  it("숫자", () => {
    expect(run({ type: "number", value: 42 })).toEqual({ type: "number", value: 42 });
  });

  it("문자열", () => {
    expect(run({ type: "string", value: "hello" })).toEqual({ type: "string", value: "hello" });
  });

  it("boolean", () => {
    expect(run({ type: "boolean", value: true })).toEqual({ type: "boolean", value: true });
    expect(run({ type: "boolean", value: false })).toEqual({ type: "boolean", value: false });
  });

  it("null", () => {
    expect(run({ type: "null" } as Expression)).toEqual({ type: "null" });
  });

  it("datetime", () => {
    const expr: Expression = { type: "datetime", value: "2026-03-28T12:00:00Z" };
    expect(run(expr)).toEqual({ type: "datetime", value: "2026-03-28T12:00:00Z" });
  });

  it("date", () => {
    const expr: Expression = {
      type: "date",
      value: { date: "2026-03-28", timezone: "Asia/Seoul" },
    };
    expect(run(expr)).toEqual({
      type: "date",
      value: { date: "2026-03-28", timezone: "Asia/Seoul" },
    });
  });

  it("time", () => {
    const expr: Expression = { type: "time", value: { time: "14:30:00", timezone: "Asia/Seoul" } };
    expect(run(expr)).toEqual({
      type: "time",
      value: { time: "14:30:00", timezone: "Asia/Seoul" },
    });
  });

  it("currency", () => {
    const expr: Expression = { type: "currency", value: { amount: 1000, code: "KRW" } };
    expect(run(expr)).toEqual({ type: "currency", value: { amount: 1000, code: "KRW" } });
  });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("context 참조", () => {
  it("단순 identifier", () => {
    expect(run({ type: "identifier", name: "name" }, { name: "Kim" })).toEqual({
      type: "string",
      value: "Kim",
    });
  });

  it("미존재 identifier → null", () => {
    expect(run({ type: "identifier", name: "unknown" }, {})).toEqual({ type: "null" });
  });

  it("중첩 access: user.name", () => {
    const expr: Expression = {
      type: "access",
      object: { type: "identifier", name: "user" },
      property: "name",
    };
    expect(run(expr, { user: { name: "Kim" } })).toEqual({ type: "string", value: "Kim" });
  });

  it("깊은 access 체인: user.address.city", () => {
    const expr: Expression = {
      type: "access",
      object: {
        type: "access",
        object: { type: "identifier", name: "user" },
        property: "address",
      },
      property: "city",
    };
    expect(run(expr, { user: { address: { city: "서울" } } })).toEqual({
      type: "string",
      value: "서울",
    });
  });

  it("null 전파: unknown.name → null", () => {
    const expr: Expression = {
      type: "access",
      object: { type: "identifier", name: "unknown" },
      property: "name",
    };
    expect(run(expr, {})).toEqual({ type: "null" });
  });

  it("배열 인덱스 접근: items[0]", () => {
    const expr: Expression = {
      type: "index",
      object: { type: "identifier", name: "items" },
      index: { type: "number", value: 0 },
    };
    expect(run(expr, { items: [10, 20, 30] })).toEqual({ type: "number", value: 10 });
  });

  it("배열 범위 초과 인덱스 → null", () => {
    const expr: Expression = {
      type: "index",
      object: { type: "identifier", name: "items" },
      index: { type: "number", value: 99 },
    };
    expect(run(expr, { items: [10, 20] })).toEqual({ type: "null" });
  });

  it("null 배열 인덱스 → null 전파", () => {
    const expr: Expression = {
      type: "index",
      object: { type: "identifier", name: "missing" },
      index: { type: "number", value: 0 },
    };
    expect(run(expr, {})).toEqual({ type: "null" });
  });

  it("비배열 인덱스 접근 → failure", () => {
    const expr: Expression = {
      type: "index",
      object: { type: "identifier", name: "name" },
      index: { type: "number", value: 0 },
    };
    expect(runFailure(expr, { name: "Kim" })).toContain("배열");
  });

  it("비숫자 인덱스 → failure", () => {
    const expr: Expression = {
      type: "index",
      object: { type: "identifier", name: "items" },
      index: { type: "string", value: "abc" },
    };
    expect(runFailure(expr, { items: [1, 2] })).toContain("숫자");
  });

  it("구조체 필드 접근: currency.amount", () => {
    const expr: Expression = {
      type: "access",
      object: { type: "currency", value: { amount: 1500, code: "KRW" } },
      property: "amount",
    };
    expect(run(expr)).toEqual({ type: "number", value: 1500 });
  });

  it("구조체 필드 접근: currency.code", () => {
    const expr: Expression = {
      type: "access",
      object: { type: "currency", value: { amount: 1500, code: "KRW" } },
      property: "code",
    };
    expect(run(expr)).toEqual({ type: "string", value: "KRW" });
  });

  it("구조체 필드 접근: date.date, date.timezone", () => {
    const dateExpr: Expression = {
      type: "date",
      value: { date: "2026-03-28", timezone: "Asia/Seoul" },
    };
    expect(run({ type: "access", object: dateExpr, property: "date" })).toEqual({
      type: "string",
      value: "2026-03-28",
    });
    expect(run({ type: "access", object: dateExpr, property: "timezone" })).toEqual({
      type: "string",
      value: "Asia/Seoul",
    });
  });

  it("구조체 필드 접근: time.time, time.timezone", () => {
    const timeExpr: Expression = { type: "time", value: { time: "14:30:00", timezone: "UTC" } };
    expect(run({ type: "access", object: timeExpr, property: "time" })).toEqual({
      type: "string",
      value: "14:30:00",
    });
    expect(run({ type: "access", object: timeExpr, property: "timezone" })).toEqual({
      type: "string",
      value: "UTC",
    });
  });

  it("context에서 boolean 값 참조", () => {
    expect(run({ type: "identifier", name: "active" }, { active: true })).toEqual({
      type: "boolean",
      value: true,
    });
  });

  it("context에서 null 값 참조", () => {
    expect(run({ type: "identifier", name: "value" }, { value: null })).toEqual({ type: "null" });
  });

  it("context에서 배열 값 참조", () => {
    const result = run({ type: "identifier", name: "items" }, { items: [1, "two", true] });
    expect(result).toEqual({
      type: "array",
      items: [
        { type: "number", value: 1 },
        { type: "string", value: "two" },
        { type: "boolean", value: true },
      ],
    });
  });

  it("context에서 currency 구조체 인식", () => {
    expect(
      run({ type: "identifier", name: "price" }, { price: { amount: 1000, code: "KRW" } }),
    ).toEqual({ type: "currency", value: { amount: 1000, code: "KRW" } });
  });

  it("context에서 date 구조체 인식", () => {
    expect(
      run({ type: "identifier", name: "d" }, { d: { date: "2026-03-28", timezone: "Asia/Seoul" } }),
    ).toEqual({ type: "date", value: { date: "2026-03-28", timezone: "Asia/Seoul" } });
  });

  it("context에서 time 구조체 인식", () => {
    expect(
      run({ type: "identifier", name: "t" }, { t: { time: "14:30:00", timezone: "UTC" } }),
    ).toEqual({ type: "time", value: { time: "14:30:00", timezone: "UTC" } });
  });

  it("중첩 객체 안 구조체 인식: user.balance → currency", () => {
    const expr: Expression = {
      type: "access",
      object: { type: "identifier", name: "user" },
      property: "balance",
    };
    expect(run(expr, { user: { balance: { amount: 5000, code: "KRW" } } })).toEqual({
      type: "currency",
      value: { amount: 5000, code: "KRW" },
    });
  });

  it("배열 안 구조체 인식: prices[0] → currency", () => {
    const expr: Expression = {
      type: "index",
      object: { type: "identifier", name: "prices" },
      index: { type: "number", value: 0 },
    };
    expect(
      run(expr, {
        prices: [
          { amount: 1000, code: "KRW" },
          { amount: 2000, code: "USD" },
        ],
      }),
    ).toEqual({ type: "currency", value: { amount: 1000, code: "KRW" } });
  });

  it("필드 수가 다르면 구조체로 매칭하지 않음", () => {
    const result = run(
      { type: "identifier", name: "data" },
      { data: { amount: 1000, code: "KRW", extra: "field" } },
    );
    expect(result.type).toBe("object");
  });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("산술 연산", () => {
  it("1 + 2 = 3", () => {
    const expr: Expression = {
      type: "operator",
      operator: "+",
      operands: [
        { type: "number", value: 1 },
        { type: "number", value: 2 },
      ],
    };
    expect(run(expr)).toEqual({ type: "number", value: 3 });
  });

  it("10 - 3 = 7", () => {
    const expr: Expression = {
      type: "operator",
      operator: "-",
      operands: [
        { type: "number", value: 10 },
        { type: "number", value: 3 },
      ],
    };
    expect(run(expr)).toEqual({ type: "number", value: 7 });
  });

  it("price * quantity (context 참조)", () => {
    const expr: Expression = {
      type: "operator",
      operator: "*",
      operands: [
        { type: "identifier", name: "price" },
        { type: "identifier", name: "quantity" },
      ],
    };
    expect(run(expr, { price: 100, quantity: 5 })).toEqual({ type: "number", value: 500 });
  });

  it("10 / 3 (소수점)", () => {
    const expr: Expression = {
      type: "operator",
      operator: "/",
      operands: [
        { type: "number", value: 10 },
        { type: "number", value: 3 },
      ],
    };
    const result = run(expr);
    expect(result.type).toBe("number");
    expect((result as { value: number }).value).toBeCloseTo(3.333, 2);
  });

  it("10 % 3 = 1", () => {
    const expr: Expression = {
      type: "operator",
      operator: "%",
      operands: [
        { type: "number", value: 10 },
        { type: "number", value: 3 },
      ],
    };
    expect(run(expr)).toEqual({ type: "number", value: 1 });
  });

  it("0으로 나누기 → failure", () => {
    const expr: Expression = {
      type: "operator",
      operator: "/",
      operands: [
        { type: "number", value: 10 },
        { type: "number", value: 0 },
      ],
    };
    expect(runFailure(expr)).toContain("0");
  });

  it("0으로 모듈로 → failure", () => {
    const expr: Expression = {
      type: "operator",
      operator: "%",
      operands: [
        { type: "number", value: 10 },
        { type: "number", value: 0 },
      ],
    };
    expect(runFailure(expr)).toContain("0");
  });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("비교 연산", () => {
  it("total > 10000", () => {
    const expr: Expression = {
      type: "operator",
      operator: ">",
      operands: [
        { type: "identifier", name: "total" },
        { type: "number", value: 10000 },
      ],
    };
    expect(run(expr, { total: 15000 })).toEqual({ type: "boolean", value: true });
    expect(run(expr, { total: 5000 })).toEqual({ type: "boolean", value: false });
  });

  it("age < 18", () => {
    const expr: Expression = {
      type: "operator",
      operator: "<",
      operands: [
        { type: "identifier", name: "age" },
        { type: "number", value: 18 },
      ],
    };
    expect(run(expr, { age: 15 })).toEqual({ type: "boolean", value: true });
    expect(run(expr, { age: 25 })).toEqual({ type: "boolean", value: false });
  });

  it("score >= 80", () => {
    const expr: Expression = {
      type: "operator",
      operator: ">=",
      operands: [
        { type: "identifier", name: "score" },
        { type: "number", value: 80 },
      ],
    };
    expect(run(expr, { score: 80 })).toEqual({ type: "boolean", value: true });
    expect(run(expr, { score: 79 })).toEqual({ type: "boolean", value: false });
  });

  it("count <= 5", () => {
    const expr: Expression = {
      type: "operator",
      operator: "<=",
      operands: [
        { type: "identifier", name: "count" },
        { type: "number", value: 5 },
      ],
    };
    expect(run(expr, { count: 5 })).toEqual({ type: "boolean", value: true });
    expect(run(expr, { count: 6 })).toEqual({ type: "boolean", value: false });
  });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("동등성 비교", () => {
  it("문자열 동등 비교", () => {
    const expr: Expression = {
      type: "operator",
      operator: "==",
      operands: [
        { type: "identifier", name: "status" },
        { type: "string", value: "active" },
      ],
    };
    expect(run(expr, { status: "active" })).toEqual({ type: "boolean", value: true });
    expect(run(expr, { status: "inactive" })).toEqual({ type: "boolean", value: false });
  });

  it("숫자 부등 비교", () => {
    const expr: Expression = {
      type: "operator",
      operator: "!=",
      operands: [
        { type: "number", value: 1 },
        { type: "number", value: 2 },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });

  it("boolean 동등 비교", () => {
    const expr: Expression = {
      type: "operator",
      operator: "==",
      operands: [
        { type: "boolean", value: true },
        { type: "boolean", value: true },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });

  it("null 동등 비교", () => {
    const expr: Expression = {
      type: "operator",
      operator: "==",
      operands: [{ type: "null" } as Expression, { type: "null" } as Expression],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });

  it("datetime 동등 비교", () => {
    const expr: Expression = {
      type: "operator",
      operator: "==",
      operands: [
        { type: "datetime", value: "2026-03-28T12:00:00Z" },
        { type: "datetime", value: "2026-03-28T12:00:00Z" },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });

  it("date 동등 비교", () => {
    const a: Expression = { type: "date", value: { date: "2026-03-28", timezone: "Asia/Seoul" } };
    const b: Expression = { type: "date", value: { date: "2026-03-28", timezone: "Asia/Seoul" } };
    expect(run({ type: "operator", operator: "==", operands: [a, b] })).toEqual({
      type: "boolean",
      value: true,
    });
  });

  it("date 부등 비교 (다른 timezone)", () => {
    const a: Expression = { type: "date", value: { date: "2026-03-28", timezone: "Asia/Seoul" } };
    const b: Expression = { type: "date", value: { date: "2026-03-28", timezone: "UTC" } };
    expect(run({ type: "operator", operator: "!=", operands: [a, b] })).toEqual({
      type: "boolean",
      value: true,
    });
  });

  it("time 동등 비교", () => {
    const a: Expression = { type: "time", value: { time: "14:30:00", timezone: "UTC" } };
    const b: Expression = { type: "time", value: { time: "14:30:00", timezone: "UTC" } };
    expect(run({ type: "operator", operator: "==", operands: [a, b] })).toEqual({
      type: "boolean",
      value: true,
    });
  });

  it("currency 동등 비교", () => {
    const a: Expression = { type: "currency", value: { amount: 1000, code: "KRW" } };
    const b: Expression = { type: "currency", value: { amount: 1000, code: "KRW" } };
    expect(run({ type: "operator", operator: "==", operands: [a, b] })).toEqual({
      type: "boolean",
      value: true,
    });
  });

  it("currency 부등 비교 (다른 금액)", () => {
    const a: Expression = { type: "currency", value: { amount: 1000, code: "KRW" } };
    const b: Expression = { type: "currency", value: { amount: 2000, code: "KRW" } };
    expect(run({ type: "operator", operator: "!=", operands: [a, b] })).toEqual({
      type: "boolean",
      value: true,
    });
  });

  it("배열 동등 비교", () => {
    const items = [
      { type: "number" as const, value: 1 },
      { type: "number" as const, value: 2 },
    ];
    const a: Expression = { type: "identifier", name: "a" };
    const b: Expression = { type: "identifier", name: "b" };
    expect(
      run({ type: "operator", operator: "==", operands: [a, b] }, { a: [1, 2], b: [1, 2] }),
    ).toEqual({ type: "boolean", value: true });
    expect(
      run({ type: "operator", operator: "==", operands: [a, b] }, { a: [1, 2], b: [1, 3] }),
    ).toEqual({ type: "boolean", value: false });
  });

  it("객체 동등 비교", () => {
    const a: Expression = { type: "identifier", name: "a" };
    const b: Expression = { type: "identifier", name: "b" };
    expect(
      run({ type: "operator", operator: "==", operands: [a, b] }, { a: { x: 1 }, b: { x: 1 } }),
    ).toEqual({ type: "boolean", value: true });
    expect(
      run({ type: "operator", operator: "==", operands: [a, b] }, { a: { x: 1 }, b: { x: 2 } }),
    ).toEqual({ type: "boolean", value: false });
  });

  it("이종 타입 동등 비교 → failure", () => {
    const expr: Expression = {
      type: "operator",
      operator: "==",
      operands: [
        { type: "number", value: 1 },
        { type: "string", value: "1" },
      ],
    };
    expect(runFailure(expr)).toContain("==");
  });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("논리 연산 + null 처리", () => {
  it("true and true → true", () => {
    const expr: Expression = {
      type: "operator",
      operator: "and",
      operands: [
        { type: "boolean", value: true },
        { type: "boolean", value: true },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });

  it("true and false → false", () => {
    const expr: Expression = {
      type: "operator",
      operator: "and",
      operands: [
        { type: "boolean", value: true },
        { type: "boolean", value: false },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: false });
  });

  it("false or true → true", () => {
    const expr: Expression = {
      type: "operator",
      operator: "or",
      operands: [
        { type: "boolean", value: false },
        { type: "boolean", value: true },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });

  it("단축 평가: false and (에러) → false", () => {
    const expr: Expression = {
      type: "operator",
      operator: "and",
      operands: [
        { type: "boolean", value: false },
        {
          type: "operator",
          operator: "/",
          operands: [
            { type: "number", value: 1 },
            { type: "number", value: 0 },
          ],
        },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: false });
  });

  it("단축 평가: true or (에러) → true", () => {
    const expr: Expression = {
      type: "operator",
      operator: "or",
      operands: [
        { type: "boolean", value: true },
        {
          type: "operator",
          operator: "/",
          operands: [
            { type: "number", value: 1 },
            { type: "number", value: 0 },
          ],
        },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });

  it("not(true) → false", () => {
    const expr: Expression = {
      type: "operator",
      operator: "not",
      operands: [{ type: "boolean", value: true }],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: false });
  });

  it("not(false) → true", () => {
    const expr: Expression = {
      type: "operator",
      operator: "not",
      operands: [{ type: "boolean", value: false }],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });

  it("not(null) → true", () => {
    const expr: Expression = {
      type: "operator",
      operator: "not",
      operands: [{ type: "null" } as Expression],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });

  it("null and true → false", () => {
    const expr: Expression = {
      type: "operator",
      operator: "and",
      operands: [{ type: "null" } as Expression, { type: "boolean", value: true }],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: false });
  });

  it("null or false → false", () => {
    const expr: Expression = {
      type: "operator",
      operator: "or",
      operands: [{ type: "null" } as Expression, { type: "boolean", value: false }],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: false });
  });

  it("null or true → true", () => {
    const expr: Expression = {
      type: "operator",
      operator: "or",
      operands: [{ type: "null" } as Expression, { type: "boolean", value: true }],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });

  it("not(string) → failure", () => {
    const expr: Expression = {
      type: "operator",
      operator: "not",
      operands: [{ type: "string", value: "hello" }],
    };
    expect(runFailure(expr)).toContain("boolean");
  });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("통화 연산", () => {
  const krw1000: Expression = { type: "currency", value: { amount: 1000, code: "KRW" } };
  const krw2000: Expression = { type: "currency", value: { amount: 2000, code: "KRW" } };
  const usd10: Expression = { type: "currency", value: { amount: 10, code: "USD" } };

  it("동종 통화 덧셈", () => {
    expect(run({ type: "operator", operator: "+", operands: [krw1000, krw2000] })).toEqual({
      type: "currency",
      value: { amount: 3000, code: "KRW" },
    });
  });

  it("동종 통화 뺄셈", () => {
    expect(run({ type: "operator", operator: "-", operands: [krw2000, krw1000] })).toEqual({
      type: "currency",
      value: { amount: 1000, code: "KRW" },
    });
  });

  it("통화 / 통화 → 비율 (number)", () => {
    expect(run({ type: "operator", operator: "/", operands: [krw2000, krw1000] })).toEqual({
      type: "number",
      value: 2,
    });
  });

  it("통화 % 통화 → 나머지 (currency)", () => {
    const krw1500: Expression = { type: "currency", value: { amount: 1500, code: "KRW" } };
    expect(run({ type: "operator", operator: "%", operands: [krw1500, krw1000] })).toEqual({
      type: "currency",
      value: { amount: 500, code: "KRW" },
    });
  });

  it("이종 통화 연산 → failure", () => {
    expect(runFailure({ type: "operator", operator: "+", operands: [krw1000, usd10] })).toContain(
      "이종",
    );
  });

  it("통화 * 숫자 → 스케일링", () => {
    expect(
      run({ type: "operator", operator: "*", operands: [krw1000, { type: "number", value: 3 }] }),
    ).toEqual({ type: "currency", value: { amount: 3000, code: "KRW" } });
  });

  it("숫자 * 통화 → 스케일링 (교환법칙)", () => {
    expect(
      run({ type: "operator", operator: "*", operands: [{ type: "number", value: 3 }, krw1000] }),
    ).toEqual({ type: "currency", value: { amount: 3000, code: "KRW" } });
  });

  it("통화 / 숫자 → 분할", () => {
    expect(
      run({ type: "operator", operator: "/", operands: [krw2000, { type: "number", value: 4 }] }),
    ).toEqual({ type: "currency", value: { amount: 500, code: "KRW" } });
  });

  it("통화 / 0 → failure", () => {
    expect(
      runFailure({
        type: "operator",
        operator: "/",
        operands: [krw1000, { type: "number", value: 0 }],
      }),
    ).toContain("0");
  });

  it("통화 비교: >", () => {
    expect(run({ type: "operator", operator: ">", operands: [krw2000, krw1000] })).toEqual({
      type: "boolean",
      value: true,
    });
  });

  it("통화 비교: <=", () => {
    expect(run({ type: "operator", operator: "<=", operands: [krw1000, krw1000] })).toEqual({
      type: "boolean",
      value: true,
    });
  });

  it("이종 통화 비교 → failure", () => {
    expect(runFailure({ type: "operator", operator: ">", operands: [krw1000, usd10] })).toContain(
      "이종",
    );
  });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("contains 연산자", () => {
  it("string contains 부분문자열 → true", () => {
    const expr: Expression = {
      type: "operator",
      operator: "contains",
      operands: [
        { type: "string", value: "hello world" },
        { type: "string", value: "world" },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });

  it("string contains 미존재 → false", () => {
    const expr: Expression = {
      type: "operator",
      operator: "contains",
      operands: [
        { type: "string", value: "hello" },
        { type: "string", value: "xyz" },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: false });
  });

  it("string contains 빈 문자열 → true", () => {
    const expr: Expression = {
      type: "operator",
      operator: "contains",
      operands: [
        { type: "string", value: "hello" },
        { type: "string", value: "" },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });

  it("array contains 원소 → true", () => {
    const expr: Expression = {
      type: "operator",
      operator: "contains",
      operands: [
        { type: "identifier", name: "items" },
        { type: "number", value: 20 },
      ],
    };
    expect(run(expr, { items: [10, 20, 30] })).toEqual({ type: "boolean", value: true });
  });

  it("array contains 미존재 원소 → false", () => {
    const expr: Expression = {
      type: "operator",
      operator: "contains",
      operands: [
        { type: "identifier", name: "items" },
        { type: "number", value: 99 },
      ],
    };
    expect(run(expr, { items: [10, 20, 30] })).toEqual({ type: "boolean", value: false });
  });

  it("array contains 문자열 원소", () => {
    const expr: Expression = {
      type: "operator",
      operator: "contains",
      operands: [
        { type: "identifier", name: "tags" },
        { type: "string", value: "vip" },
      ],
    };
    expect(run(expr, { tags: ["normal", "vip", "gold"] })).toEqual({
      type: "boolean",
      value: true,
    });
  });

  it("array contains 빈 배열 → false", () => {
    const expr: Expression = {
      type: "operator",
      operator: "contains",
      operands: [
        { type: "identifier", name: "items" },
        { type: "number", value: 1 },
      ],
    };
    expect(run(expr, { items: [] })).toEqual({ type: "boolean", value: false });
  });

  it("number contains → failure", () => {
    const expr: Expression = {
      type: "operator",
      operator: "contains",
      operands: [
        { type: "number", value: 42 },
        { type: "number", value: 4 },
      ],
    };
    expect(runFailure(expr)).toContain("contains");
  });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("명시적 형변환: datetime → date, time", () => {
  it("toDate: datetime → date", () => {
    const expr: Expression = {
      type: "function",
      name: "toDate",
      params: [{ type: "datetime", value: "2026-03-28T12:00:00Z" }],
    };
    expect(run(expr)).toEqual({ type: "date", value: { date: "2026-03-28", timezone: "UTC" } });
  });

  it("toDate: timezone 보존", () => {
    const expr: Expression = {
      type: "function",
      name: "toDate",
      params: [{ type: "datetime", value: "2026-03-28T21:00:00+09:00" }],
    };
    expect(run(expr)).toEqual({ type: "date", value: { date: "2026-03-28", timezone: "+09:00" } });
  });

  it("toTime: datetime → time", () => {
    const expr: Expression = {
      type: "function",
      name: "toTime",
      params: [{ type: "datetime", value: "2026-03-28T14:30:00Z" }],
    };
    expect(run(expr)).toEqual({ type: "time", value: { time: "14:30:00", timezone: "UTC" } });
  });

  it("toDate: 잘못된 형식 → failure", () => {
    const expr: Expression = {
      type: "function",
      name: "toDate",
      params: [{ type: "datetime", value: "not-a-date" }],
    };
    expect(runFailure(expr)).toContain("변환");
  });

  it("변환 후 비교: toDate(datetime) > date", () => {
    const expr: Expression = {
      type: "operator",
      operator: ">",
      operands: [
        {
          type: "function",
          name: "toDate",
          params: [{ type: "datetime", value: "2026-03-29T00:00:00Z" }],
        },
        { type: "date", value: { date: "2026-03-28", timezone: "UTC" } },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("datetime/date/time 비교", () => {
  it("datetime > datetime", () => {
    const expr: Expression = {
      type: "operator",
      operator: ">",
      operands: [
        { type: "datetime", value: "2026-03-29T00:00:00Z" },
        { type: "datetime", value: "2026-03-28T00:00:00Z" },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });

  it("datetime <= datetime (같은 값)", () => {
    const expr: Expression = {
      type: "operator",
      operator: "<=",
      operands: [
        { type: "datetime", value: "2026-03-28T12:00:00Z" },
        { type: "datetime", value: "2026-03-28T12:00:00Z" },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });

  it("date > date (동일 timezone)", () => {
    const expr: Expression = {
      type: "operator",
      operator: ">",
      operands: [
        { type: "date", value: { date: "2026-04-01", timezone: "UTC" } },
        { type: "date", value: { date: "2026-03-28", timezone: "UTC" } },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });

  it("date < date", () => {
    const expr: Expression = {
      type: "operator",
      operator: "<",
      operands: [
        { type: "date", value: { date: "2026-03-01", timezone: "UTC" } },
        { type: "date", value: { date: "2026-03-28", timezone: "UTC" } },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });

  it("date >= date (경계)", () => {
    const expr: Expression = {
      type: "operator",
      operator: ">=",
      operands: [
        { type: "date", value: { date: "2026-03-28", timezone: "UTC" } },
        { type: "date", value: { date: "2026-03-28", timezone: "UTC" } },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });

  it("이종 timezone date 비교 → failure", () => {
    const expr: Expression = {
      type: "operator",
      operator: ">",
      operands: [
        { type: "date", value: { date: "2026-03-29", timezone: "UTC" } },
        { type: "date", value: { date: "2026-03-28", timezone: "Asia/Seoul" } },
      ],
    };
    expect(runFailure(expr)).toContain("timezone");
  });

  it("time > time (동일 timezone)", () => {
    const expr: Expression = {
      type: "operator",
      operator: ">",
      operands: [
        { type: "time", value: { time: "14:30:00", timezone: "UTC" } },
        { type: "time", value: { time: "09:00:00", timezone: "UTC" } },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });

  it("time <= time", () => {
    const expr: Expression = {
      type: "operator",
      operator: "<=",
      operands: [
        { type: "time", value: { time: "09:00:00", timezone: "UTC" } },
        { type: "time", value: { time: "17:00:00", timezone: "UTC" } },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });

  it("이종 timezone time 비교 → failure", () => {
    const expr: Expression = {
      type: "operator",
      operator: "<",
      operands: [
        { type: "time", value: { time: "09:00:00", timezone: "UTC" } },
        { type: "time", value: { time: "18:00:00", timezone: "+09:00" } },
      ],
    };
    expect(runFailure(expr)).toContain("timezone");
  });

  it("between 패턴: start <= date and date <= end", () => {
    const target: Expression = { type: "date", value: { date: "2026-03-15", timezone: "UTC" } };
    const start: Expression = { type: "date", value: { date: "2026-03-01", timezone: "UTC" } };
    const end: Expression = { type: "date", value: { date: "2026-03-31", timezone: "UTC" } };
    const expr: Expression = {
      type: "operator",
      operator: "and",
      operands: [
        { type: "operator", operator: ">=", operands: [target, start] },
        { type: "operator", operator: "<=", operands: [target, end] },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });

  it("between 패턴: 범위 밖 → false", () => {
    const target: Expression = { type: "date", value: { date: "2026-04-05", timezone: "UTC" } };
    const start: Expression = { type: "date", value: { date: "2026-03-01", timezone: "UTC" } };
    const end: Expression = { type: "date", value: { date: "2026-03-31", timezone: "UTC" } };
    const expr: Expression = {
      type: "operator",
      operator: "and",
      operands: [
        { type: "operator", operator: ">=", operands: [target, start] },
        { type: "operator", operator: "<=", operands: [target, end] },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: false });
  });

  it("between 패턴: 시간 범위 (업무 시간)", () => {
    const now: Expression = { type: "time", value: { time: "10:30:00", timezone: "UTC" } };
    const open: Expression = { type: "time", value: { time: "09:00:00", timezone: "UTC" } };
    const close: Expression = { type: "time", value: { time: "18:00:00", timezone: "UTC" } };
    const expr: Expression = {
      type: "operator",
      operator: "and",
      operands: [
        { type: "operator", operator: ">=", operands: [now, open] },
        { type: "operator", operator: "<", operands: [now, close] },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("함수", () => {
  it("coalesce: null → 기본값", () => {
    const expr: Expression = {
      type: "function",
      name: "coalesce",
      params: [{ type: "null" } as Expression, { type: "number", value: 0 }],
    };
    expect(run(expr)).toEqual({ type: "number", value: 0 });
  });

  it("coalesce: non-null → 원래 값", () => {
    const expr: Expression = {
      type: "function",
      name: "coalesce",
      params: [
        { type: "number", value: 42 },
        { type: "number", value: 0 },
      ],
    };
    expect(run(expr)).toEqual({ type: "number", value: 42 });
  });

  it("sum: 숫자 배열 합계", () => {
    const expr: Expression = {
      type: "function",
      name: "sum",
      params: [{ type: "identifier", name: "numbers" }],
    };
    expect(run(expr, { numbers: [10, 20, 30] })).toEqual({ type: "number", value: 60 });
  });

  it("sum: 빈 배열 → 0", () => {
    const expr: Expression = {
      type: "function",
      name: "sum",
      params: [{ type: "identifier", name: "numbers" }],
    };
    expect(run(expr, { numbers: [] })).toEqual({ type: "number", value: 0 });
  });

  it("filter: 조건 충족 항목만", () => {
    const expr: Expression = {
      type: "function",
      name: "filter",
      params: [
        { type: "identifier", name: "items" },
        {
          type: "lambda",
          params: ["item"],
          body: {
            type: "operator",
            operator: ">",
            operands: [
              { type: "identifier", name: "item" },
              { type: "number", value: 10 },
            ],
          },
        },
      ],
    };
    const result = run(expr, { items: [5, 15, 8, 20] });
    expect(result).toEqual({
      type: "array",
      items: [
        { type: "number", value: 15 },
        { type: "number", value: 20 },
      ],
    });
  });

  it("filter: 빈 배열 → 빈 배열", () => {
    const expr: Expression = {
      type: "function",
      name: "filter",
      params: [
        { type: "identifier", name: "items" },
        { type: "lambda", params: ["item"], body: { type: "boolean", value: true } },
      ],
    };
    expect(run(expr, { items: [] })).toEqual({ type: "array", items: [] });
  });

  it("map: 각 항목 변환", () => {
    const expr: Expression = {
      type: "function",
      name: "map",
      params: [
        { type: "identifier", name: "items" },
        {
          type: "lambda",
          params: ["item"],
          body: {
            type: "operator",
            operator: "*",
            operands: [
              { type: "identifier", name: "item" },
              { type: "number", value: 2 },
            ],
          },
        },
      ],
    };
    const result = run(expr, { items: [1, 2, 3] });
    expect(result).toEqual({
      type: "array",
      items: [
        { type: "number", value: 2 },
        { type: "number", value: 4 },
        { type: "number", value: 6 },
      ],
    });
  });

  it("map: 빈 배열 → 빈 배열", () => {
    const expr: Expression = {
      type: "function",
      name: "map",
      params: [
        { type: "identifier", name: "items" },
        { type: "lambda", params: ["item"], body: { type: "identifier", name: "item" } },
      ],
    };
    expect(run(expr, { items: [] })).toEqual({ type: "array", items: [] });
  });

  it("any: 하나라도 충족 → true", () => {
    const expr: Expression = {
      type: "function",
      name: "any",
      params: [
        { type: "identifier", name: "items" },
        {
          type: "lambda",
          params: ["i"],
          body: {
            type: "operator",
            operator: ">",
            operands: [
              { type: "identifier", name: "i" },
              { type: "number", value: 10 },
            ],
          },
        },
      ],
    };
    expect(run(expr, { items: [1, 2, 20] })).toEqual({ type: "boolean", value: true });
  });

  it("any: 빈 배열 → false", () => {
    const expr: Expression = {
      type: "function",
      name: "any",
      params: [
        { type: "identifier", name: "items" },
        { type: "lambda", params: ["i"], body: { type: "boolean", value: true } },
      ],
    };
    expect(run(expr, { items: [] })).toEqual({ type: "boolean", value: false });
  });

  it("every: 모두 충족 → true", () => {
    const expr: Expression = {
      type: "function",
      name: "every",
      params: [
        { type: "identifier", name: "items" },
        {
          type: "lambda",
          params: ["i"],
          body: {
            type: "operator",
            operator: ">",
            operands: [
              { type: "identifier", name: "i" },
              { type: "number", value: 0 },
            ],
          },
        },
      ],
    };
    expect(run(expr, { items: [1, 2, 3] })).toEqual({ type: "boolean", value: true });
  });

  it("every: 빈 배열 → true (vacuous truth)", () => {
    const expr: Expression = {
      type: "function",
      name: "every",
      params: [
        { type: "identifier", name: "items" },
        { type: "lambda", params: ["i"], body: { type: "boolean", value: false } },
      ],
    };
    expect(run(expr, { items: [] })).toEqual({ type: "boolean", value: true });
  });

  it("미등록 함수 → failure", () => {
    const expr: Expression = { type: "function", name: "unknown", params: [] };
    expect(runFailure(expr)).toContain("unknown");
  });

  it("lambda 단독 평가 → failure", () => {
    const expr: Expression = {
      type: "lambda",
      params: ["x"],
      body: { type: "identifier", name: "x" },
    };
    expect(runFailure(expr)).toContain("lambda");
  });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("lambda 스코프", () => {
  it("lambda가 외부 context 변수 참조", () => {
    // filter(items, item => item > threshold)
    const expr: Expression = {
      type: "function",
      name: "filter",
      params: [
        { type: "identifier", name: "items" },
        {
          type: "lambda",
          params: ["item"],
          body: {
            type: "operator",
            operator: ">",
            operands: [
              { type: "identifier", name: "item" },
              { type: "identifier", name: "threshold" },
            ],
          },
        },
      ],
    };
    expect(run(expr, { items: [5, 15, 8, 20], threshold: 10 })).toEqual({
      type: "array",
      items: [
        { type: "number", value: 15 },
        { type: "number", value: 20 },
      ],
    });
  });

  it("중첩 lambda: map(filter(...))", () => {
    // map(filter(items, i => i.active), i => i.name)
    const expr: Expression = {
      type: "function",
      name: "map",
      params: [
        {
          type: "function",
          name: "filter",
          params: [
            { type: "identifier", name: "items" },
            {
              type: "lambda",
              params: ["i"],
              body: {
                type: "access",
                object: { type: "identifier", name: "i" },
                property: "active",
              },
            },
          ],
        },
        {
          type: "lambda",
          params: ["i"],
          body: { type: "access", object: { type: "identifier", name: "i" }, property: "name" },
        },
      ],
    };
    const result = run(expr, {
      items: [
        { name: "A", active: true },
        { name: "B", active: false },
        { name: "C", active: true },
      ],
    });
    expect(result).toEqual({
      type: "array",
      items: [
        { type: "string", value: "A" },
        { type: "string", value: "C" },
      ],
    });
  });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("복합 비즈니스 규칙", () => {
  const businessContext = {
    user: { name: "Kim", vip: true },
    orders: [
      { amount: 15000, status: "active", active: true },
      { amount: 5000, status: "cancelled", active: false },
      { amount: 20000, status: "active", active: true },
    ],
    threshold: 10000,
  };

  it("price * quantity > threshold and isVip", () => {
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
            { type: "identifier", name: "threshold" },
          ],
        },
        { type: "access", object: { type: "identifier", name: "user" }, property: "vip" },
      ],
    };
    expect(run(expr, { ...businessContext, price: 200, quantity: 100 })).toEqual({
      type: "boolean",
      value: true,
    });
    expect(run(expr, { ...businessContext, price: 1, quantity: 1 })).toEqual({
      type: "boolean",
      value: false,
    });
  });

  it("sum(map(filter(orders, o => o.active), o => o.amount))", () => {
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
    expect(run(expr, businessContext)).toEqual({ type: "number", value: 35000 });
  });

  it("any(orders, o => o.amount > 10000) and user.vip", () => {
    const expr: Expression = {
      type: "operator",
      operator: "and",
      operands: [
        {
          type: "function",
          name: "any",
          params: [
            { type: "identifier", name: "orders" },
            {
              type: "lambda",
              params: ["o"],
              body: {
                type: "operator",
                operator: ">",
                operands: [
                  { type: "access", object: { type: "identifier", name: "o" }, property: "amount" },
                  { type: "number", value: 10000 },
                ],
              },
            },
          ],
        },
        { type: "access", object: { type: "identifier", name: "user" }, property: "vip" },
      ],
    };
    expect(run(expr, businessContext)).toEqual({ type: "boolean", value: true });
  });

  it("every(orders, o => o.status == 'active') — false", () => {
    const expr: Expression = {
      type: "function",
      name: "every",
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
              { type: "string", value: "active" },
            ],
          },
        },
      ],
    };
    expect(run(expr, businessContext)).toEqual({ type: "boolean", value: false });
  });

  it("통화 스케일링: unitPrice * quantity (context → currency * number)", () => {
    const expr: Expression = {
      type: "operator",
      operator: "*",
      operands: [
        { type: "identifier", name: "unitPrice" },
        { type: "identifier", name: "quantity" },
      ],
    };
    expect(run(expr, { unitPrice: { amount: 5000, code: "KRW" }, quantity: 3 })).toEqual({
      type: "currency",
      value: { amount: 15000, code: "KRW" },
    });
  });

  it("할인 적용: price - price * rate (context → 통화 스케일 + 뺄셈)", () => {
    const expr: Expression = {
      type: "operator",
      operator: "-",
      operands: [
        { type: "identifier", name: "price" },
        {
          type: "operator",
          operator: "*",
          operands: [
            { type: "identifier", name: "price" },
            { type: "identifier", name: "rate" },
          ],
        },
      ],
    };
    expect(run(expr, { price: { amount: 10000, code: "KRW" }, rate: 0.1 })).toEqual({
      type: "currency",
      value: { amount: 9000, code: "KRW" },
    });
  });

  it("tags contains 'vip' and score > 80", () => {
    const expr: Expression = {
      type: "operator",
      operator: "and",
      operands: [
        {
          type: "operator",
          operator: "contains",
          operands: [
            { type: "identifier", name: "tags" },
            { type: "string", value: "vip" },
          ],
        },
        {
          type: "operator",
          operator: ">",
          operands: [
            { type: "identifier", name: "score" },
            { type: "number", value: 80 },
          ],
        },
      ],
    };
    expect(run(expr, { tags: ["normal", "vip"], score: 90 })).toEqual({
      type: "boolean",
      value: true,
    });
    expect(run(expr, { tags: ["normal"], score: 90 })).toEqual({ type: "boolean", value: false });
  });

  it("coalesce(user.age, 0) > 18 — optional 안전 처리", () => {
    const expr: Expression = {
      type: "operator",
      operator: ">",
      operands: [
        {
          type: "function",
          name: "coalesce",
          params: [
            { type: "access", object: { type: "identifier", name: "user" }, property: "age" },
            { type: "number", value: 0 },
          ],
        },
        { type: "number", value: 18 },
      ],
    };
    expect(run(expr, { user: { age: 25 } })).toEqual({ type: "boolean", value: true });
    expect(run(expr, { user: {} })).toEqual({ type: "boolean", value: false });
  });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("복합 비교 + 논리 연산", () => {
  const ctx = {
    age: 25,
    score: 85,
    isVip: true,
    hasCoupon: false,
    balance: 50000,
    minBalance: 10000,
    items: [
      { price: 100, quantity: 3, taxable: true },
      { price: 200, quantity: 1, taxable: false },
      { price: 50, quantity: 5, taxable: true },
    ],
  };

  it("(age >= 18 and age < 65) and (score > 80 or isVip)", () => {
    const expr: Expression = {
      type: "operator",
      operator: "and",
      operands: [
        {
          type: "operator",
          operator: "and",
          operands: [
            {
              type: "operator",
              operator: ">=",
              operands: [
                { type: "identifier", name: "age" },
                { type: "number", value: 18 },
              ],
            },
            {
              type: "operator",
              operator: "<",
              operands: [
                { type: "identifier", name: "age" },
                { type: "number", value: 65 },
              ],
            },
          ],
        },
        {
          type: "operator",
          operator: "or",
          operands: [
            {
              type: "operator",
              operator: ">",
              operands: [
                { type: "identifier", name: "score" },
                { type: "number", value: 80 },
              ],
            },
            { type: "identifier", name: "isVip" },
          ],
        },
      ],
    };
    expect(run(expr, ctx)).toEqual({ type: "boolean", value: true });
    expect(run(expr, { ...ctx, age: 10 })).toEqual({ type: "boolean", value: false });
    expect(run(expr, { ...ctx, score: 50, isVip: false })).toEqual({
      type: "boolean",
      value: false,
    });
  });

  it("not(hasCoupon) and balance > minBalance", () => {
    const expr: Expression = {
      type: "operator",
      operator: "and",
      operands: [
        {
          type: "operator",
          operator: "not",
          operands: [{ type: "identifier", name: "hasCoupon" }],
        },
        {
          type: "operator",
          operator: ">",
          operands: [
            { type: "identifier", name: "balance" },
            { type: "identifier", name: "minBalance" },
          ],
        },
      ],
    };
    expect(run(expr, ctx)).toEqual({ type: "boolean", value: true });
    expect(run(expr, { ...ctx, hasCoupon: true })).toEqual({ type: "boolean", value: false });
  });

  it("(a == b) != (c == d)", () => {
    const expr: Expression = {
      type: "operator",
      operator: "!=",
      operands: [
        {
          type: "operator",
          operator: "==",
          operands: [
            { type: "number", value: 1 },
            { type: "number", value: 1 },
          ],
        },
        {
          type: "operator",
          operator: "==",
          operands: [
            { type: "number", value: 2 },
            { type: "number", value: 3 },
          ],
        },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });

  it("단축 평가 체인: false and (true and (에러))", () => {
    const expr: Expression = {
      type: "operator",
      operator: "and",
      operands: [
        { type: "boolean", value: false },
        {
          type: "operator",
          operator: "and",
          operands: [
            { type: "boolean", value: true },
            {
              type: "operator",
              operator: "/",
              operands: [
                { type: "number", value: 1 },
                { type: "number", value: 0 },
              ],
            },
          ],
        },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: false });
  });

  it("any(items, i => i.price * i.quantity > 200) and not(every(items, i => i.taxable))", () => {
    const expr: Expression = {
      type: "operator",
      operator: "and",
      operands: [
        {
          type: "function",
          name: "any",
          params: [
            { type: "identifier", name: "items" },
            {
              type: "lambda",
              params: ["i"],
              body: {
                type: "operator",
                operator: ">",
                operands: [
                  {
                    type: "operator",
                    operator: "*",
                    operands: [
                      {
                        type: "access",
                        object: { type: "identifier", name: "i" },
                        property: "price",
                      },
                      {
                        type: "access",
                        object: { type: "identifier", name: "i" },
                        property: "quantity",
                      },
                    ],
                  },
                  { type: "number", value: 200 },
                ],
              },
            },
          ],
        },
        {
          type: "operator",
          operator: "not",
          operands: [
            {
              type: "function",
              name: "every",
              params: [
                { type: "identifier", name: "items" },
                {
                  type: "lambda",
                  params: ["i"],
                  body: {
                    type: "access",
                    object: { type: "identifier", name: "i" },
                    property: "taxable",
                  },
                },
              ],
            },
          ],
        },
      ],
    };
    expect(run(expr, ctx)).toEqual({ type: "boolean", value: true });
  });

  it("3단 논리 중첩: (A or B) and (C or D) and (E or F)", () => {
    const expr: Expression = {
      type: "operator",
      operator: "and",
      operands: [
        {
          type: "operator",
          operator: "and",
          operands: [
            {
              type: "operator",
              operator: "or",
              operands: [
                { type: "boolean", value: true },
                { type: "boolean", value: false },
              ],
            },
            {
              type: "operator",
              operator: "or",
              operands: [
                { type: "boolean", value: false },
                { type: "boolean", value: true },
              ],
            },
          ],
        },
        {
          type: "operator",
          operator: "or",
          operands: [
            { type: "boolean", value: false },
            { type: "boolean", value: true },
          ],
        },
      ],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("엣지 케이스", () => {
  describe("인덱스 경계", () => {
    it("소수점 인덱스 → failure", () => {
      const expr: Expression = {
        type: "index",
        object: { type: "identifier", name: "items" },
        index: { type: "number", value: 1.5 },
      };
      expect(runFailure(expr, { items: [10, 20, 30] })).toBeTruthy();
    });

    it("음수 인덱스 → null", () => {
      const expr: Expression = {
        type: "index",
        object: { type: "identifier", name: "items" },
        index: { type: "number", value: -1 },
      };
      expect(run(expr, { items: [10, 20, 30] })).toEqual({ type: "null" });
    });
  });

  describe("datetime 비교 timezone 정규화", () => {
    it("UTC 기준 올바른 순서 비교", () => {
      // "...T12:00:00+09:00" = UTC 03:00, "...T04:00:00Z" = UTC 04:00
      // 따라서 04:00Z > 12:00+09:00 (= 03:00Z)
      const expr: Expression = {
        type: "operator",
        operator: ">",
        operands: [
          { type: "datetime", value: "2026-03-28T04:00:00Z" },
          { type: "datetime", value: "2026-03-28T12:00:00+09:00" },
        ],
      };
      expect(run(expr)).toEqual({ type: "boolean", value: true });
    });

    it("같은 시각, 다른 표기 → <= 동등", () => {
      const expr: Expression = {
        type: "operator",
        operator: "<=",
        operands: [
          { type: "datetime", value: "2026-03-28T03:00:00Z" },
          { type: "datetime", value: "2026-03-28T12:00:00+09:00" },
        ],
      };
      // 둘 다 UTC 03:00 → 3 <= 3 = true
      expect(run(expr)).toEqual({ type: "boolean", value: true });
    });
  });

  describe("coalesce 경계", () => {
    it("coalesce(null, null) → null", () => {
      const expr: Expression = {
        type: "function",
        name: "coalesce",
        params: [{ type: "null" } as Expression, { type: "null" } as Expression],
      };
      expect(run(expr)).toEqual({ type: "null" });
    });
  });

  describe("형변환 경계", () => {
    it("toDate: 소수점 초 포함 datetime", () => {
      const expr: Expression = {
        type: "function",
        name: "toDate",
        params: [{ type: "datetime", value: "2026-03-28T12:30:45.123Z" }],
      };
      expect(run(expr)).toEqual({ type: "date", value: { date: "2026-03-28", timezone: "UTC" } });
    });

    it("toTime: 소수점 초 포함 datetime", () => {
      const expr: Expression = {
        type: "function",
        name: "toTime",
        params: [{ type: "datetime", value: "2026-03-28T12:30:45.999Z" }],
      };
      expect(run(expr)).toEqual({ type: "time", value: { time: "12:30:45", timezone: "UTC" } });
    });

    it("toDate: timezone 없는 datetime", () => {
      const expr: Expression = {
        type: "function",
        name: "toDate",
        params: [{ type: "datetime", value: "2026-03-28T12:00:00" }],
      };
      expect(run(expr)).toEqual({ type: "date", value: { date: "2026-03-28", timezone: "UTC" } });
    });
  });

  describe("통화 경계", () => {
    it("음수 결과 허용: 10 - 20 = -10", () => {
      const expr: Expression = {
        type: "operator",
        operator: "-",
        operands: [
          { type: "currency", value: { amount: 10, code: "USD" } },
          { type: "currency", value: { amount: 20, code: "USD" } },
        ],
      };
      expect(run(expr)).toEqual({ type: "currency", value: { amount: -10, code: "USD" } });
    });

    it("0 금액 통화", () => {
      const expr: Expression = {
        type: "operator",
        operator: "+",
        operands: [
          { type: "currency", value: { amount: 0, code: "KRW" } },
          { type: "currency", value: { amount: 1000, code: "KRW" } },
        ],
      };
      expect(run(expr)).toEqual({ type: "currency", value: { amount: 1000, code: "KRW" } });
    });
  });

  describe("null 전파 일관성", () => {
    it("null.prop.prop → null (깊은 체인)", () => {
      const expr: Expression = {
        type: "access",
        object: {
          type: "access",
          object: { type: "identifier", name: "missing" },
          property: "a",
        },
        property: "b",
      };
      expect(run(expr, {})).toEqual({ type: "null" });
    });

    it("null[0].prop → null", () => {
      const expr: Expression = {
        type: "access",
        object: {
          type: "index",
          object: { type: "identifier", name: "missing" },
          index: { type: "number", value: 0 },
        },
        property: "name",
      };
      expect(run(expr, {})).toEqual({ type: "null" });
    });
  });
});
