import type { Expression, LambdaNode } from "../ast/model.js";
import type { ContextSchema, SchemaField } from "../schema/model.js";
import type { TypeRegistry } from "../type-system/registry.js";
import type { OperatorRegistry } from "../operator/model.js";
import type { FunctionRegistry } from "../function/model.js";
import type { ConversionRegistry } from "../conversion/model.js";
import type { TypeExpression } from "../type-system/type-expression.js";
import { fieldToType, findField } from "../schema/resolve.js";
import type { Diagnostic } from "./model.js";

export interface InferDependencies {
  readonly typeRegistry: TypeRegistry;
  readonly operatorRegistry: OperatorRegistry;
  readonly functionRegistry: FunctionRegistry;
  readonly conversionRegistry: ConversionRegistry;
  readonly schema: ContextSchema;
}

export interface InferResult {
  readonly type: string | null;
  readonly diagnostics: readonly Diagnostic[];
}

// ---- Type variable resolution ----

function resolveTypeExpression(
  typeExpr: TypeExpression,
  bindings: Map<string, string>,
): string | null {
  switch (typeExpr.kind) {
    case "reference": {
      const bound = bindings.get(typeExpr.name);
      return bound ?? typeExpr.name;
    }
    case "parameterized": {
      // e.g., array<T> → "array"
      return typeExpr.base;
    }
    case "lambda": {
      return null;
    }
  }
}

// ---- Inference with lambda scope ----

function inferWithScope(
  expr: Expression,
  deps: InferDependencies,
  lambdaScope: Map<string, string>,
): InferResult {
  switch (expr.type) {
    case "literal":
      return inferLiteral(expr);
    case "identifier":
      return inferIdentifier(expr, deps, lambdaScope);
    case "access":
      return inferAccess(expr, deps, lambdaScope);
    case "index":
      return inferIndex(expr, deps, lambdaScope);
    case "operator":
      return inferOperator(expr, deps, lambdaScope);
    case "function":
      return inferFunction(expr, deps, lambdaScope);
    case "conversion":
      return inferConversion(expr, deps, lambdaScope);
    case "lambda":
      return inferLambda(expr);
    default:
      return { type: null, diagnostics: [] };
  }
}

// ---- Node-specific inference ----

function inferLiteral(expr: Expression & { type: "literal" }): InferResult {
  return { type: expr.valueType, diagnostics: [] };
}

function inferIdentifier(
  expr: Expression & { type: "identifier" },
  deps: InferDependencies,
  lambdaScope: Map<string, string>,
): InferResult {
  // Check lambda scope first
  const scopeType = lambdaScope.get(expr.name);
  if (scopeType !== undefined) {
    return { type: scopeType, diagnostics: [] };
  }

  const field = findField(deps.schema.fields, expr.name);
  if (field === undefined) {
    return {
      type: null,
      diagnostics: [
        { category: "error", message: `Unknown identifier "${expr.name}"`, node: expr },
      ],
    };
  }
  return { type: fieldToType(field), diagnostics: [] };
}

function inferAccess(
  expr: Expression & { type: "access" },
  deps: InferDependencies,
  lambdaScope: Map<string, string>,
): InferResult {
  const objectResult = inferWithScope(expr.object, deps, lambdaScope);
  const diagnostics: Diagnostic[] = [...objectResult.diagnostics];

  if (objectResult.type === null) {
    return { type: null, diagnostics };
  }

  // Case 1: object is "object" from schema — look up nested fields
  const objectField = findSchemaFieldByExpr(expr.object, deps, lambdaScope);
  if (objectField !== undefined && objectField.kind === "object") {
    const nested = findField(objectField.fields, expr.property);
    if (nested === undefined) {
      diagnostics.push({
        category: "error",
        message: `Property "${expr.property}" not found on object`,
        node: expr,
      });
      return { type: null, diagnostics };
    }
    return { type: fieldToType(nested), diagnostics };
  }

  // Case 2: structured type (date, time, currency, etc.) — look up in TypeRegistry
  const typeDef = deps.typeRegistry.lookup(objectResult.type);
  if (typeDef !== undefined && typeDef.fields.length > 0) {
    const fieldDecl = typeDef.fields.find((f) => f.name === expr.property);
    if (fieldDecl === undefined) {
      diagnostics.push({
        category: "error",
        message: `Property "${expr.property}" not found on type "${objectResult.type}"`,
        node: expr,
      });
      return { type: null, diagnostics };
    }
    return { type: fieldDecl.fieldType, diagnostics };
  }

  // Cannot resolve property access on this type
  diagnostics.push({
    category: "error",
    message: `Cannot access property "${expr.property}" on type "${objectResult.type}"`,
    node: expr,
  });
  return { type: null, diagnostics };
}

