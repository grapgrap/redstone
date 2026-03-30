import type { ScalarValue } from "../type-system/model.js";
import type { TypeRegistry } from "../type-system/model.js";
import type { Expression, Operator } from "./model.js";

export const isScalarLiteral = (
  expression: Expression,
  types: TypeRegistry,
): expression is ScalarValue => types.isLiteral(expression.type);

export const expectedArity = (operator: Operator): number => (operator === "not" ? 1 : 2);
