import type { OperatorDefinition } from "./model";
import type { CurrencyValue, NumberValue, Value } from "../type-system/model";
import type { Failure } from "../evaluator/model";
import { success, failure } from "../evaluator/model";

const assertSameCurrency = (
  left: CurrencyValue,
  right: CurrencyValue,
  category: string,
  node: Value,
): Failure | undefined => {
  if (left.value.code !== right.value.code) {
    return failure({
      category,
      message: `이종 통화 ${category === "arithmetic" ? "연산" : "비교"}: ${left.value.code}와 ${right.value.code}`,
      node: node as never,
    });
  }
  return undefined;
};

// ─── 동종 통화 연산 ───────────────────────────────

export const CurrencyAddSubtract: OperatorDefinition = {
  name: "arithmetic",
  operators: ["+", "-"],
  operands: ["currency", "currency"],
  returnType: { type: "currency" },
  execute: (operator, operands) => {
    const left = operands[0] as CurrencyValue;
    const right = operands[1] as CurrencyValue;

    const currencyCheck = assertSameCurrency(left, right, "arithmetic", operands[0]!);
    if (currencyCheck) return currencyCheck;

    const result =
      operator === "+"
        ? left.value.amount + right.value.amount
        : left.value.amount - right.value.amount;

    return success({
      type: "currency" as const,
      value: { amount: result, code: left.value.code },
    });
  },
};

export const CurrencyDivision: OperatorDefinition = {
  name: "arithmetic",
  operators: ["/"],
  operands: ["currency", "currency"],
  returnType: { type: "number" },
  execute: (_operator, operands) => {
    const left = operands[0] as CurrencyValue;
    const right = operands[1] as CurrencyValue;

    const currencyCheck = assertSameCurrency(left, right, "arithmetic", operands[0]!);
    if (currencyCheck) return currencyCheck;

    if (right.value.amount === 0) {
      return failure({
        category: "arithmetic",
        message: "0으로 나눌 수 없습니다",
        node: operands[0] as never,
      });
    }

    return success({ type: "number" as const, value: left.value.amount / right.value.amount });
  },
};

export const CurrencyModulo: OperatorDefinition = {
  name: "arithmetic",
  operators: ["%"],
  operands: ["currency", "currency"],
  returnType: { type: "currency" },
  execute: (_operator, operands) => {
    const left = operands[0] as CurrencyValue;
    const right = operands[1] as CurrencyValue;

    const currencyCheck = assertSameCurrency(left, right, "arithmetic", operands[0]!);
    if (currencyCheck) return currencyCheck;

    if (right.value.amount === 0) {
      return failure({
        category: "arithmetic",
        message: "0으로 나눌 수 없습니다",
        node: operands[0] as never,
      });
    }

    return success({
      type: "currency" as const,
      value: { amount: left.value.amount % right.value.amount, code: left.value.code },
    });
  },
};

// ─── 통화 비교 ────────────────────────────────────

const comparison: Record<string, (a: number, b: number) => boolean> = {
  ">": (a, b) => a > b,
  "<": (a, b) => a < b,
  ">=": (a, b) => a >= b,
  "<=": (a, b) => a <= b,
};

export const CurrencyComparable: OperatorDefinition = {
  name: "comparable",
  operators: [">", "<", ">=", "<="],
  operands: ["currency", "currency"],
  returnType: { type: "boolean" },
  execute: (operator, operands) => {
    const left = operands[0] as CurrencyValue;
    const right = operands[1] as CurrencyValue;

    const currencyCheck = assertSameCurrency(left, right, "comparison", operands[0]!);
    if (currencyCheck) return currencyCheck;

    return success({
      type: "boolean" as const,
      value: comparison[operator]!(left.value.amount, right.value.amount),
    });
  },
};

// ─── 통화 × 숫자 스케일링 ─────────────────────────

export const CurrencyNumberScale: OperatorDefinition = {
  name: "arithmetic",
  operators: ["*"],
  operands: ["currency", "number"],
  returnType: { type: "currency" },
  execute: (_operator, operands) => {
    const currency = operands[0] as CurrencyValue;
    const number = operands[1] as NumberValue;
    return success({
      type: "currency" as const,
      value: { amount: currency.value.amount * number.value, code: currency.value.code },
    });
  },
};

export const NumberCurrencyScale: OperatorDefinition = {
  name: "arithmetic",
  operators: ["*"],
  operands: ["number", "currency"],
  returnType: { type: "currency" },
  execute: (_operator, operands) => {
    const number = operands[0] as NumberValue;
    const currency = operands[1] as CurrencyValue;
    return success({
      type: "currency" as const,
      value: { amount: number.value * currency.value.amount, code: currency.value.code },
    });
  },
};

export const CurrencyNumberDivide: OperatorDefinition = {
  name: "arithmetic",
  operators: ["/"],
  operands: ["currency", "number"],
  returnType: { type: "currency" },
  execute: (_operator, operands) => {
    const currency = operands[0] as CurrencyValue;
    const number = operands[1] as NumberValue;

    if (number.value === 0) {
      return failure({
        category: "arithmetic",
        message: "0으로 나눌 수 없습니다",
        node: operands[0] as never,
      });
    }

    return success({
      type: "currency" as const,
      value: { amount: currency.value.amount / number.value, code: currency.value.code },
    });
  },
};
