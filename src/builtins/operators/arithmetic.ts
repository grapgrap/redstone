import type { OperatorDefinition } from "../../registry";
import type { Operator } from "../../ast";
import type { CurrencyValue, NumberValue, Value } from "../../type-system/values";
import { success } from "../../result";
import { assertSameCurrency, assertNonZeroDivisor } from "./shared";

const arithmeticOperations: Record<string, (a: number, b: number) => number> = {
  "+": (a, b) => a + b,
  "-": (a, b) => a - b,
  "*": (a, b) => a * b,
  "/": (a, b) => a / b,
  "%": (a, b) => a % b,
};

const executeNumberArithmetic = (operator: Operator, operands: Value[]) => {
  const left = operands[0] as NumberValue;
  const right = operands[1] as NumberValue;

  const zeroCheck = assertNonZeroDivisor(operator, right.value, operands[0]!);
  if (zeroCheck) return zeroCheck;

  return success({
    type: "number" as const,
    value: arithmeticOperations[operator]!(left.value, right.value),
  });
};

const executeCurrencyArithmetic = (operator: Operator, operands: Value[]) => {
  const left = operands[0] as CurrencyValue;
  const right = operands[1] as CurrencyValue;

  const currencyCheck = assertSameCurrency(left, right, "arithmetic", operands[0]!);
  if (currencyCheck) return currencyCheck;

  const zeroCheck = assertNonZeroDivisor(operator, right.value.amount, operands[0]!);
  if (zeroCheck) return zeroCheck;

  return success({
    type: "currency" as const,
    value: {
      amount: arithmeticOperations[operator]!(left.value.amount, right.value.amount),
      code: left.value.code,
    },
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
