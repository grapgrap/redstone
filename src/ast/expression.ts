import type { ScalarValue } from "../type-system/values";
import type { IdentifierNode, AccessNode, IndexNode } from "./accessors";
import type { OperatorNode } from "./operators/nodes";
import type { FunctionNode, LambdaNode } from "./functions";
import type { ArrayExpression, ObjectExpression } from "./containers";

export type Expression =
  | ScalarValue
  | IdentifierNode
  | AccessNode
  | IndexNode
  | OperatorNode
  | FunctionNode
  | LambdaNode
  | ArrayExpression
  | ObjectExpression;
