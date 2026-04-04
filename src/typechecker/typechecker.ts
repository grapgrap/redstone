import type { Expression, LambdaNode } from "../ast/model.js";
import type { ContextSchema, SchemaField } from "../schema/model.js";
import type { Registries } from "../registries.js";
import type { TypeExpression, LambdaType } from "../type-system/type-expression.js";
import { fieldToType, findField } from "../schema/resolve.js";
import type { Diagnostic } from "./model.js";

// ---- Result ----

interface CheckResult {
  readonly type: string | null;
  readonly diagnostics: readonly Diagnostic[];
}

// ---- Lambda Scope ----

interface ScopeEntry {
  readonly type: string;
  readonly schemaField?: SchemaField;
}

// ---- Public API ----

export const typecheck = (
  expression: Expression,
  schema: ContextSchema,
  registries: Registries,
): Diagnostic[] => {
  const result = checkNode(expression, { schema, registries }, new Map());
  return [...result.diagnostics];
};

// ---- Internal Context ----

interface CheckContext {
  readonly schema: ContextSchema;
  readonly registries: Registries;
}

// ---- Recursive Checker ----

const checkNode = (
  expr: Expression,
  context: CheckContext,
  lambdaScope: Map<string, ScopeEntry>,
): CheckResult => {
  switch (expr.type) {
    case "literal":
      return checkLiteral(expr);
    case "identifier":
      return checkIdentifier(expr, context, lambdaScope);
    case "access":
      return checkAccess(expr, context, lambdaScope);
    case "index":
      return checkIndex(expr, context, lambdaScope);
    case "operator":
      return checkOperator(expr, context, lambdaScope);
    case "function":
      return checkFunction(expr, context, lambdaScope);
    case "conversion":
      return checkConversion(expr, context, lambdaScope);
    case "lambda":
      return checkLambda(expr);
    default:
      return {
        type: null,
        diagnostics: [
          {
            category: "error",
            message: `Unknown node type "${(expr as { type: string }).type}"`,
            node: expr,
          },
        ],
      };
  }
};

// ---- Node Checkers ----

const checkLiteral = (expr: Expression & { type: "literal" }): CheckResult => {
  const diagnostics: Diagnostic[] = [];

  if (typeof expr.valueType !== "string" || expr.valueType === "") {
    diagnostics.push({
      category: "error",
      message: "Literal node must have a non-empty valueType string",
      node: expr,
    });
    return { type: null, diagnostics };
  }

  if (expr.value === undefined) {
    diagnostics.push({
      category: "error",
      message: "Literal node must have a value",
      node: expr,
    });
  }

  return { type: expr.valueType, diagnostics };
};

const checkIdentifier = (
  expr: Expression & { type: "identifier" },
  context: CheckContext,
  lambdaScope: Map<string, ScopeEntry>,
): CheckResult => {
  if (typeof expr.name !== "string" || expr.name === "") {
    return {
      type: null,
      diagnostics: [
        {
          category: "error",
          message: "Identifier node must have a non-empty name string",
          node: expr,
        },
      ],
    };
  }

  const scopeEntry = lambdaScope.get(expr.name);
  if (scopeEntry !== undefined) {
    return { type: scopeEntry.type, diagnostics: [] };
  }

  const field = findField(context.schema.fields, expr.name);
  if (field === undefined) {
    return {
      type: null,
      diagnostics: [
        { category: "error", message: `Unknown identifier "${expr.name}"`, node: expr },
      ],
    };
  }
  return { type: fieldToType(field), diagnostics: [] };
};

