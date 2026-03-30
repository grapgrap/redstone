import type { Expression } from "../ast/model.js";

export type DiagnosticCategory = "error" | "warning";

export interface Diagnostic {
  readonly category: DiagnosticCategory;
  readonly message: string;
  readonly node: Expression;
}
