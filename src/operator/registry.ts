import type { OperatorDefinition, OperatorDeclaration, OperatorRegistry } from "./model.js";

function buildKey(operator: string, operandTypes: readonly string[]): string {
  return `${operator}:${operandTypes.join(",")}`;
}

export function createOperatorRegistry(): OperatorRegistry {
  const definitions = new Map<string, OperatorDefinition>();

  return {
    register(definition: OperatorDefinition): void {
      const key = buildKey(definition.declaration.operator, definition.declaration.operands);
      definitions.set(key, definition);
    },

    resolve(operator: string, operandTypes: string[]): OperatorDefinition | undefined {
      // Exact match
      const exactKey = buildKey(operator, operandTypes);
      const exact = definitions.get(exactKey);
      if (exact !== undefined) {
        return exact;
      }

      // Partial match: find registrations for the same operator where
      // each registered operand type either matches exactly or the
      // provided operand type is unknown (could match anything).
      for (const definition of definitions.values()) {
        const decl = definition.declaration;
        if (decl.operator !== operator) {
          continue;
        }
        if (decl.operands.length !== operandTypes.length) {
          continue;
        }
        const matches = decl.operands.every(
          (registered, i) => registered === operandTypes[i] || operandTypes[i] === "unknown",
        );
        if (matches) {
          return definition;
        }
      }

      return undefined;
    },

    declarations(): OperatorDeclaration[] {
      return Array.from(definitions.values()).map((d) => d.declaration);
    },
  };
}
