import type { TypeDefinition, TypeRegistry } from "./model";

export const createTypeRegistry = (): TypeRegistry => {
  const entries = new Map<string, TypeDefinition>();

  const register = (...definitions: TypeDefinition[]): void => {
    for (const definition of definitions) {
      entries.set(definition.name, definition);
    }
  };

  const lookup = (name: string): TypeDefinition | undefined => entries.get(name);

  const isLiteral = (name: string): boolean => {
    const definition = entries.get(name);
    return definition !== undefined && !definition.compound;
  };

  const structuredTypes = (): TypeDefinition[] =>
    [...entries.values()].filter((definition) => definition.fields !== undefined);

  return { register, lookup, isLiteral, structuredTypes };
};
