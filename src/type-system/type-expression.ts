export interface TypeExpression {
  type: string;
  typeParameters?: TypeExpression[];
  parameters?: TypeExpression[];
  returns?: TypeExpression;
  properties?: Record<string, TypeExpression>;
}

// ─── 헬퍼 ──────────────────────────────────────

export const typeVar = (name: string): TypeExpression => ({ type: name });

export const arrayOf = (element: TypeExpression): TypeExpression => ({
  type: "array",
  typeParameters: [element],
});

export const optional = (inner: TypeExpression): TypeExpression => ({
  type: "optional",
  typeParameters: [inner],
});

export const lambda = (parameters: TypeExpression[], returns: TypeExpression): TypeExpression => ({
  type: "lambda",
  parameters,
  returns,
});
