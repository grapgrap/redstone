import type { OperatorDefinition } from "../../registry";
import type { Operator } from "../../ast";
import type { NumberValue, CurrencyValue, Value } from "../../type-system/values";
import { success, failure } from "../../result";

const compareNumbers = (operator: Operator, operands: Value[]) => {
  const left = (operands[0] as NumberValue).value;
  const right = (operands[1] as NumberValue).value;

  const operations: Record<string, (a: number, b: number) => boolean> = {
    ">": (a, b) => a > b,
    "<": (a, b) => a < b,
    ">=": (a, b) => a >= b,
    "<=": (a, b) => a <= b,
  };

  return success({ type: "boolean" as const, value: operations[operator]!(left, right) });
};

const compareCurrencies = (operator: Operator, operands: Value[]) => {
  const left = operands[0] as CurrencyValue;
  const right = operands[1] as CurrencyValue;

  if (left.value.code !== right.value.code) {
    return failure({
      category: "comparison",
      message: `이종 통화 비교: ${left.value.code}와 ${right.value.code}`,
      node: operands[0] as never,
    });
  }

  const operations: Record<string, (a: number, b: number) => boolean> = {
    ">": (a, b) => a > b,
    "<": (a, b) => a < b,
    ">=": (a, b) => a >= b,
    "<=": (a, b) => a <= b,
  };

  return success({
    type: "boolean" as const,
    value: operations[operator]!(left.value.amount, right.value.amount),
  });
};

export const NumberComparable: OperatorDefinition = {
  name: "comparable",
  operators: [">", "<", ">=", "<="],
  operands: ["number", "number"],
  returnType: { type: "boolean" },
  execute: compareNumbers,
};

export const CurrencyComparable: OperatorDefinition = {
  name: "comparable",
  operators: [">", "<", ">=", "<="],
  operands: ["currency", "currency"],
  returnType: { type: "boolean" },
  execute: compareCurrencies,
};
