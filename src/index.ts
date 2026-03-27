export type { Value, ValueType, ScalarValue, ContainerValue } from "./type-system/values";
export type { TypeExpression } from "./type-system/type-expression";
export { typeVar, arrayOf, optional, lambda } from "./type-system/type-expression";

export type {
  Expression,
  Operator,
  IdentifierNode,
  AccessNode,
  IndexNode,
  OperatorNode,
  FunctionNode,
  LambdaNode,
} from "./ast";

export type { Result, Success, Failure, EvaluationError } from "./result";
export { success, failure } from "./result";

export type {
  TypeDefinition,
  TypeRegistry,
  OperatorDefinition,
  OperatorRegistry,
  FunctionSignature,
  FunctionDefinition,
  FunctionRegistry,
  ConversionDefinition,
  ConversionRegistry,
} from "./registry";
export {
  createTypeRegistry,
  createOperatorRegistry,
  createFunctionRegistry,
  createConversionRegistry,
} from "./registry";

export type { ContextSchema, SchemaField } from "./schema";

export type { Diagnostic } from "./validator";
export { validate, infer } from "./validator";

export type { Context } from "./evaluator";
export { createContext, evaluate } from "./evaluator";

export { registerBuiltins } from "./builtins";
