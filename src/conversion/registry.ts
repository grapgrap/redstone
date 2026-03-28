import type { ValueType } from "../type-system/model";
import type { ConversionDefinition, ConversionRegistry, NamedConversionEntry } from "./model";

export const createConversionRegistry = (): ConversionRegistry => {
  const entries = new Map<string, ConversionDefinition>();
  const namedEntries = new Map<string, NamedConversionEntry>();

  const buildKey = (source: ValueType, target: ValueType): string => `${source}:${target}`;

  const register = (sourceType: ValueType, definitions: ConversionDefinition[]): void => {
    for (const definition of definitions) {
      const key = buildKey(sourceType, definition.targetType);
      entries.set(key, definition);

      if (definition.name) {
        namedEntries.set(definition.name, { sourceType, definition });
      }
    }
  };

  const lookup = (
    sourceType: ValueType,
    targetType: ValueType,
  ): ConversionDefinition | undefined => {
    const key = buildKey(sourceType, targetType);
    return entries.get(key);
  };

  const lookupByName = (name: string): NamedConversionEntry | undefined => namedEntries.get(name);

  return { register, lookup, lookupByName };
};
