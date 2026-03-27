import type { TypeExpression } from "../type-system/type-expression";

// ─── 타입 정의 ─────────────────────────────────

export interface TypeDefinition {
  name: string;
  fields?: Record<string, TypeExpression>;
}

// ─── 타입 레지스트리 ───────────────────────────

export interface TypeRegistry {
  register(...definitions: TypeDefinition[]): void;
  lookup(name: string): TypeDefinition | undefined;
}

export const createTypeRegistry = (): TypeRegistry => {
  const entries = new Map<string, TypeDefinition>();

  const register = (...definitions: TypeDefinition[]): void => {
    for (const definition of definitions) {
      entries.set(definition.name, definition);
    }
  };

  const lookup = (name: string): TypeDefinition | undefined => entries.get(name);

  return { register, lookup };
};
