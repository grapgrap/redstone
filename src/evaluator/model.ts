import type { Value } from "../type-system/model.js";
import type { Expression } from "../ast/model.js";

// ---- Result Types ----

export interface Success<T = Value> {
  readonly ok: true;
  readonly value: T;
}

export interface Failure {
  readonly ok: false;
  readonly error: EvaluationError;
}

export interface EvaluationError {
  readonly category: string;
  readonly message: string;
  readonly node: Expression;
}

export type Result<T = Value> = Success<T> | Failure;

// ---- Helper Constructors ----

export function success<T>(value: T): Success<T> {
  return { ok: true, value };
}

export function failure(category: string, message: string, node: Expression): Failure {
  return { ok: false, error: { category, message, node } };
}
