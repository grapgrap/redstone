import { describe, it, expect, beforeAll } from "vitest";
import type { Expression } from "../ast";
import type { Value } from "../type-system/values";
import {
  createTypeRegistry,
  createOperatorRegistry,
  createFunctionRegistry,
  createConversionRegistry,
} from "../registry";
import { registerBuiltins } from "../builtins";
import { createContext } from "../evaluator/context";
import { evaluate } from "../evaluator/evaluator";

const types = createTypeRegistry();
const operators = createOperatorRegistry();
const functions = createFunctionRegistry();
const conversions = createConversionRegistry();

beforeAll(() => {
  registerBuiltins(types, operators, functions, conversions);
});

const run = (expression: Expression, context: Record<string, unknown> = {}): Value => {
  const ctx = createContext(context);
  const result = evaluate(expression, ctx, types, operators, functions);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};

const runFailure = (expression: Expression, context: Record<string, unknown> = {}): string => {
  const ctx = createContext(context);
  const result = evaluate(expression, ctx, types, operators, functions);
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

  it("null", () => {
    expect(run({ type: "null" } as Expression)).toEqual({ type: "null" });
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

  it("구조체 필드 접근: currency.amount", () => {
    const expr: Expression = {
      type: "access",
      object: { type: "currency", value: { amount: 1500, code: "KRW" } },
      property: "amount",
    };
    expect(run(expr)).toEqual({ type: "number", value: 1500 });
  });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

describe("산술 + 비교", () => {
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

  it("동종 통화 덧셈", () => {
    const expr: Expression = {
      type: "operator",
      operator: "+",
      operands: [
        { type: "currency", value: { amount: 1000, code: "KRW" } },
        { type: "currency", value: { amount: 2000, code: "KRW" } },
      ],
    };
    expect(run(expr)).toEqual({ type: "currency", value: { amount: 3000, code: "KRW" } });
  });

  it("이종 통화 연산 → failure", () => {
    const expr: Expression = {
      type: "operator",
      operator: "+",
      operands: [
        { type: "currency", value: { amount: 1000, code: "KRW" } },
        { type: "currency", value: { amount: 10, code: "USD" } },
      ],
    };
    expect(runFailure(expr)).toContain("이종");
  });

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

  it("단축 평가: false and (에러) → false (우항 평가 안 함)", () => {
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
    // 단축 평가로 우항의 0 나누기가 실행되지 않아야 한다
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

  it("not(null) → true", () => {
    const expr: Expression = {
      type: "operator",
      operator: "not",
      operands: [{ type: "null" } as Expression],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: true });
  });

  it("null and true → false (null은 falsy)", () => {
    const expr: Expression = {
      type: "operator",
      operator: "and",
      operands: [{ type: "null" } as Expression, { type: "boolean", value: true }],
    };
    expect(run(expr)).toEqual({ type: "boolean", value: false });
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

  it("미등록 함수 → failure", () => {
    const expr: Expression = { type: "function", name: "unknown", params: [] };
    expect(runFailure(expr)).toContain("unknown");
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
    // (price * quantity > threshold) and isVip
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
        {
          type: "access",
          object: { type: "identifier", name: "user" },
          property: "vip",
        },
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
    // 활성 주문의 금액 합계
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
    // active orders: 15000 + 20000 = 35000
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
        {
          type: "access",
          object: { type: "identifier", name: "user" },
          property: "vip",
        },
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
    // (age >= 18 and age < 65) and (score > 80 or isVip)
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

  it("(a == b) != (c == d) — 이중 비교의 논리 부정", () => {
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
    // (1 == 1) = true, (2 == 3) = false, true != false = true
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
    // 외부 and의 좌항이 false → 전체 단축, 내부의 0 나누기 실행되지 않음
    expect(run(expr)).toEqual({ type: "boolean", value: false });
  });

  it("any(items, i => i.price * i.quantity > 200) and not(every(items, i => i.taxable))", () => {
    // 200 초과 항목이 있고, 모든 항목이 taxable은 아닌 경우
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
    // items: 100*3=300>200 ✓, not(every taxable) = not(false) = true → true and true = true
    expect(run(expr, ctx)).toEqual({ type: "boolean", value: true });
  });

  it("3단 논리 중첩: (A or B) and (C or D) and (E or F)", () => {
    // ((A or B) and (C or D)) and (E or F)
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
