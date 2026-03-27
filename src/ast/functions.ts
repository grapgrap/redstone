import type { Expression } from "./expression";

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
