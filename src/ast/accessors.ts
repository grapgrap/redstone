import type { Expression } from "./expression";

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
