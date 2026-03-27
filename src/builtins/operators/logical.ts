import type { OperatorDefinition } from "../../registry";
import type { Operator } from "../../ast";
import type { Value } from "../../type-system/values";
import { success } from "../../result";

const isTruthy = (value: Value): boolean => {
  if (value.type === "boolean") return value.value;
  if (value.type === "null") return false;
  return false;
};

const executeLogicalBinary = (operator: Operator, operands: Value[]) => {
  const left = isTruthy(operands[0]!);
  const right = isTruthy(operands[1]!);
  const result = operator === "and" ? left && right : left || right;
  return success({ type: "boolean" as const, value: result });
};

const executeNot = (_operator: Operator, operands: Value[]) => {
  return success({ type: "boolean" as const, value: !isTruthy(operands[0]!) });
};

export const BooleanLogical: OperatorDefinition = {
  name: "logical",
  operators: ["and", "or"],
  operands: ["boolean", "boolean"],
  returnType: { type: "boolean" },
  execute: executeLogicalBinary,
};

export const BooleanNot: OperatorDefinition = {
  name: "logical",
  operators: ["not"],
  operands: ["boolean"],
  returnType: { type: "boolean" },
  execute: executeNot,
};

export const NullLogical: OperatorDefinition = {
  name: "logical",
  operators: ["and", "or"],
  operands: ["null", "null"],
  returnType: { type: "boolean" },
  execute: executeLogicalBinary,
};

export const NullNot: OperatorDefinition = {
  name: "logical",
  operators: ["not"],
  operands: ["null"],
  returnType: { type: "boolean" },
  execute: executeNot,
};

export const BooleanNullLogical: OperatorDefinition = {
  name: "logical",
  operators: ["and", "or"],
  operands: ["boolean", "null"],
  returnType: { type: "boolean" },
  execute: executeLogicalBinary,
};

export const NullBooleanLogical: OperatorDefinition = {
  name: "logical",
  operators: ["and", "or"],
  operands: ["null", "boolean"],
  returnType: { type: "boolean" },
  execute: executeLogicalBinary,
};
