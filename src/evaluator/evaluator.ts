import type { Value, ArrayValue, NumberValue } from "../type-system/model.js";
import type {
  Expression,
  LiteralNode,
  IdentifierNode,
  AccessNode,
  IndexNode,
  OperatorNode,
  FunctionNode,
  ConversionNode,
} from "../ast/model.js";
import type { TypeRegistry } from "../type-system/registry.js";
import type { OperatorRegistry } from "../operator/model.js";
import type { FunctionRegistry, FunctionCallContext } from "../function/model.js";
import type { ConversionRegistry } from "../conversion/model.js";
import type { Context } from "../context/model.js";
import type { Scope } from "../context/context.js";
import { resolveName, resolveProperty, createScope } from "../context/context.js";
import { NULL_VALUE, TRUE_VALUE, FALSE_VALUE } from "../type-system/constants.js";
import type { Result } from "./model.js";
import { success, failure } from "./model.js";

// ---- Dependencies ----

export interface EvaluatorDependencies {
  readonly typeRegistry: TypeRegistry;
  readonly operatorRegistry: OperatorRegistry;
  readonly functionRegistry: FunctionRegistry;
  readonly conversionRegistry: ConversionRegistry;
}

// ---- Public Entry Point ----

export async function evaluate(
  expr: Expression,
  context: Context,
  deps: EvaluatorDependencies,
): Promise<Result> {
  return evaluateNode(expr, context, null, deps);
}

// ---- Internal Recursive Evaluator ----

async function evaluateNode(
  expr: Expression,
  context: Context,
  scope: Scope | null,
  deps: EvaluatorDependencies,
): Promise<Result> {
  switch (expr.type) {
    case "literal":
      return evaluateLiteral(expr);
    case "identifier":
      return evaluateIdentifier(expr, context, scope);
    case "access":
      return evaluateAccess(expr, context, scope, deps);
    case "index":
      return evaluateIndex(expr, context, scope, deps);
    case "operator":
      return evaluateOperator(expr, context, scope, deps);
    case "function":
      return evaluateFunction(expr, context, scope, deps);
    case "conversion":
      return evaluateConversion(expr, context, scope, deps);
    case "lambda":
      return failure("evaluation", "Lambda expressions cannot be evaluated directly", expr);
  }
}

// ---- Node Handlers ----

function evaluateLiteral(expr: LiteralNode): Result {
  if (expr.valueType === "null") {
    return success(NULL_VALUE);
  }
  return success({ type: expr.valueType, value: expr.value } as Value);
}

function evaluateIdentifier(expr: IdentifierNode, context: Context, scope: Scope | null): Result {
  const resolved = resolveName(expr.name, context, scope);
  if (resolved === undefined) {
    return success(NULL_VALUE);
  }
  return success(resolved);
}

async function evaluateAccess(
  expr: AccessNode,
  context: Context,
  scope: Scope | null,
  deps: EvaluatorDependencies,
): Promise<Result> {
  const objectResult = await evaluateNode(expr.object, context, scope, deps);
  if (!objectResult.ok) {
    return objectResult;
  }

  const resolved = resolveProperty(objectResult.value, expr.property);
  if (resolved === undefined) {
    return success(NULL_VALUE);
  }
  return success(resolved);
}

async function evaluateIndex(
  expr: IndexNode,
  context: Context,
  scope: Scope | null,
  deps: EvaluatorDependencies,
): Promise<Result> {
  const objectResult = await evaluateNode(expr.object, context, scope, deps);
  if (!objectResult.ok) {
    return objectResult;
  }

  const indexResult = await evaluateNode(expr.index, context, scope, deps);
  if (!indexResult.ok) {
    return indexResult;
  }

  const objectValue = objectResult.value;
  const indexValue = indexResult.value;

  if (objectValue.type === "null") {
    return success(NULL_VALUE);
  }

  if (objectValue.type !== "array") {
    return failure("type", `Index access requires an array, got ${objectValue.type}`, expr);
  }

  if (indexValue.type !== "number") {
    return failure("type", `Index must be a number, got ${indexValue.type}`, expr);
  }

  const array = objectValue as ArrayValue;
  const index = indexValue as NumberValue;
  const item = array.value.items[index.value];

  if (item === undefined) {
    return success(NULL_VALUE);
  }

  return success(item);
}

async function evaluateOperator(
  expr: OperatorNode,
  context: Context,
  scope: Scope | null,
  deps: EvaluatorDependencies,
): Promise<Result> {
  if (expr.operator === "and") {
    return evaluateAnd(expr, context, scope, deps);
  }
  if (expr.operator === "or") {
    return evaluateOr(expr, context, scope, deps);
  }
  if (expr.operator === "not") {
    return evaluateNot(expr, context, scope, deps);
  }

  const operandValues: Value[] = [];
  for (const operand of expr.operands) {
    const result = await evaluateNode(operand, context, scope, deps);
    if (!result.ok) {
      return result;
    }
    operandValues.push(result.value);
  }

  const operandTypes = operandValues.map((v) => v.type);
  const definition = deps.operatorRegistry.lookup(expr.operator, operandTypes);

  if (definition === undefined) {
    return failure(
      "resolution",
      `No operator '${expr.operator}' for types [${operandTypes.join(", ")}]`,
      expr,
    );
  }

  try {
    const resultValue = definition.implementation.execute(operandValues);
    return success(resultValue);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return failure("runtime", message, expr);
  }
}

