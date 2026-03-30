export type ValidationDiagnosticCategory = "error" | "warning";

export interface ValidationDiagnostic {
  readonly category: ValidationDiagnosticCategory;
  readonly message: string;
  readonly path: string;
}
