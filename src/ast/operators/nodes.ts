import type { Expression } from "../expression";
import type { ArithmeticOperator } from "./arithmetic";
import type { ComparisonOperator } from "./comparison";
import type { LogicalBinaryOperator, LogicalUnaryOperator } from "./logical";
import type { SugarOperator } from "./sugar";

// ─── 연산자 기호 통합 ──────────────────────────

export type BinaryOperator =
  | ArithmeticOperator
  | ComparisonOperator
  | LogicalBinaryOperator
  | SugarOperator;

export type UnaryOperator = LogicalUnaryOperator;

// ─── 연산자 노드 ────────────────────────────────

export interface BinaryOperatorNode {
  type: "operator";
  operator: BinaryOperator;
  left: Expression;
  right: Expression;
}

export interface UnaryOperatorNode {
  type: "operator";
  operator: UnaryOperator;
  operand: Expression;
}

export type OperatorNode = BinaryOperatorNode | UnaryOperatorNode;
