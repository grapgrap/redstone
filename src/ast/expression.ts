import type { ScalarValue } from "../type-system/values";
import type { IdentifierNode, AccessNode, IndexNode } from "./accessors";
import type { OperatorNode } from "./operators";
import type { FunctionNode, LambdaNode } from "./functions";

export type Expression =
  | ScalarValue
  | IdentifierNode
  | AccessNode
  | IndexNode
  | OperatorNode
  | FunctionNode
  | LambdaNode;
