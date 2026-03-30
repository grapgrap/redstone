// ---- TypeExpression (decision 0034) ----

export interface TypeReference {
  readonly kind: "reference";
  readonly name: string;
}

export interface ParameterizedType {
  readonly kind: "parameterized";
  readonly base: string;
  readonly parameter: TypeExpression;
}

export interface LambdaType {
  readonly kind: "lambda";
  readonly parameters: readonly TypeExpression[];
  readonly returnType: TypeExpression;
}

export type TypeExpression = TypeReference | ParameterizedType | LambdaType;

// ---- Helpers ----

export function typeReference(name: string): TypeReference {
  return { kind: "reference", name };
}

export function parameterizedType(base: string, parameter: TypeExpression): ParameterizedType {
  return { kind: "parameterized", base, parameter };
}

export function lambdaType(
  parameters: readonly TypeExpression[],
  returnType: TypeExpression,
): LambdaType {
  return { kind: "lambda", parameters, returnType };
}

export function isTypeReference(expr: TypeExpression): expr is TypeReference {
  return expr.kind === "reference";
}

export function isParameterizedType(expr: TypeExpression): expr is ParameterizedType {
  return expr.kind === "parameterized";
}

export function isLambdaType(expr: TypeExpression): expr is LambdaType {
  return expr.kind === "lambda";
}
