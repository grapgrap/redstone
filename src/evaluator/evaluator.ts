import type { Value, ArrayValue, NumberValue } from "../type-system/model.js";
import type {
  Expression,
  IdentifierNode,
  LiteralNode,
  AccessNode,
  IndexNode,
  OperatorNode,
  FunctionNode,
  ConversionNode,
} from "../ast/model.js";
import type { Registries } from "../registries.js";
import type { FunctionCallContext } from "../function/model.js";
import type { Context } from "../context/model.js";
import type { Scope } from "../context/context.js";
import { resolveName, resolveProperty, createScope } from "../context/context.js";
import { NULL_VALUE, TRUE_VALUE, FALSE_VALUE } from "../type-system/constants.js";
import type { Result } from "./model.js";
import { success, failure } from "./model.js";

// ---- Public Entry Point ----

export const evaluate = async (
  expression: Expression,
  context: Context,
  registries: Registries,
): Promise<Result> => evaluateNode(expression, context, null, registries);

// ---- Internal Recursive Evaluator ----

const evaluateNode = async (
  expr: Expression,
  context: Context,
  scope: Scope | null,
  registries: Registries,
): Promise<Result> => {
  switch (expr.type) {
    case "literal":
      return evaluateLiteral(expr);
    case "identifier":
      return evaluateIdentifier(expr, context, scope);
    case "access":
      return evaluateAccess(expr, context, scope, registries);
    case "index":
      return evaluateIndex(expr, context, scope, registries);
    case "operator":
      return evaluateOperator(expr, context, scope, registries);
    case "function":
      return evaluateFunction(expr, context, scope, registries);
    case "conversion":
      return evaluateConversion(expr, context, scope, registries);
    case "lambda":
      return success(NULL_VALUE);
  }
};

// ---- Node Handlers ----

const evaluateLiteral = (expr: LiteralNode): Result => {
  if (expr.valueType === "null") {
    return success(NULL_VALUE);
  }
  return success({ type: expr.valueType, value: expr.value } as Value);
};

const evaluateIdentifier = (
  expr: IdentifierNode,
  context: Context,
  scope: Scope | null,
): Result => {
  const resolved = resolveName(expr.name, context, scope);
  return success(resolved ?? NULL_VALUE);
};

const evaluateAccess = async (
  expr: AccessNode,
  context: Context,
  scope: Scope | null,
  registries: Registries,
): Promise<Result> => {
  const objectResult = await evaluateNode(expr.object, context, scope, registries);
  if (!objectResult.ok) {
    return objectResult;
  }

  const resolved = resolveProperty(objectResult.value, expr.property);
  return success(resolved ?? NULL_VALUE);
};

const evaluateIndex = async (
  expr: IndexNode,
  context: Context,
  scope: Scope | null,
  registries: Registries,
): Promise<Result> => {
  const objectResult = await evaluateNode(expr.object, context, scope, registries);
  if (!objectResult.ok) {
    return objectResult;
  }

  const indexResult = await evaluateNode(expr.index, context, scope, registries);
  if (!indexResult.ok) {
    return indexResult;
  }

  if (objectResult.value.type === "null") {
    return success(NULL_VALUE);
  }

  const items = (objectResult.value as ArrayValue).value.items;
  const index = (indexResult.value as NumberValue).value;
  const item = items[index];
  return success(item ?? NULL_VALUE);
};

const evaluateOperator = async (
  expr: OperatorNode,
  context: Context,
  scope: Scope | null,
  registries: Registries,
): Promise<Result> => {
  if (expr.operator === "and") {
    return evaluateAnd(expr, context, scope, registries);
  }
  if (expr.operator === "or") {
    return evaluateOr(expr, context, scope, registries);
  }
  if (expr.operator === "not") {
    return evaluateNot(expr, context, scope, registries);
  }

  const operandValues: Value[] = [];
  for (const operand of expr.operands) {
    const result = await evaluateNode(operand, context, scope, registries);
    if (!result.ok) {
      return result;
    }
    operandValues.push(result.value);
  }

  const operandTypes = operandValues.map((v) => v.type);
  const definition = registries.operators.resolve(expr.operator, operandTypes)!;

  try {
    return success(definition.implementation.execute(operandValues));
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return failure("runtime", message, expr);
  }
};

