import type { Operator } from "../ast";
import type { TypeExpression } from "../type-system/type-expression";
import type { Value, ValueType } from "../type-system/values";
import type { Result } from "../result";

// ─── 연산자 정의 ───────────────────────────────

export interface OperatorDefinition {
  name: string;
  operators: Operator[];
  operands: ValueType[];
  returnType: TypeExpression;
  execute: (operator: Operator, operands: Value[]) => Result<Value>;
}

// ─── 연산자 레지스트리 ─────────────────────────

export interface OperatorRegistry {
  register(selfType: ValueType, definitions: OperatorDefinition[]): void;
  lookup(operator: Operator, operandTypes: ValueType[]): OperatorDefinition | undefined;
}

const buildKey = (operator: string, operandTypes: ValueType[]): string =>
  `${operator}:${operandTypes.join(",")}`;

export const createOperatorRegistry = (): OperatorRegistry => {
  const entries = new Map<string, OperatorDefinition>();

  const register = (selfType: ValueType, definitions: OperatorDefinition[]): void => {
    for (const definition of definitions) {
      const operands =
        definition.operands.length === 0 ? [selfType, selfType] : definition.operands;

      for (const operator of definition.operators) {
        const key = buildKey(operator, operands);
        entries.set(key, definition);
      }
    }
  };

  const lookup = (
    operator: Operator,
    operandTypes: ValueType[],
  ): OperatorDefinition | undefined => {
    const key = buildKey(operator, operandTypes);
    return entries.get(key);
  };

  return { register, lookup };
};