const checkAccess = (
  expr: Expression & { type: "access" },
  context: CheckContext,
  lambdaScope: Map<string, ScopeEntry>,
): CheckResult => {
  if (typeof expr.property !== "string" || expr.property === "") {
    return {
      type: null,
      diagnostics: [
        {
          category: "error",
          message: "Access node must have a non-empty property string",
          node: expr,
        },
      ],
    };
  }

  const objectResult = checkNode(expr.object, context, lambdaScope);
  const diagnostics: Diagnostic[] = [...objectResult.diagnostics];

  if (objectResult.type === null) {
    return { type: null, diagnostics };
  }

  // Case 1: object is "object" from schema — look up nested fields
  const objectField = findSchemaFieldByExpr(expr.object, context, lambdaScope);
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

  // Case 2: structured type (date, time, currency) — look up in TypeRegistry
  const typeDef = context.registries.types.lookup(objectResult.type);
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

  diagnostics.push({
    category: "error",
    message: `Cannot access property "${expr.property}" on type "${objectResult.type}"`,
    node: expr,
  });
  return { type: null, diagnostics };
};

const checkIndex = (
  expr: Expression & { type: "index" },
  context: CheckContext,
  lambdaScope: Map<string, ScopeEntry>,
): CheckResult => {
  const objectResult = checkNode(expr.object, context, lambdaScope);
  const indexResult = checkNode(expr.index, context, lambdaScope);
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

  const arrayField = findSchemaFieldByExpr(expr.object, context, lambdaScope);
  if (arrayField !== undefined && arrayField.kind === "array") {
    return { type: fieldToType(arrayField.elementType), diagnostics };
  }

  return { type: null, diagnostics };
};

const checkOperator = (
  expr: Expression & { type: "operator" },
  context: CheckContext,
  lambdaScope: Map<string, ScopeEntry>,
): CheckResult => {
  const diagnostics: Diagnostic[] = [];

  if (typeof expr.operator !== "string" || expr.operator === "") {
    diagnostics.push({
      category: "error",
      message: "Operator node must have a non-empty operator string",
      node: expr,
    });
    return { type: null, diagnostics };
  }

  if (!Array.isArray(expr.operands)) {
    diagnostics.push({
      category: "error",
      message: "Operator node must have an operands array",
      node: expr,
    });
    return { type: null, diagnostics };
  }

  const operandTypes: string[] = [];
  for (const operand of expr.operands) {
    const result = checkNode(operand, context, lambdaScope);
    diagnostics.push(...result.diagnostics);
    if (result.type !== null) {
      operandTypes.push(result.type);
    }
  }

  // Logical operators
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
    const def = context.registries.operators.lookup(expr.operator, operandTypes);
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

  return { type: null, diagnostics };
};

