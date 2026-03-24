import type { Expression } from "../ast";

// ─── 평가 에러 ─────────────────────────────────
// 실패 시 근본 원인만 전달한다. 에러 체인은 만들지 않는다.

export interface EvaluationError {
  category: string;
  message: string;
  node: Expression;
}

// ─── Result ────────────────────────────────────

export interface Success<T> {
  ok: true;
  value: T;
}

export interface Failure {
  ok: false;
  error: EvaluationError;
}

export type Result<T> = Success<T> | Failure;

export function success<T>(value: T): Success<T> {
  return { ok: true, value };
}

export function failure(error: EvaluationError): Failure {
  return { ok: false, error };
}