function inferIndex(
  expr: Expression & { type: "index" },
  deps: InferDependencies,
  lambdaScope: Map<string, string>,
): InferResult {
  const objectResult = inferWithScope(expr.object, deps, lambdaScope);
  const indexResult = inferWithScope(expr.index, deps, lambdaScope);
  const diagnostics: Diagnostic[] = [...objectResult.diagnostics, ...indexResult.diagnostics];

  if (indexResult.type !== null && indexResult.type !== "number") {
    diagnostics.push({
      category: "error",
      message: `Index must be of type "number", got "${indexResult.type}"`,
      node: expr.index,
    });
  }

  if (objectResult.type === null) {
    return { type: null, diagnostics };
  }

  if (objectResult.type !== "array") {
    diagnostics.push({
      category: "error",
      message: `Cannot index into type "${objectResult.type}", expected "array"`,
      node: expr.object,
    });
    return { type: null, diagnostics };
  }

  // Try to resolve element type from schema
  const arrayField = findSchemaFieldByExpr(expr.object, deps, lambdaScope);
  if (arrayField !== undefined && arrayField.kind === "array") {
    return { type: fieldToType(arrayField.elementType), diagnostics };
  }

  // Array but unknown element type
  return { type: null, diagnostics };
}

function inferOperator(
  expr: Expression & { type: "operator" },
  deps: InferDependencies,
  lambdaScope: Map<string, string>,
): InferResult {
  const diagnostics: Diagnostic[] = [];
  const operandTypes: string[] = [];

  for (const operand of expr.operands) {
    const result = inferWithScope(operand, deps, lambdaScope);
    diagnostics.push(...result.diagnostics);
    if (result.type !== null) {
      operandTypes.push(result.type);
    }
  }

  // Logical operators: special handling
  if (expr.operator === "and" || expr.operator === "or") {
    for (let i = 0; i < expr.operands.length; i++) {
      const t = operandTypes[i];
      if (t !== undefined && t !== "boolean") {
        diagnostics.push({
          category: "error",
          message: `Operand of "${expr.operator}" must be "boolean", got "${t}"`,
          node: expr.operands[i]!,
        });
      }
    }
    return { type: "boolean", diagnostics };
  }

  if (expr.operator === "not") {
    const t = operandTypes[0];
    if (t !== undefined && t !== "boolean") {
      diagnostics.push({
        category: "error",
        message: `Operand of "not" must be "boolean", got "${t}"`,
        node: expr.operands[0]!,
      });
    }
    return { type: "boolean", diagnostics };
  }

  // General operator lookup
  if (operandTypes.length === expr.operands.length) {
    const def = deps.operatorRegistry.lookup(expr.operator, operandTypes);
    if (def === undefined) {
      diagnostics.push({
        category: "error",
        message: `No operator "${expr.operator}" for operand types [${operandTypes.join(", ")}]`,
        node: expr,
      });
      return { type: null, diagnostics };
    }
    return { type: def.declaration.returnType, diagnostics };
  }

  // Some operand types unknown — can't resolve
  return { type: null, diagnostics };
}

function inferFunction(
  expr: Expression & { type: "function" },
  deps: InferDependencies,
  lambdaScope: Map<string, string>,
): InferResult {
  const diagnostics: Diagnostic[] = [];

  const funcDef = deps.functionRegistry.lookup(expr.name);
  if (funcDef === undefined) {
    // Registry validation already handles this, just return null
    return { type: null, diagnostics };
  }

  const { signature } = funcDef.declaration;
  const typeVarNames = new Set(signature.typeParameters);
  const bindings = new Map<string, string>();

  // Infer argument types and resolve type variables
  for (let i = 0; i < expr.parameters.length; i++) {
    const paramTypeExpr = signature.parameters[i];
    const arg = expr.parameters[i];
    if (paramTypeExpr === undefined || arg === undefined) {
      continue;
    }

    if (arg.type === "lambda") {
      // Defer lambda inference until we have type variable bindings
      continue;
    }

    const argResult = inferWithScope(arg, deps, lambdaScope);
    diagnostics.push(...argResult.diagnostics);

    if (argResult.type !== null) {
      bindTypeVariables(paramTypeExpr, argResult.type, bindings, typeVarNames, deps, lambdaScope);
    }
  }

  // Now handle lambda arguments with resolved type variables
  for (let i = 0; i < expr.parameters.length; i++) {
    const paramTypeExpr = signature.parameters[i];
    const arg = expr.parameters[i];
    if (paramTypeExpr === undefined || arg === undefined) {
      continue;
    }

    if (arg.type === "lambda" && paramTypeExpr.kind === "lambda") {
      const lambdaResult = inferLambdaArg(arg, paramTypeExpr, bindings, deps, lambdaScope);
      diagnostics.push(...lambdaResult.diagnostics);

      // Bind return type variable if applicable
      if (lambdaResult.type !== null) {
        bindTypeVariables(
          paramTypeExpr.returnType,
          lambdaResult.type,
          bindings,
          typeVarNames,
          deps,
          lambdaScope,
        );
      }
    }
  }

  const returnType = resolveTypeExpression(signature.returnType, bindings);
  return { type: returnType, diagnostics };
}