const evaluateAnd = async (
  expr: OperatorNode,
  context: Context,
  scope: Scope | null,
  registries: Registries,
): Promise<Result> => {
  const leftResult = await evaluateNode(expr.operands[0]!, context, scope, registries);
  if (!leftResult.ok) {
    return leftResult;
  }

  const left = leftResult.value;
  if (left.type === "null" || (left.type === "boolean" && left.value === false)) {
    return success(FALSE_VALUE);
  }

  const rightResult = await evaluateNode(expr.operands[1]!, context, scope, registries);
  if (!rightResult.ok) {
    return rightResult;
  }

  return success(rightResult.value);
};

const evaluateOr = async (
  expr: OperatorNode,
  context: Context,
  scope: Scope | null,
  registries: Registries,
): Promise<Result> => {
  const leftResult = await evaluateNode(expr.operands[0]!, context, scope, registries);
  if (!leftResult.ok) {
    return leftResult;
  }

  const left = leftResult.value;
  if (left.type === "boolean" && left.value === true) {
    return success(TRUE_VALUE);
  }

  const rightResult = await evaluateNode(expr.operands[1]!, context, scope, registries);
  if (!rightResult.ok) {
    return rightResult;
  }

  return success(rightResult.value);
};

const evaluateNot = async (
  expr: OperatorNode,
  context: Context,
  scope: Scope | null,
  registries: Registries,
): Promise<Result> => {
  const operandResult = await evaluateNode(expr.operands[0]!, context, scope, registries);
  if (!operandResult.ok) {
    return operandResult;
  }

  const operand = operandResult.value;
  if (operand.type === "null") {
    return success(TRUE_VALUE);
  }

  return success(operand.value ? FALSE_VALUE : TRUE_VALUE);
};

const evaluateFunction = async (
  expr: FunctionNode,
  context: Context,
  scope: Scope | null,
  registries: Registries,
): Promise<Result> => {
  const definition = registries.functions.resolve(expr.name)!;

  const evaluatedArgs: Value[] = [];
  for (const param of expr.parameters) {
    if (param.type === "lambda") {
      evaluatedArgs.push(NULL_VALUE);
    } else {
      const result = await evaluateNode(param, context, scope, registries);
      if (!result.ok) {
        return result;
      }
      evaluatedArgs.push(result.value);
    }
  }

  const callContext: FunctionCallContext = {
    evaluate: async (subExpr: Expression) => {
      const result = await evaluateNode(subExpr, context, scope, registries);
      if (!result.ok) {
        throw new EvaluationBridgeError(result);
      }
      return result.value;
    },
    evaluateWithScope: async (subExpr: Expression, scopeBindings: Record<string, Value>) => {
      const newScope = createScope(scopeBindings, scope);
      const result = await evaluateNode(subExpr, context, newScope, registries);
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
};

const evaluateConversion = async (
  expr: ConversionNode,
  context: Context,
  scope: Scope | null,
  registries: Registries,
): Promise<Result> => {
  const definition = registries.conversions.resolveByName(expr.name)!;

  const sourceResult = await evaluateNode(expr.source, context, scope, registries);
  if (!sourceResult.ok) {
    return sourceResult;
  }

  try {
    return success(definition.implementation.execute(sourceResult.value));
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return failure("runtime", message, expr);
  }
};

// ---- Bridge Error ----

class EvaluationBridgeError extends Error {
  readonly result: Result;

  constructor(result: Result) {
    super("Evaluation failure propagated through function call");
    this.result = result;
  }
}
