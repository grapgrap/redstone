import type { OperatorDefinition } from "./model";
import type { Value, ValueType } from "../type-system/model";
import { success } from "../evaluator/model";

// ─── 논리 연산 의미론 ──────────────────────────

export const isTruthy = (value: Value): boolean => {
  if (value.type === "boolean") return value.value;
  if (value.type === "null") return false;
  return false;
};

export const isBooleanOrNull = (value: Value): boolean =>
  value.type === "boolean" || value.type === "null";

// ─── 논리 연산자 정의 ──────────────────────────

const binary = (lhs: ValueType, rhs: ValueType): OperatorDefinition => ({
  name: "logical",
  operators: ["and", "or"],
  operands: [lhs, rhs],
  returnType: { type: "boolean" },
  execute: (_operator, operands) => {
    const left = isTruthy(operands[0]!);
    const right = isTruthy(operands[1]!);
    const result = _operator === "and" ? left && right : left || right;
    return success({ type: "boolean" as const, value: result });
  },
});

const unary = (operandType: ValueType): OperatorDefinition => ({
  name: "logical",
  operators: ["not"],
  operands: [operandType],
  returnType: { type: "boolean" },
  execute: (_operator, operands) =>
    success({ type: "boolean" as const, value: !isTruthy(operands[0]!) }),
});

export const BooleanLogical = binary("boolean", "boolean");
export const NullLogical = binary("null", "null");
export const BooleanNullLogical = binary("boolean", "null");
export const NullBooleanLogical = binary("null", "boolean");
export const BooleanNot = unary("boolean");
export const NullNot = unary("null");
