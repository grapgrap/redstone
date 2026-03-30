// ---- Type System ----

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
} from "./type-system/index.js";

export type {
  TypeExpression,
  TypeReference,
  ParameterizedType,
  LambdaType,
} from "./type-system/index.js";

export {
  typeReference,
  parameterizedType,
  lambdaType,
  isTypeReference,
  isParameterizedType,
  isLambdaType,
} from "./type-system/index.js";

export { NULL_VALUE, TRUE_VALUE, FALSE_VALUE } from "./type-system/index.js";

export type { TypeRegistry } from "./type-system/index.js";
export { createTypeRegistry } from "./type-system/index.js";
export { registerBuiltinTypes } from "./type-system/index.js";

// ---- AST ----

export type {
  Expression,
  LiteralNode,
  IdentifierNode,
  AccessNode,
  IndexNode,
  OperatorNode,
  FunctionNode,
  ConversionNode,
  LambdaNode,
} from "./ast/index.js";

export { isScalarLiteral } from "./ast/index.js";

// ---- Operator ----

export type {
  OperatorDeclaration,
  OperatorImplementation,
  OperatorDefinition,
  OperatorRegistry,
} from "./operator/index.js";

export { createOperatorRegistry } from "./operator/index.js";
export { registerBuiltinOperators, deepEqual } from "./operator/index.js";

// ---- Function ----

export type {
  FunctionSignature,
  FunctionDeclaration,
  FunctionCallContext,
  FunctionImplementation,
  FunctionDefinition,
  FunctionRegistry,
} from "./function/index.js";

export { createFunctionRegistry } from "./function/index.js";
export { registerBuiltinFunctions } from "./function/index.js";

// ---- Conversion ----

export type {
  ConversionDeclaration,
  ConversionImplementation,
  ConversionDefinition,
  ConversionRegistry,
} from "./conversion/index.js";

export { createConversionRegistry } from "./conversion/index.js";
export { registerBuiltinConversions } from "./conversion/index.js";

// ---- Schema ----

export type {
  ContextSchema,
  SchemaField,
  ScalarSchemaField,
  EnumSchemaField,
  ArraySchemaField,
  ObjectSchemaField,
} from "./schema/index.js";

export { fieldToType, findField } from "./schema/index.js";

// ---- Context ----

export type { Context } from "./context/index.js";
export type { Scope } from "./context/index.js";
export { createContext, createScope, resolveName, resolveProperty } from "./context/index.js";

// ---- Validator ----

export type { Diagnostic, DiagnosticCategory } from "./validator/index.js";
export type { ValidatorDependencies } from "./validator/index.js";
export { validate } from "./validator/index.js";
export { infer } from "./validator/index.js";

// ---- Evaluator ----

export type { Result, Success, Failure, EvaluationError } from "./evaluator/index.js";
export { success, failure } from "./evaluator/index.js";
export type { EvaluatorDependencies } from "./evaluator/index.js";
export { evaluate } from "./evaluator/index.js";

// ---- Registries ----

export type { Registries } from "./registries.js";
export { createRegistries } from "./registries.js";

// ---- Builtins ----

export { registerBuiltins } from "./builtins.js";
