import type { Value } from "../type-system/model.js";

// ---- Operator Declaration (JSON-serializable) ----

export interface OperatorDeclaration {
  readonly operator: string;
  readonly operands: readonly string[];
  readonly returnType: string;
}

// ---- Operator Implementation ----

export interface OperatorImplementation {
  readonly execute: (operands: Value[]) => Value;
}

// ---- Operator Definition ----

export interface OperatorDefinition {
  readonly declaration: OperatorDeclaration;
  readonly implementation: OperatorImplementation;
}

// ---- Operator Registry ----

export interface OperatorRegistry {
  register(definition: OperatorDefinition): void;
  resolve(operator: string, operandTypes: string[]): OperatorDefinition | undefined;
  declarations(): OperatorDeclaration[];
}
