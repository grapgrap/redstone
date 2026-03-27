import type { Value, ValueType } from "../type-system/values";

// ─── 형변환 정의 ───────────────────────────────

export interface ConversionDefinition {
  targetType: ValueType;
  convert: (value: Value) => Value;
}

// ─── 형변환 레지스트리 ─────────────────────────

export interface ConversionRegistry {
  register(sourceType: ValueType, definitions: ConversionDefinition[]): void;
  lookup(sourceType: ValueType, targetType: ValueType): ConversionDefinition | undefined;
}

export const createConversionRegistry = (): ConversionRegistry => {
  const entries = new Map<string, ConversionDefinition>();

  const buildKey = (source: ValueType, target: ValueType): string => `${source}:${target}`;

  const register = (sourceType: ValueType, definitions: ConversionDefinition[]): void => {
    for (const definition of definitions) {
      const key = buildKey(sourceType, definition.targetType);
      entries.set(key, definition);
    }
  };

  const lookup = (
    sourceType: ValueType,
    targetType: ValueType,
  ): ConversionDefinition | undefined => {
    const key = buildKey(sourceType, targetType);
    return entries.get(key);
  };

  return { register, lookup };
};
