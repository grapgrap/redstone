import type { OperatorDefinition } from "../../registry";
import type { Operator } from "../../ast";
import type { NumberValue, CurrencyValue, Value } from "../../type-system/values";
import { success, failure } from "../../result";

const executeNumberArithmetic = (operator: Operator, operands: Value[]) => {
  const left = operands[0] as NumberValue;
  const right = operands[1] as NumberValue;

  if ((operator === "/" || operator === "%") && right.value === 0) {
    return failure({
      category: "arithmetic",
      message: "0으로 나눌 수 없습니다",
      node: operands[0] as never,
    });
  }

  const operations: Record<string, (a: number, b: number) => number> = {
    "+": (a, b) => a + b,
    "-": (a, b) => a - b,
    "*": (a, b) => a * b,
    "/": (a, b) => a / b,
    "%": (a, b) => a % b,
  };

  const result = operations[operator]!(left.value, right.value);
  return success({ type: "number" as const, value: result });
};

const executeCurrencyArithmetic = (operator: Operator, operands: Value[]) => {
  const left = operands[0] as CurrencyValue;
  const right = operands[1] as CurrencyValue;

  if (left.value.code !== right.value.code) {
    return failure({
      category: "arithmetic",
      message: `이종 통화 연산: ${left.value.code}와 ${right.value.code}`,
      node: operands[0] as never,
    });
  }

  if ((operator === "/" || operator === "%") && right.value.amount === 0) {
    return failure({
      category: "arithmetic",
      message: "0으로 나눌 수 없습니다",
      node: operands[0] as never,
    });
  }

  const operations: Record<string, (a: number, b: number) => number> = {
    "+": (a, b) => a + b,
    "-": (a, b) => a - b,
    "*": (a, b) => a * b,
    "/": (a, b) => a / b,
    "%": (a, b) => a % b,
  };

  const result = operations[operator]!(left.value.amount, right.value.amount);
  return success({
    type: "currency" as const,
    value: { amount: result, code: left.value.code },
  });
};

export const NumberArithmetic: OperatorDefinition = {
  name: "arithmetic",
  operators: ["+", "-", "*", "/", "%"],
  operands: ["number", "number"],
  returnType: { type: "number" },
  execute: executeNumberArithmetic,
};

export const CurrencyArithmetic: OperatorDefinition = {
  name: "arithmetic",
  operators: ["+", "-", "*", "/", "%"],
  operands: ["currency", "currency"],
  returnType: { type: "currency" },
  execute: executeCurrencyArithmetic,
};
