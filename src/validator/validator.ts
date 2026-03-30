import type { Expression } from "../ast/model.js";
import type { ContextSchema } from "../schema/model.js";
import type { OperatorRegistry } from "../operator/model.js";
import type { FunctionRegistry } from "../function/model.js";
import type { ConversionRegistry } from "../conversion/model.js";
import type { TypeRegistry } from "../type-system/registry.js";
import type { Diagnostic } from "./model.js";
import { infer } from "./infer.js";

export interface ValidatorDependencies {
  readonly typeRegistry: TypeRegistry;
  readonly operatorRegistry: OperatorRegistry;
  readonly functionRegistry: FunctionRegistry;
  readonly conversionRegistry: ConversionRegistry;
  readonly schema?: ContextSchema | undefined;
}

export function validate(expr: Expression, deps: ValidatorDependencies): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];

  walkAndValidate(expr, deps, diagnostics);

  // If schema is provided, also run type inference for type-checking diagnostics
  if (deps.schema !== undefined) {
    const inferResult = infer(expr, {
      typeRegistry: deps.typeRegistry,
      operatorRegistry: deps.operatorRegistry,
      functionRegistry: deps.functionRegistry,
      conversionRegistry: deps.conversionRegistry,
      schema: deps.schema,
    });
    diagnostics.push(...inferResult.diagnostics);
  }

  return diagnostics;
}

// ---- Structural + Registry validation ----

function walkAndValidate(
  expr: Expression,
  deps: ValidatorDependencies,
  diagnostics: Diagnostic[],
): void {
  switch (expr.type) {
    case "literal":
      validateLiteral(expr, diagnostics);
      break;
    case "identifier":
      validateIdentifier(expr, diagnostics);
      break;
    case "access":
      validateAccess(expr, deps, diagnostics);
      break;
    case "index":
      validateIndex(expr, deps, diagnostics);
      break;
    case "operator":
      validateOperator(expr, deps, diagnostics);
      break;
    case "function":
      validateFunction(expr, deps, diagnostics);
      break;
    case "conversion":
      validateConversion(expr, deps, diagnostics);
      break;
    case "lambda":
      validateLambda(expr, deps, diagnostics);
      break;
    default:
      diagnostics.push({
        category: "error",
        message: `Unknown node type "${(expr as { type: string }).type}"`,
        node: expr,
      });
      break;
  }
}

function validateLiteral(expr: Expression & { type: "literal" }, diagnostics: Diagnostic[]): void {
  if (typeof expr.valueType !== "string" || expr.valueType === "") {
    diagnostics.push({
      category: "error",
      message: "Literal node must have a non-empty valueType string",
      node: expr,
    });
  }
  if (expr.value === undefined) {
    diagnostics.push({
      category: "error",
      message: "Literal node must have a value",
      node: expr,
    });
  }
}

function validateIdentifier(
  expr: Expression & { type: "identifier" },
  diagnostics: Diagnostic[],
): void {
  if (typeof expr.name !== "string" || expr.name === "") {
    diagnostics.push({
      category: "error",
      message: "Identifier node must have a non-empty name string",
      node: expr,
    });
  }
}

function validateAccess(
  expr: Expression & { type: "access" },
  deps: ValidatorDependencies,
  diagnostics: Diagnostic[],
): void {
  if (typeof expr.property !== "string" || expr.property === "") {
    diagnostics.push({
      category: "error",
      message: "Access node must have a non-empty property string",
      node: expr,
    });
  }
  walkAndValidate(expr.object, deps, diagnostics);
}

function validateIndex(
  expr: Expression & { type: "index" },
  deps: ValidatorDependencies,
  diagnostics: Diagnostic[],
): void {
  walkAndValidate(expr.object, deps, diagnostics);
  walkAndValidate(expr.index, deps, diagnostics);
}

function validateOperator(
  expr: Expression & { type: "operator" },
  deps: ValidatorDependencies,
  diagnostics: Diagnostic[],
): void {
  if (typeof expr.operator !== "string" || expr.operator === "") {
    diagnostics.push({
      category: "error",
      message: "Operator node must have a non-empty operator string",
      node: expr,
    });
  }
  if (!Array.isArray(expr.operands)) {
    diagnostics.push({
      category: "error",
      message: "Operator node must have an operands array",
      node: expr,
    });
    return;
  }
  for (const operand of expr.operands) {
    walkAndValidate(operand, deps, diagnostics);
  }
}

function validateFunction(
  expr: Expression & { type: "function" },
  deps: ValidatorDependencies,
  diagnostics: Diagnostic[],
): void {
  if (typeof expr.name !== "string" || expr.name === "") {
    diagnostics.push({
      category: "error",
      message: "Function node must have a non-empty name string",
      node: expr,
    });
  }
  if (!Array.isArray(expr.parameters)) {
    diagnostics.push({
      category: "error",
      message: "Function node must have a parameters array",
      node: expr,
    });
    return;
  }

  // Registry validation: check function exists and parameter count matches
  const funcDef = deps.functionRegistry.lookup(expr.name);
  if (funcDef === undefined) {
    diagnostics.push({
      category: "error",
      message: `Unknown function "${expr.name}"`,
      node: expr,
    });
  } else {
    const expectedCount = funcDef.declaration.signature.parameters.length;
    if (expr.parameters.length !== expectedCount) {
      diagnostics.push({
        category: "error",
        message: `Function "${expr.name}" expects ${String(expectedCount)} argument(s), got ${String(expr.parameters.length)}`,
        node: expr,
      });
    }
  }

  for (const param of expr.parameters) {
    walkAndValidate(param, deps, diagnostics);
  }
}

function validateConversion(
  expr: Expression & { type: "conversion" },
  deps: ValidatorDependencies,
  diagnostics: Diagnostic[],
): void {
  if (typeof expr.name !== "string" || expr.name === "") {
    diagnostics.push({
      category: "error",
      message: "Conversion node must have a non-empty name string",
      node: expr,
    });
  }

  // Registry validation: check conversion exists
  const convDef = deps.conversionRegistry.lookupByName(expr.name);
  if (convDef === undefined) {
    diagnostics.push({
      category: "error",
      message: `Unknown conversion "${expr.name}"`,
      node: expr,
    });
  }

  walkAndValidate(expr.source, deps, diagnostics);
}

function validateLambda(
  expr: Expression & { type: "lambda" },
  deps: ValidatorDependencies,
  diagnostics: Diagnostic[],
): void {
  if (!Array.isArray(expr.params)) {
    diagnostics.push({
      category: "error",
      message: "Lambda node must have a params array",
      node: expr,
    });
    return;
  }
  for (const param of expr.params) {
    if (typeof param !== "string" || param === "") {
      diagnostics.push({
        category: "error",
        message: "Lambda parameter must be a non-empty string",
        node: expr,
      });
    }
  }
  walkAndValidate(expr.body, deps, diagnostics);
}