async function evaluateAnd(
  expr: OperatorNode,
  context: Context,
  scope: Scope | null,
  deps: EvaluatorDependencies,
): Promise<Result> {
  const leftResult = await evaluateNode(expr.operands[0]!, context, scope, deps);
  if (!leftResult.ok) {
    return leftResult;
  }

  const left = leftResult.value;

  if (left.type !== "boolean" && left.type !== "null") {
    return failure("type", `Logical 'and' requires boolean or null, got ${left.type}`, expr);
  }

  if (left.type === "null" || left.value === false) {
    return success(FALSE_VALUE);
  }

  const rightResult = await evaluateNode(expr.operands[1]!, context, scope, deps);
  if (!rightResult.ok) {
    return rightResult;
  }

  const right = rightResult.value;

  if (right.type !== "boolean" && right.type !== "null") {
    return failure("type", `Logical 'and' requires boolean or null, got ${right.type}`, expr);
  }

  return success(right);
}

async function evaluateOr(
  expr: OperatorNode,
  context: Context,
  scope: Scope | null,
  deps: EvaluatorDependencies,
): Promise<Result> {
  const leftResult = await evaluateNode(expr.operands[0]!, context, scope, deps);
  if (!leftResult.ok) {
    return leftResult;
  }

  const left = leftResult.value;

  if (left.type !== "boolean" && left.type !== "null") {
    return failure("type", `Logical 'or' requires boolean or null, got ${left.type}`, expr);
  }

  if (left.type === "boolean" && left.value === true) {
    return success(TRUE_VALUE);
  }

  const rightResult = await evaluateNode(expr.operands[1]!, context, scope, deps);
  if (!rightResult.ok) {
    return rightResult;
  }

  const right = rightResult.value;

  if (right.type !== "boolean" && right.type !== "null") {
    return failure("type", `Logical 'or' requires boolean or null, got ${right.type}`, expr);
  }

  return success(right);
}

async function evaluateNot(
  expr: OperatorNode,
  context: Context,
  scope: Scope | null,
  deps: EvaluatorDependencies,
): Promise<Result> {
  const operandResult = await evaluateNode(expr.operands[0]!, context, scope, deps);
  if (!operandResult.ok) {
    return operandResult;
  }

  const operand = operandResult.value;

  if (operand.type === "null") {
    return success(TRUE_VALUE);
  }

  if (operand.type !== "boolean") {
    return failure("type", `Logical 'not' requires boolean or null, got ${operand.type}`, expr);
  }

  return success(operand.value ? FALSE_VALUE : TRUE_VALUE);
}

async function evaluateFunction(
  expr: FunctionNode,
  context: Context,
  scope: Scope | null,
  deps: EvaluatorDependencies,
): Promise<Result> {
  const definition = deps.functionRegistry.lookup(expr.name);

  if (definition === undefined) {
    return failure("resolution", `Unknown function '${expr.name}'`, expr);
  }

  const evaluatedArgs: Value[] = [];
  for (const param of expr.parameters) {
    if (param.type === "lambda") {
      evaluatedArgs.push(NULL_VALUE);
    } else {
      const result = await evaluateNode(param, context, scope, deps);
      if (!result.ok) {
        return result;
      }
      evaluatedArgs.push(result.value);
    }
  }

  const callContext: FunctionCallContext = {
    evaluate: async (subExpr: Expression) => {
      const result = await evaluateNode(subExpr, context, scope, deps);
      if (!result.ok) {
        throw new EvaluationBridgeError(result);
      }
      return result.value;
    },
    evaluateWithScope: async (subExpr: Expression, scopeBindings: Record<string, Value>) => {
      const newScope = createScope(scopeBindings, scope);
      const result = await evaluateNode(subExpr, context, newScope, deps);
      if (!result.ok) {
        throw new EvaluationBridgeError(result);
      }
      return result.value;
    },
    rawArgs: expr.parameters,
  };

  try {
    const resultValue = await definition.implementation.execute(evaluatedArgs, callContext);
    return success(resultValue);
  } catch (error: unknown) {
    if (error instanceof EvaluationBridgeError) {
      return error.result;
    }
    const message = error instanceof Error ? error.message : String(error);
    return failure("runtime", message, expr);
  }
}

async function evaluateConversion(
  expr: ConversionNode,
  context: Context,
  scope: Scope | null,
  deps: EvaluatorDependencies,
): Promise<Result> {
  const definition = deps.conversionRegistry.lookupByName(expr.name);

  if (definition === undefined) {
    return failure("resolution", `Unknown conversion '${expr.name}'`, expr);
  }

  const sourceResult = await evaluateNode(expr.source, context, scope, deps);
  if (!sourceResult.ok) {
    return sourceResult;
  }

  try {
    const resultValue = definition.implementation.execute(sourceResult.value);
    return success(resultValue);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return failure("runtime", message, expr);
  }
}

// ---- Bridge Error ----

class EvaluationBridgeError extends Error {
  readonly result: Result;

  constructor(result: Result) {
    super("Evaluation failure propagated through function call");
    this.result = result;
  }
}
