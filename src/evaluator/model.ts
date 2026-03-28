import type { Expression } from "../ast/model";

export interface EvaluationError {
  category: string;
  message: string;
  node: Expression;
}

export interface Success<T> {
  ok: true;
  value: T;
}

export interface Failure {
  ok: false;
  error: EvaluationError;
}

export type Result<T> = Success<T> | Failure;

export const success = <T>(value: T): Success<T> => ({ ok: true, value });

export const failure = (error: EvaluationError): Failure => ({
  ok: false,
  error,
});
