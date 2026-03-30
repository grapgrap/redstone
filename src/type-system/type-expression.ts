export interface TypeExpression {
  type: string;
  typeParameters?: TypeExpression[];
  parameters?: TypeExpression[];
  returns?: TypeExpression;
  properties?: Record<string, TypeExpression>;
}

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

export const isOptional = (expression: TypeExpression): boolean =>
  expression.type === "optional" &&
  expression.typeParameters !== undefined &&
  expression.typeParameters.length > 0;

export const unwrapOptional = (expression: TypeExpression): TypeExpression =>
  isOptional(expression) ? expression.typeParameters![0]! : expression;

export const wrapOptional = (expression: TypeExpression): TypeExpression =>
  isOptional(expression) ? expression : optional(expression);
