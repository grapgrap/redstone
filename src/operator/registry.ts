import type { Operator } from "../ast/model";
import type { ValueType } from "../type-system/model";
import type { OperandType, OperatorDefinition, OperatorRegistry } from "./model";

const buildKey = (operator: string, operandTypes: OperandType[]): string =>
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
    const exact = entries.get(key);
    if (exact) return exact;

    if (operandTypes.length === 2) {
      return entries.get(buildKey(operator, [operandTypes[0]!, "*"]));
    }
    return undefined;
  };

  return { register, lookup };
};
