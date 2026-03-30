import type { Value } from "../type-system/model.js";

// ---- Conversion Declaration (JSON-serializable) ----

export interface ConversionDeclaration {
  readonly name: string;
  readonly source: string;
  readonly returnType: string;
}

// ---- Conversion Implementation ----

export interface ConversionImplementation {
  readonly execute: (source: Value) => Value;
}

// ---- Conversion Definition ----

export interface ConversionDefinition {
  readonly declaration: ConversionDeclaration;
  readonly implementation: ConversionImplementation;
}

// ---- Conversion Registry ----

export interface ConversionRegistry {
  register(definition: ConversionDefinition): void;
  lookupByName(name: string): ConversionDefinition | undefined;
  lookupByTypes(sourceType: string, targetType: string): ConversionDefinition | undefined;
  declarations(): ConversionDeclaration[];
}
