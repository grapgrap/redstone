// ---- TypeExpression (decision 0034, 0051) ----

export interface ConcreteType {
  readonly type: "concrete";
  readonly name: string;
}

export interface TypeVariable {
  readonly type: "typeVar";
  readonly name: string;
}

export interface ArrayOfType {
  readonly type: "arrayOf";
  readonly element: TypeExpression;
}

export interface OptionalType {
  readonly type: "optional";
  readonly inner: TypeExpression;
}

export interface LambdaType {
  readonly type: "lambda";
  readonly parameters: readonly TypeExpression[];
  readonly returnType: TypeExpression;
}

export type TypeExpression = ConcreteType | TypeVariable | ArrayOfType | OptionalType | LambdaType;

// ---- Helpers ----

export const concrete = (name: string): ConcreteType => ({
  type: "concrete",
  name,
});

export const typeVar = (name: string): TypeVariable => ({
  type: "typeVar",
  name,
});

export const arrayOf = (element: TypeExpression): ArrayOfType => ({
  type: "arrayOf",
  element,
});

export const optional = (inner: TypeExpression): OptionalType => ({
  type: "optional",
  inner,
});

export const lambda = (
  parameters: readonly TypeExpression[],
  returnType: TypeExpression,
): LambdaType => ({
  type: "lambda",
  parameters,
  returnType,
});
