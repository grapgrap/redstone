import type { ScalarValue } from "../type-system/model.js";

// --- Operator ---

export type Operator =
  | "+"
  | "-"
  | "*"
  | "/"
  | "%"
  | "=="
  | "!="
  | ">"
  | ">="
  | "<"
  | "<="
  | "and"
  | "or"
  | "not"
  | "contains";

// --- Data nodes ---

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

// --- Operation nodes (unified declaration frame) ---

export interface OperatorNode {
  type: "operator";
  operator: Operator;
  operands: Expression[];
}

export interface FunctionNode {
  type: "function";
  name: string;
  parameters: Expression[];
}

export interface ConversionNode {
  type: "conversion";
  name: string;
  source: Expression;
}

// --- Auxiliary ---

export interface LambdaNode {
  type: "lambda";
  params: string[];
  body: Expression;
}

// --- Expression union ---

export type Expression =
  | ScalarValue
  | IdentifierNode
  | AccessNode
  | IndexNode
  | OperatorNode
  | FunctionNode
  | ConversionNode
  | LambdaNode;
