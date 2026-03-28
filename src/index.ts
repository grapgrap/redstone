export type { Value, ValueType, ScalarValue, ContainerValue } from "./type-system/model";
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
  ConversionNode,
} from "./ast/model";

export type { Result, Success, Failure, EvaluationError } from "./evaluator/model";
export { success, failure } from "./evaluator/model";

export type { Registries } from "./registries";
export { createRegistries } from "./registries";

export type { TypeDefinition, TypeRegistry } from "./type-system/model";
export { createTypeRegistry } from "./type-system/registry";

export type { OperatorDeclaration, OperatorDefinition, OperatorRegistry } from "./operator/model";
export { createOperatorRegistry } from "./operator/registry";

export type {
  FunctionSignature,
  FunctionDeclaration,
  FunctionDefinition,
  FunctionRegistry,
} from "./function/model";
export { createFunctionRegistry } from "./function/registry";

export type {
  ConversionDeclaration,
  ConversionDefinition,
  ConversionRegistry,
} from "./conversion/model";
export { createConversionRegistry } from "./conversion/registry";

export type { ContextSchema, SchemaField } from "./schema/model";

export type { Diagnostic } from "./validator/model";
export { validate } from "./validator/validator";
export { infer } from "./validator/infer";

export type { Context } from "./context/model";
export { createContext } from "./context/context";
export { evaluate } from "./evaluator/evaluator";

export { registerBuiltins } from "./builtins";
