import type { FunctionDefinition, FunctionRegistry } from "./model";

export const createFunctionRegistry = (): FunctionRegistry => {
  const entries = new Map<string, FunctionDefinition>();

  const register = (...definitions: FunctionDefinition[]): void => {
    for (const definition of definitions) {
      entries.set(definition.name, definition);
    }
  };

  const lookup = (name: string): FunctionDefinition | undefined => entries.get(name);

  return { register, lookup };
};
