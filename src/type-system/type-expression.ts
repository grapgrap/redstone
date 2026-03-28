export interface TypeExpression {
  type: string;
  typeParameters?: TypeExpression[];
  parameters?: TypeExpression[];
  returns?: TypeExpression;
  properties?: Record<string, TypeExpression>;
}

// ─── 생성 헬퍼 ──────────────────────────────────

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

// ─── optional 유틸리티 ─────────────────────────

export const isOptional = (type: TypeExpression): boolean => type.type === "optional";

export const unwrapOptional = (type: TypeExpression): TypeExpression => {
  if (type.type === "optional" && type.typeParameters?.[0]) {
    return type.typeParameters[0];
  }
  return type;
};

export const wrapOptional = (type: TypeExpression): TypeExpression => {
  if (isOptional(type)) return type;
  return { type: "optional", typeParameters: [type] };
};
