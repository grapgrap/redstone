import type { Expression } from "./model";
import type { ScalarValue, TypeRegistry } from "../type-system/model";

export const isScalarLiteral = (
  expression: Expression,
  types: TypeRegistry,
): expression is ScalarValue => types.isLiteral(expression.type);

export const UNARY_OPERATORS: ReadonlySet<string> = new Set(["not"]);

export const expectedArity = (operator: string): number => (UNARY_OPERATORS.has(operator) ? 1 : 2);
