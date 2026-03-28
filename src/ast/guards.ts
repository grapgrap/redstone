import type { Expression } from "./model";
import type { ScalarValue } from "../type-system/model";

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
