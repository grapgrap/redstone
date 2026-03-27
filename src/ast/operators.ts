import type { Expression } from "./expression";

// ─── 의미적 분류 ───────────────────────────────

export type ArithmeticOperator = "+" | "-" | "*" | "/" | "%";

export type ComparisonOperator = ">" | "<" | ">=" | "<=" | "==" | "!=";

export type LogicalOperator = "and" | "or" | "not";

export type SugarOperator = "contains";

export type Operator = ArithmeticOperator | ComparisonOperator | LogicalOperator | SugarOperator;

// ─── 통합 노드 ─────────────────────────────────

export interface OperatorNode {
  type: "operator";
  operator: Operator;
  operands: Expression[];
}
