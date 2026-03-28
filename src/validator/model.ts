import type { Expression } from "../ast/model";

export interface Diagnostic {
  category: string;
  message: string;
  node: Expression;
}
