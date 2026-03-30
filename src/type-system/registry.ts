import type { TypeDefinition, TypeRegistry } from "./model.js";

export const createTypeRegistry = (): TypeRegistry => {
  const definitions = new Map<string, TypeDefinition>();

  const register = (...newDefinitions: TypeDefinition[]): void => {
    for (const definition of newDefinitions) {
      definitions.set(definition.name, definition);
    }
  };

  const lookup = (name: string): TypeDefinition | undefined => definitions.get(name);

  const isLiteral = (name: string): boolean => {
    const definition = definitions.get(name);
    if (definition === undefined) return false;
    return definition.compound !== true;
  };

  const structuredTypes = (): TypeDefinition[] =>
    [...definitions.values()].filter((definition) => definition.fields !== undefined);

  return { register, lookup, isLiteral, structuredTypes };
};