function inferConversion(
  expr: Expression & { type: "conversion" },
  deps: InferDependencies,
  lambdaScope: Map<string, string>,
): InferResult {
  const diagnostics: Diagnostic[] = [];

  const convDef = deps.conversionRegistry.lookupByName(expr.name);
  if (convDef === undefined) {
    // Registry validation already handles this
    return { type: null, diagnostics };
  }

  const sourceResult = inferWithScope(expr.source, deps, lambdaScope);
  diagnostics.push(...sourceResult.diagnostics);

  if (sourceResult.type !== null && sourceResult.type !== convDef.declaration.source) {
    diagnostics.push({
      category: "error",
      message: `Conversion "${expr.name}" expects source type "${convDef.declaration.source}", got "${sourceResult.type}"`,
      node: expr.source,
    });
  }

  return { type: convDef.declaration.returnType, diagnostics };
}

function inferLambda(_expr: LambdaNode): InferResult {
  // Lambdas are not directly inferred — handled by function inference
  return { type: null, diagnostics: [] };
}

// ---- Helpers ----

function inferLambdaArg(
  lambda: LambdaNode,
  lambdaTypeExpr: TypeExpression & { kind: "lambda" },
  bindings: Map<string, string>,
  deps: InferDependencies,
  outerScope: Map<string, string>,
): InferResult {
  const diagnostics: Diagnostic[] = [];

  // Build scope for lambda parameters by resolving type variables
  const innerScope = new Map(outerScope);
  for (let i = 0; i < lambda.params.length; i++) {
    const paramName = lambda.params[i];
    const paramTypeExpr = lambdaTypeExpr.parameters[i];
    if (paramName === undefined || paramTypeExpr === undefined) {
      continue;
    }
    const resolvedType = resolveTypeExpression(paramTypeExpr, bindings);
    if (resolvedType !== null) {
      innerScope.set(paramName, resolvedType);
    }
  }

  // Infer the lambda body with the extended scope
  const bodyResult = inferWithScope(lambda.body, deps, innerScope);
  diagnostics.push(...bodyResult.diagnostics);

  return { type: bodyResult.type, diagnostics };
}

function bindTypeVariables(
  typeExpr: TypeExpression,
  actualType: string,
  bindings: Map<string, string>,
  typeVarNames: Set<string>,
  _deps: InferDependencies,
  _lambdaScope: Map<string, string>,
): void {
  switch (typeExpr.kind) {
    case "reference": {
      if (typeVarNames.has(typeExpr.name) && !bindings.has(typeExpr.name)) {
        bindings.set(typeExpr.name, actualType);
      }
      return;
    }
    case "parameterized": {
      // e.g., array<T> with actualType "array" — we can't extract T from a flat type
      // But if base matches, that's consistent
      return;
    }
    case "lambda": {
      // Can't bind from a string type
      return;
    }
  }
}

/**
 * Finds the SchemaField for a given expression by traversing the schema.
 * Used to resolve nested object fields and array element types.
 */
function findSchemaFieldByExpr(
  expr: Expression,
  deps: InferDependencies,
  lambdaScope: Map<string, string>,
): SchemaField | undefined {
  switch (expr.type) {
    case "identifier": {
      // Check if it's a lambda-scoped variable (no schema field for those)
      if (lambdaScope.has(expr.name)) {
        return undefined;
      }
      return findField(deps.schema.fields, expr.name);
    }
    case "access": {
      const parentField = findSchemaFieldByExpr(expr.object, deps, lambdaScope);
      if (parentField !== undefined && parentField.kind === "object") {
        return findField(parentField.fields, expr.property);
      }
      return undefined;
    }
    case "index": {
      const parentField = findSchemaFieldByExpr(expr.object, deps, lambdaScope);
      if (parentField !== undefined && parentField.kind === "array") {
        return parentField.elementType;
      }
      return undefined;
    }
    default:
      return undefined;
  }
}

// ---- Public API ----

export function infer(expr: Expression, deps: InferDependencies): InferResult {
  return inferWithScope(expr, deps, new Map());
}
