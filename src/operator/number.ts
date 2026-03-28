import type { OperatorDefinition } from "./model";
import type { NumberValue, Value } from "../type-system/model";
import { success, failure } from "../evaluator/model";

const arithmetic: Record<string, (a: number, b: number) => number> = {
  "+": (a, b) => a + b,
  "-": (a, b) => a - b,
  "*": (a, b) => a * b,
  "/": (a, b) => a / b,
  "%": (a, b) => a % b,
};

const comparison: Record<string, (a: number, b: number) => boolean> = {
  ">": (a, b) => a > b,
  "<": (a, b) => a < b,
  ">=": (a, b) => a >= b,
  "<=": (a, b) => a <= b,
};

export const NumberArithmetic: OperatorDefinition = {
  name: "arithmetic",
  operators: ["+", "-", "*", "/", "%"],
  operands: ["number", "number"],
  returnType: { type: "number" },
  execute: (operator, operands) => {
    const left = (operands[0] as NumberValue).value;
    const right = (operands[1] as NumberValue).value;

    if ((operator === "/" || operator === "%") && right === 0) {
      return failure({
        category: "arithmetic",
        message: "0으로 나눌 수 없습니다",
        node: operands[0] as never,
      });
    }

    return success({ type: "number" as const, value: arithmetic[operator]!(left, right) });
  },
};

export const NumberComparable: OperatorDefinition = {
  name: "comparable",
  operators: [">", "<", ">=", "<="],
  operands: ["number", "number"],
  returnType: { type: "boolean" },
  execute: (operator, operands) => {
    const left = (operands[0] as NumberValue).value;
    const right = (operands[1] as NumberValue).value;
    return success({ type: "boolean" as const, value: comparison[operator]!(left, right) });
  },
};
