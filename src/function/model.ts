import type { TypeExpression } from "../type-system/type-expression.js";
import type { Value } from "../type-system/model.js";
import type { Expression } from "../ast/model.js";

// ---- Function Signature (JSON-serializable) ----

export interface FunctionSignature {
  readonly typeParameters: readonly string[];
  readonly parameters: readonly TypeExpression[];
  readonly returnType: TypeExpression;
}

// ---- Function Declaration (JSON-serializable) ----

export interface FunctionDeclaration {
  readonly name: string;
  readonly signature: FunctionSignature;
}

// ---- Function Call Context ----

export interface FunctionCallContext {
  readonly evaluate: (expr: Expression) => Value | Promise<Value>;
  readonly evaluateWithScope: (
    expr: Expression,
    scope: Record<string, Value>,
  ) => Value | Promise<Value>;
  readonly rawArgs: readonly Expression[];
}

// ---- Function Implementation ----

export interface FunctionImplementation {
  readonly execute: (args: Value[], context: FunctionCallContext) => Value | Promise<Value>;
}

// ---- Function Definition ----

export interface FunctionDefinition {
  readonly declaration: FunctionDeclaration;
  readonly implementation: FunctionImplementation;
}

// ---- Function Registry ----

export interface FunctionRegistry {
  register(definition: FunctionDefinition): void;
  resolve(name: string): FunctionDefinition | undefined;
  declarations(): FunctionDeclaration[];
}
