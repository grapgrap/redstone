import type { FunctionDefinition, FunctionDeclaration, FunctionRegistry } from "./model.js";

export function createFunctionRegistry(): FunctionRegistry {
  const definitions = new Map<string, FunctionDefinition>();

  return {
    register(definition: FunctionDefinition): void {
      definitions.set(definition.declaration.name, definition);
    },

    resolve(name: string): FunctionDefinition | undefined {
      return definitions.get(name);
    },

    declarations(): FunctionDeclaration[] {
      return Array.from(definitions.values()).map((d) => d.declaration);
    },
  };
}
