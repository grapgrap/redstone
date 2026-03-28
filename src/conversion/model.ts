import type { Value, ValueType } from "../type-system/model";
import type { Result } from "../evaluator/model";

export interface ConversionDeclaration {
  name?: string;
  targetType: ValueType;
}

export interface ConversionDefinition extends ConversionDeclaration {
  convert: (value: Value) => Result<Value>;
}

export interface NamedConversionEntry {
  sourceType: ValueType;
  definition: ConversionDefinition;
}

export interface ConversionRegistry {
  register(sourceType: ValueType, definitions: ConversionDefinition[]): void;
  lookup(sourceType: ValueType, targetType: ValueType): ConversionDefinition | undefined;
  lookupByName(name: string): NamedConversionEntry | undefined;
}
