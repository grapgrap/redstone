import type { LambdaNode } from "../ast";
import type { TypeExpression } from "../type-system/type-expression";
import type { Value } from "../type-system/values";
import type { Result } from "../result";

// ─── 함수 시그니처 ─────────────────────────────

export interface FunctionSignature {
  typeParameters: string[];
  parameters: TypeExpression[];
  returns: TypeExpression;
}

// ─── 함수 정의 ─────────────────────────────────

export type EvaluateLambda = (lambda: LambdaNode, bindings: Record<string, Value>) => Result<Value>;

export interface FunctionDefinition {
  name: string;
  signature: FunctionSignature;
  execute: (
    params: ReadonlyArray<Value | LambdaNode>,
    evaluateLambda: EvaluateLambda,
  ) => Result<Value>;
}

// ─── 함수 레지스트리 ───────────────────────────

export interface FunctionRegistry {
  register(...definitions: FunctionDefinition[]): void;
  lookup(name: string): FunctionDefinition | undefined;
}

export const createFunctionRegistry = (): FunctionRegistry => {
  const entries = new Map<string, FunctionDefinition>();

  const register = (...definitions: FunctionDefinition[]): void => {
    for (const definition of definitions) {
      entries.set(definition.name, definition);
    }
  };

  const lookup = (name: string): FunctionDefinition | undefined => entries.get(name);

  return { register, lookup };
};
