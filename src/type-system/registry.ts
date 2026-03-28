import type { TypeDefinition, TypeRegistry } from "./model";

export const createTypeRegistry = (): TypeRegistry => {
  const entries = new Map<string, TypeDefinition>();

  const register = (...definitions: TypeDefinition[]): void => {
    for (const definition of definitions) {
      entries.set(definition.name, definition);
    }
  };

  const lookup = (name: string): TypeDefinition | undefined => entries.get(name);

  const structuredTypes = (): TypeDefinition[] =>
    [...entries.values()].filter((definition) => definition.fields !== undefined);

  return { register, lookup, structuredTypes };
};
