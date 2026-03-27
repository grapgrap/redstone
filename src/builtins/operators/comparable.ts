import type { OperatorDefinition } from "../../registry";
import type { Operator } from "../../ast";
import type { CurrencyValue, NumberValue, Value } from "../../type-system/values";
import { success } from "../../result";
import { assertSameCurrency } from "./shared";

const comparisonOperations: Record<string, (a: number, b: number) => boolean> = {
  ">": (a, b) => a > b,
  "<": (a, b) => a < b,
  ">=": (a, b) => a >= b,
  "<=": (a, b) => a <= b,
};

const compareNumbers = (operator: Operator, operands: Value[]) => {
  const left = (operands[0] as NumberValue).value;
  const right = (operands[1] as NumberValue).value;
  return success({ type: "boolean" as const, value: comparisonOperations[operator]!(left, right) });
};

const compareCurrencies = (operator: Operator, operands: Value[]) => {
  const left = operands[0] as CurrencyValue;
  const right = operands[1] as CurrencyValue;

  const currencyCheck = assertSameCurrency(left, right, "comparison", operands[0]!);
  if (currencyCheck) return currencyCheck;

  return success({
    type: "boolean" as const,
    value: comparisonOperations[operator]!(left.value.amount, right.value.amount),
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