const checkFunction = (
  expr: Expression & { type: "function" },
  context: CheckContext,
  lambdaScope: Map<string, ScopeEntry>,
): CheckResult => {
  const diagnostics: Diagnostic[] = [];

  if (typeof expr.name !== "string" || expr.name === "") {
    diagnostics.push({
      category: "error",
      message: "Function node must have a non-empty name string",
      node: expr,
    });
    return { type: null, diagnostics };
  }

  if (!Array.isArray(expr.parameters)) {
    diagnostics.push({
      category: "error",
      message: "Function node must have a parameters array",
      node: expr,
    });
    return { type: null, diagnostics };
  }

  const funcDef = context.registries.functions.lookup(expr.name);
  if (funcDef === undefined) {
    diagnostics.push({
      category: "error",
      message: `Unknown function "${expr.name}"`,
      node: expr,
    });
    // Still check children
    for (const param of expr.parameters) {
      if (param.type !== "lambda") {
        const result = checkNode(param, context, lambdaScope);
        diagnostics.push(...result.diagnostics);
      }
    }
    return { type: null, diagnostics };
  }

  const { signature } = funcDef.declaration;
  const expectedCount = signature.parameters.length;
  if (expr.parameters.length !== expectedCount) {
    diagnostics.push({
      category: "error",
      message: `Function "${expr.name}" expects ${String(expectedCount)} argument(s), got ${String(expr.parameters.length)}`,
      node: expr,
    });
  }

  const bindingContext: BindingContext = {
    bindings: new Map(),
    schemaBindings: new Map(),
    typeVarNames: new Set(signature.typeParameters),
  };

  // First pass: infer non-lambda argument types and bind type variables
  for (let i = 0; i < expr.parameters.length; i++) {
    const paramTypeExpr = signature.parameters[i];
    const arg = expr.parameters[i];
    if (paramTypeExpr === undefined || arg === undefined) {
      continue;
    }

    if (arg.type === "lambda") {
      continue;
    }

    const argResult = checkNode(arg, context, lambdaScope);
    diagnostics.push(...argResult.diagnostics);

    if (argResult.type !== null) {
      const argSchemaField = findSchemaFieldByExpr(arg, context, lambdaScope);
      bindTypeVariables(paramTypeExpr, argResult.type, bindingContext, argSchemaField);
    }
  }

  // Second pass: handle lambda arguments with resolved type variables
  for (let i = 0; i < expr.parameters.length; i++) {
    const paramTypeExpr = signature.parameters[i];
    const arg = expr.parameters[i];
    if (paramTypeExpr === undefined || arg === undefined) {
      continue;
    }

    if (arg.type === "lambda" && paramTypeExpr.type === "lambda") {
      const lambdaResult = checkLambdaArg(arg, paramTypeExpr, bindingContext, context, lambdaScope);
      diagnostics.push(...lambdaResult.diagnostics);

      if (lambdaResult.type !== null) {
        bindTypeVariables(paramTypeExpr.returnType, lambdaResult.type, bindingContext);
      }
    }
  }

  const returnType = resolveTypeExpression(signature.returnType, bindingContext.bindings);
  return { type: returnType, diagnostics };
};

const checkConversion = (
  expr: Expression & { type: "conversion" },
  context: CheckContext,
  lambdaScope: Map<string, ScopeEntry>,
): CheckResult => {
  const diagnostics: Diagnostic[] = [];

  if (typeof expr.name !== "string" || expr.name === "") {
    diagnostics.push({
      category: "error",
      message: "Conversion node must have a non-empty name string",
      node: expr,
    });
    return { type: null, diagnostics };
  }

  const convDef = context.registries.conversions.lookupByName(expr.name);
  if (convDef === undefined) {
    diagnostics.push({
      category: "error",
      message: `Unknown conversion "${expr.name}"`,
      node: expr,
    });
    const sourceResult = checkNode(expr.source, context, lambdaScope);
    diagnostics.push(...sourceResult.diagnostics);
    return { type: null, diagnostics };
  }

  const sourceResult = checkNode(expr.source, context, lambdaScope);
  diagnostics.push(...sourceResult.diagnostics);

  if (sourceResult.type !== null && sourceResult.type !== convDef.declaration.source) {
    diagnostics.push({
      category: "error",
      message: `Conversion "${expr.name}" expects source type "${convDef.declaration.source}", got "${sourceResult.type}"`,
      node: expr.source,
    });
  }

  return { type: convDef.declaration.returnType, diagnostics };
};

const checkLambda = (expr: LambdaNode): CheckResult => {
  // Lambda nodes are only valid as function arguments.
  // When encountered at top level, it's an error.
  // (When inside a function, checkFunction handles lambda directly and never calls checkNode on it.)
  return {
    type: null,
    diagnostics: [
      {
        category: "error",
        message: "Lambda expressions can only appear as function arguments",
        node: expr,
      },
    ],
  };
};

// ---- Lambda Argument Checker ----

