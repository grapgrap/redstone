import type { Expression } from "./expression";
import type { ScalarValue, Value } from "../type-system/values";

export const isScalarLiteral = (expression: Expression): expression is ScalarValue =>
  expression.type === "string" ||
  expression.type === "number" ||
  expression.type === "boolean" ||
  expression.type === "null" ||
  expression.type === "datetime" ||
  expression.type === "date" ||
  expression.type === "time" ||
  expression.type === "currency";

export const UNARY_OPERATORS: ReadonlySet<string> = new Set(["not"]);

export const expectedArity = (operator: string): number => (UNARY_OPERATORS.has(operator) ? 1 : 2);

export const isTruthy = (value: Value): boolean => {
  if (value.type === "boolean") return value.value;
  if (value.type === "null") return false;
  return false;
};

export const isBooleanOrNull = (value: Value): boolean =>
  value.type === "boolean" || value.type === "null";

export const NULL_VALUE: Value = { type: "null" };
export const TRUE_VALUE: Value = { type: "boolean", value: true };
export const FALSE_VALUE: Value = { type: "boolean", value: false };
