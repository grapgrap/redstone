import type { Expression } from "../ast";

export interface Diagnostic {
  category: string;
  message: string;
  node: Expression;
}
