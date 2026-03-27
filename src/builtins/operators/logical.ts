import type { OperatorDefinition } from "../../registry";
import type { ValueType } from "../../type-system/values";
import { isTruthy } from "../../ast";
import { success } from "../../result";

const executeLogicalBinary = (
  _operator: string,
  operands: import("../../type-system/values").Value[],
) => {
  const left = isTruthy(operands[0]!);
  const right = isTruthy(operands[1]!);
  const result = _operator === "and" ? left && right : left || right;
  return success({ type: "boolean" as const, value: result });
};

const executeNot = (_operator: string, operands: import("../../type-system/values").Value[]) =>
  success({ type: "boolean" as const, value: !isTruthy(operands[0]!) });

const logicalBinary = (lhs: ValueType, rhs: ValueType): OperatorDefinition => ({
  name: "logical",
  operators: ["and", "or"],
  operands: [lhs, rhs],
  returnType: { type: "boolean" },
  execute: executeLogicalBinary,
});

const logicalNot = (operandType: ValueType): OperatorDefinition => ({
  name: "logical",
  operators: ["not"],
  operands: [operandType],
  returnType: { type: "boolean" },
  execute: executeNot,
});

export const BooleanLogical = logicalBinary("boolean", "boolean");
export const NullLogical = logicalBinary("null", "null");
export const BooleanNullLogical = logicalBinary("boolean", "null");
export const NullBooleanLogical = logicalBinary("null", "boolean");
export const BooleanNot = logicalNot("boolean");
export const NullNot = logicalNot("null");
