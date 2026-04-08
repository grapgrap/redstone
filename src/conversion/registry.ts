import type { ConversionDefinition, ConversionDeclaration, ConversionRegistry } from "./model.js";

function buildTypeKey(sourceType: string, targetType: string): string {
  return `${sourceType}:${targetType}`;
}

export function createConversionRegistry(): ConversionRegistry {
  const byName = new Map<string, ConversionDefinition>();
  const byTypes = new Map<string, ConversionDefinition>();

  return {
    register(definition: ConversionDefinition): void {
      const { name, source, returnType } = definition.declaration;
      byName.set(name, definition);
      byTypes.set(buildTypeKey(source, returnType), definition);
    },

    resolveByName(name: string): ConversionDefinition | undefined {
      return byName.get(name);
    },

    resolveByTypes(sourceType: string, targetType: string): ConversionDefinition | undefined {
      return byTypes.get(buildTypeKey(sourceType, targetType));
    },

    declarations(): ConversionDeclaration[] {
      return Array.from(byName.values()).map((d) => d.declaration);
    },
  };
}
