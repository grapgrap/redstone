import type { ScalarValue } from "../type-system/model";

// ─── 접근자 ─────────────────────────────────────

export interface IdentifierNode {
  type: "identifier";
  name: string;
}

export interface AccessNode {
  type: "access";
  object: Expression;
  property: string;
}

export interface IndexNode {
  type: "index";
  object: Expression;
  index: Expression;
}

// ─── 연산자 ─────────────────────────────────────

export type ArithmeticOperator = "+" | "-" | "*" | "/" | "%";

export type ComparisonOperator = ">" | "<" | ">=" | "<=" | "==" | "!=";

export type LogicalOperator = "and" | "or" | "not";

export type SugarOperator = "contains";

export type Operator = ArithmeticOperator | ComparisonOperator | LogicalOperator | SugarOperator;

export interface OperatorNode {
  type: "operator";
  operator: Operator;
  operands: Expression[];
}

// ─── 함수 ───────────────────────────────────────

export interface FunctionNode {
  type: "function";
  name: string;
  params: Expression[];
}

export interface LambdaNode {
  type: "lambda";
  params: string[];
  body: Expression;
}

// ─── 형변환 ─────────────────────────────────────

export interface ConversionNode {
  type: "conversion";
  name: string;
  operand: Expression;
}

// ─── 표현식 ─────────────────────────────────────

export type Expression =
  | ScalarValue
  | IdentifierNode
  | AccessNode
  | IndexNode
  | OperatorNode
  | FunctionNode
  | LambdaNode
  | ConversionNode;
