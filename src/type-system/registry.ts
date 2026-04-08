import type { TypeDefinition } from "./model.js";

export interface TypeRegistry {
  register(definition: TypeDefinition): void;
  resolve(typeName: string): TypeDefinition | undefined;
}

export function createTypeRegistry(): TypeRegistry {
  const definitions = new Map<string, TypeDefinition>();

  return {
    register(definition: TypeDefinition): void {
      definitions.set(definition.name, definition);
    },

    resolve(typeName: string): TypeDefinition | undefined {
      return definitions.get(typeName);
    },
  };
}
