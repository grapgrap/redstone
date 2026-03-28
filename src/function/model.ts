import type { LambdaNode } from "../ast/model";
import type { TypeExpression } from "../type-system/type-expression";
import type { Value } from "../type-system/model";
import type { Result } from "../evaluator/model";

// ─── 함수 시그니처 ─────────────────────────────

export interface FunctionSignature {
  typeParameters: string[];
  parameters: TypeExpression[];
  returns: TypeExpression;
}

// ─── 함수 정의 ─────────────────────────────────

export type EvaluateLambda = (lambda: LambdaNode, bindings: Record<string, Value>) => Result<Value>;

export interface FunctionDeclaration {
  name: string;
  signature: FunctionSignature;
}

export interface FunctionDefinition extends FunctionDeclaration {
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
