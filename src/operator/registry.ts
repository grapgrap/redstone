import type { Operator } from "../ast/model";
import type { ValueType } from "../type-system/model";
import type { OperatorDefinition, OperatorRegistry } from "./model";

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
    for (let length = operandTypes.length; length >= 1; length--) {
      const definition = entries.get(buildKey(operator, operandTypes.slice(0, length)));
      if (definition) return definition;
    }
    return undefined;
  };

  return { register, lookup };
};
