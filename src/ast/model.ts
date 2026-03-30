// ---- Data Nodes ----

export interface LiteralNode {
  readonly type: "literal";
  readonly valueType: string;
  readonly value: unknown;
}

export interface IdentifierNode {
  readonly type: "identifier";
  readonly name: string;
}

export interface AccessNode {
  readonly type: "access";
  readonly object: Expression;
  readonly property: string;
}

export interface IndexNode {
  readonly type: "index";
  readonly object: Expression;
  readonly index: Expression;
}

// ---- Action Nodes ----

export interface OperatorNode {
  readonly type: "operator";
  readonly operator: string;
  readonly operands: readonly Expression[];
}

export interface FunctionNode {
  readonly type: "function";
  readonly name: string;
  readonly parameters: readonly Expression[];
}

export interface ConversionNode {
  readonly type: "conversion";
  readonly name: string;
  readonly source: Expression;
}

// ---- Auxiliary Nodes ----

export interface LambdaNode {
  readonly type: "lambda";
  readonly params: readonly string[];
  readonly body: Expression;
}

// ---- Expression Union ----

export type Expression =
  | LiteralNode
  | IdentifierNode
  | AccessNode
  | IndexNode
  | OperatorNode
  | FunctionNode
  | ConversionNode
  | LambdaNode;
