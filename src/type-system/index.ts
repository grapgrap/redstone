export type {
  Value,
  ValueType,
  StringValue,
  NumberValue,
  BooleanValue,
  NullValue,
  DatetimeValue,
  DateValue,
  TimeValue,
  CurrencyValue,
  ArrayValue,
  ObjectValue,
  TypeClassification,
  FieldDeclaration,
  TypeDefinition,
} from "./model.js";

export type {
  TypeExpression,
  TypeReference,
  ParameterizedType,
  LambdaType,
} from "./type-expression.js";

export {
  typeReference,
  parameterizedType,
  lambdaType,
  isTypeReference,
  isParameterizedType,
  isLambdaType,
} from "./type-expression.js";

export { NULL_VALUE, TRUE_VALUE, FALSE_VALUE } from "./constants.js";

export type { TypeRegistry } from "./registry.js";
export { createTypeRegistry } from "./registry.js";

export { registerBuiltinTypes } from "./builtins.js";