const checkLambdaArg = (
  lambda: LambdaNode,
  lambdaTypeExpr: LambdaType,
  bindingCtx: BindingContext,
  context: CheckContext,
  outerScope: Map<string, ScopeEntry>,
): CheckResult => {
  const diagnostics: Diagnostic[] = [];

  // Validate lambda structure
  if (!Array.isArray(lambda.params)) {
    diagnostics.push({
      category: "error",
      message: "Lambda node must have a params array",
      node: lambda,
    });
    return { type: null, diagnostics };
  }
  for (const param of lambda.params) {
    if (typeof param !== "string" || param === "") {
      diagnostics.push({
        category: "error",
        message: "Lambda parameter must be a non-empty string",
        node: lambda,
      });
    }
  }

  // Build scope for lambda parameters by resolving type variables
  const innerScope = new Map(outerScope);
  for (let i = 0; i < lambda.params.length; i++) {
    const paramName = lambda.params[i];
    const paramTypeExpr = lambdaTypeExpr.parameters[i];
    if (paramName === undefined || paramTypeExpr === undefined) {
      continue;
    }
    const resolvedType = resolveTypeExpression(paramTypeExpr, bindingCtx.bindings);
    if (resolvedType !== null) {
      const entry: ScopeEntry = { type: resolvedType };
      if (paramTypeExpr.type === "typeVar") {
        const sf = bindingCtx.schemaBindings.get(paramTypeExpr.name);
        if (sf !== undefined) {
          innerScope.set(paramName, { type: resolvedType, schemaField: sf });
          continue;
        }
      }
      innerScope.set(paramName, entry);
    }
  }

  const bodyResult = checkNode(lambda.body, context, innerScope);
  diagnostics.push(...bodyResult.diagnostics);

  return { type: bodyResult.type, diagnostics };
};

// ---- Type Expression Helpers ----

const resolveTypeExpression = (
  typeExpr: TypeExpression,
  bindings: Map<string, string>,
): string | null => {
  switch (typeExpr.type) {
    case "concrete":
      return typeExpr.name;
    case "typeVar": {
      const bound = bindings.get(typeExpr.name);
      return bound ?? typeExpr.name;
    }
    case "arrayOf":
      return "array";
    case "optional": {
      const inner = resolveTypeExpression(typeExpr.inner, bindings);
      return inner;
    }
    case "lambda":
      return null;
  }
};

interface BindingContext {
  readonly bindings: Map<string, string>;
  readonly schemaBindings: Map<string, SchemaField>;
  readonly typeVarNames: Set<string>;
}

const bindTypeVariables = (
  typeExpr: TypeExpression,
  actualType: string,
  ctx: BindingContext,
  schemaField?: SchemaField,
): void => {
  switch (typeExpr.type) {
    case "typeVar":
      if (ctx.typeVarNames.has(typeExpr.name) && !ctx.bindings.has(typeExpr.name)) {
        ctx.bindings.set(typeExpr.name, actualType);
        if (schemaField !== undefined) {
          ctx.schemaBindings.set(typeExpr.name, schemaField);
        }
      }
      break;
    case "arrayOf":
      if (actualType === "array" && schemaField !== undefined && schemaField.kind === "array") {
        const elementType = fieldToType(schemaField.elementType);
        bindTypeVariables(typeExpr.element, elementType, ctx, schemaField.elementType);
      }
      break;
    case "optional":
      bindTypeVariables(typeExpr.inner, actualType, ctx, schemaField);
      break;
  }
};

// ---- Schema Field Resolution ----

const findSchemaFieldByExpr = (
  expr: Expression,
  context: CheckContext,
  lambdaScope: Map<string, ScopeEntry>,
): SchemaField | undefined => {
  switch (expr.type) {
    case "identifier": {
      const scopeEntry = lambdaScope.get(expr.name);
      if (scopeEntry !== undefined) {
        return scopeEntry.schemaField;
      }
      return findField(context.schema.fields, expr.name);
    }
    case "access": {
      const parentField = findSchemaFieldByExpr(expr.object, context, lambdaScope);
      if (parentField !== undefined && parentField.kind === "object") {
        return findField(parentField.fields, expr.property);
      }
      return undefined;
    }
    case "index": {
      const parentField = findSchemaFieldByExpr(expr.object, context, lambdaScope);
      if (parentField !== undefined && parentField.kind === "array") {
        return parentField.elementType;
      }
      return undefined;
    }
    default:
      return undefined;
  }
};
