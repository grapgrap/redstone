import type { TypeDefinition } from "./model.js";

export interface TypeRegistry {
  register(definition: TypeDefinition): void;
  lookup(typeName: string): TypeDefinition | undefined;
  isLiteral(typeName: string): boolean;
}

export function createTypeRegistry(): TypeRegistry {
  const definitions = new Map<string, TypeDefinition>();

  return {
    register(definition: TypeDefinition): void {
      definitions.set(definition.name, definition);
    },

    lookup(typeName: string): TypeDefinition | undefined {
      return definitions.get(typeName);
    },

    isLiteral(typeName: string): boolean {
      const def = definitions.get(typeName);
      if (def === undefined) {
        return false;
      }
      return !def.compound;
    },
  };
}
