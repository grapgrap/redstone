import type { Expression, LambdaNode } from "../ast/model";
import { isScalarLiteral, UNARY_OPERATORS } from "../ast/guards";
import { isTruthy, isBooleanOrNull } from "../operator/logical";
import { deepEqual } from "../operator/equalable";
import { NULL_VALUE, TRUE_VALUE, FALSE_VALUE } from "../type-system/constants";
import type { Value } from "../type-system/model";
import type { TypeRegistry } from "../type-system/model";
import type { OperatorRegistry } from "../operator/model";
import type { FunctionRegistry } from "../function/model";
import type { ConversionRegistry } from "../conversion/model";
import type { Registries } from "../registries";
import type { Result } from "./model";
import { success, failure } from "./model";
import type { Context } from "../context/model";

type Eval = (expr: Expression, ctx: Context) => Result<Value>;

const SHORT_CIRCUIT_OPERATORS: ReadonlySet<string> = new Set(["and", "or"]);

const SUCCESS_NULL = success(NULL_VALUE);

// ─── access ───────────────────────────────────

const evalAccess = (
  expr: Expression & { type: "access" },
  ctx: Context,
  eval_: Eval,
  types: TypeRegistry,
): Result<Value> => {
  const objectResult = eval_(expr.object, ctx);
  if (!objectResult.ok) return objectResult;

  const object = objectResult.value;
  if (object.type === "null") return SUCCESS_NULL;

  if (object.type === "object") {
    return success(object.properties[expr.property] ?? NULL_VALUE);
  }

  const typeDef = types.lookup(object.type);
  if (
    typeDef?.fields?.[expr.property] &&
    "value" in object &&
    typeof object.value === "object" &&
    object.value !== null
  ) {
    const raw = (object.value as Record<string, unknown>)[expr.property];
    if (typeof raw === "string") return success({ type: "string", value: raw });
    if (typeof raw === "number") return success({ type: "number", value: raw });
    if (typeof raw === "boolean") return success({ type: "boolean", value: raw });
  }

  return SUCCESS_NULL;
};

// ─── index ────────────────────────────────────

const evalIndex = (
  expr: Expression & { type: "index" },
  ctx: Context,
  eval_: Eval,
): Result<Value> => {
  const objectResult = eval_(expr.object, ctx);
  if (!objectResult.ok) return objectResult;

  const object = objectResult.value;
  if (object.type === "null") return SUCCESS_NULL;

  if (object.type !== "array") {
    return failure({
      category: "type",
      message: "인덱스 접근은 배열에서만 가능합니다",
      node: expr,
    });
  }

  const indexResult = eval_(expr.index, ctx);
  if (!indexResult.ok) return indexResult;

  const index = indexResult.value;
  if (index.type !== "number") {
    return failure({ category: "type", message: "인덱스는 숫자여야 합니다", node: expr });
  }
  if (!Number.isInteger(index.value)) {
    return failure({ category: "type", message: "인덱스는 정수여야 합니다", node: expr });
  }

  return success(object.items[index.value] ?? NULL_VALUE);
};

// ─── operator ─────────────────────────────────

const evalOperator = (
  expr: Expression & { type: "operator" },
  ctx: Context,
  eval_: Eval,
  operators: OperatorRegistry,
): Result<Value> => {
  const { operator, operands } = expr;

  // unary (not)
  if (UNARY_OPERATORS.has(operator)) {
    const operandResult = eval_(operands[0]!, ctx);
    if (!operandResult.ok) return operandResult;

    const operand = operandResult.value;
    if (!isBooleanOrNull(operand)) {
      return failure({
        category: "type",
        message: `"${operator}" 연산자는 boolean 또는 null만 허용합니다`,
        node: expr,
      });
    }

    const definition = operators.lookup(operator, [operand.type]);
    if (!definition) {
      return failure({
        category: "type",
        message: `"${operator}" 연산자는 ${operand.type} 타입을 지원하지 않습니다`,
        node: expr,
      });
    }

    return definition.execute(operator, [operand]);
  }

  // contains (sugar)
  if (operator === "contains") {
    const leftResult = eval_(operands[0]!, ctx);
    if (!leftResult.ok) return leftResult;
    const rightResult = eval_(operands[1]!, ctx);
    if (!rightResult.ok) return rightResult;

    const left = leftResult.value;
    const right = rightResult.value;

    if (left.type === "string" && right.type === "string") {
      return success({ type: "boolean" as const, value: left.value.includes(right.value) });
    }
    if (left.type === "array") {
      const found = left.items.some((item) => deepEqual(item, right));
      return success({ type: "boolean" as const, value: found });
    }

    return failure({
      category: "type",
      message: `"contains" 연산자는 string 또는 array에서만 사용할 수 있습니다`,
      node: expr,
    });
  }

  // short-circuit (and, or)
  if (SHORT_CIRCUIT_OPERATORS.has(operator)) {
    const leftResult = eval_(operands[0]!, ctx);
    if (!leftResult.ok) return leftResult;

    const left = leftResult.value;
    if (!isBooleanOrNull(left)) {
      return failure({
        category: "type",
        message: `"${operator}" 연산자는 boolean 또는 null만 허용합니다`,
        node: expr,
      });
    }

    if (operator === "and" && !isTruthy(left)) return success(FALSE_VALUE);
    if (operator === "or" && isTruthy(left)) return success(TRUE_VALUE);

    const rightResult = eval_(operands[1]!, ctx);
    if (!rightResult.ok) return rightResult;

    const right = rightResult.value;
    if (!isBooleanOrNull(right)) {
      return failure({
        category: "type",
        message: `"${operator}" 연산자는 boolean 또는 null만 허용합니다`,
        node: expr,
      });
    }

    const definition = operators.lookup(operator, [left.type, right.type]);
    if (!definition) {
      return failure({
        category: "type",
        message: `"${operator}" 연산자는 [${left.type}, ${right.type}] 조합을 지원하지 않습니다`,
        node: expr,
      });
    }

    return definition.execute(operator, [left, right]);
  }

  // binary (default)
  const leftResult = eval_(operands[0]!, ctx);
  if (!leftResult.ok) return leftResult;

  const rightResult = eval_(operands[1]!, ctx);
  if (!rightResult.ok) return rightResult;

  const definition = operators.lookup(operator, [leftResult.value.type, rightResult.value.type]);
  if (!definition) {
    return failure({
      category: "type",
      message: `"${operator}" 연산자는 [${leftResult.value.type}, ${rightResult.value.type}] 조합을 지원하지 않습니다`,
      node: expr,
    });
  }

  return definition.execute(operator, [leftResult.value, rightResult.value]);
};

// ─── function ─────────────────────────────────

const evalFunction = (
  expr: Expression & { type: "function" },
  ctx: Context,
  eval_: Eval,
  functions: FunctionRegistry,
): Result<Value> => {
  const definition = functions.lookup(expr.name);
  if (!definition) {
    return failure({
      category: "reference",
      message: `"${expr.name}" 함수가 등록되지 않았습니다`,
      node: expr,
    });
  }

  const evaluatedParams: (Value | LambdaNode)[] = [];
  let hasLambda = false;

  for (const param of expr.params) {
    if (param.type === "lambda") {
      evaluatedParams.push(param);
      hasLambda = true;
    } else {
      const result = eval_(param, ctx);
      if (!result.ok) return result;
      evaluatedParams.push(result.value);
    }
  }

  const evaluateLambda = hasLambda
    ? (lambda: LambdaNode, bindings: Record<string, Value>): Result<Value> =>
        eval_(lambda.body, ctx.withScope(bindings))
    : () => failure({ category: "structure", message: "lambda가 없습니다", node: expr });

  return definition.execute(evaluatedParams, evaluateLambda);
};

// ─── conversion ─────────────────────────────────

const evalConversion = (
  expr: Expression & { type: "conversion" },
  ctx: Context,
  eval_: Eval,
  conversions: ConversionRegistry,
): Result<Value> => {
  const entry = conversions.lookupByName(expr.name);
  if (!entry) {
    return failure({
      category: "reference",
      message: `"${expr.name}" 형변환이 등록되지 않았습니다`,
      node: expr,
    });
  }

  const argResult = eval_(expr.operand, ctx);
  if (!argResult.ok) return argResult;
  return entry.definition.convert(argResult.value);
};

// ─── evaluate ─────────────────────────────────

export const evaluate = (
  expression: Expression,
  context: Context,
  registries: Registries,
): Result<Value> => {
  const { types, operators, functions, conversions } = registries;

  const eval_: Eval = (expr, ctx) => {
    if (isScalarLiteral(expr)) return success(expr);
    if (expr.type === "identifier") return success(ctx.resolve(expr.name) ?? NULL_VALUE);
    if (expr.type === "access") return evalAccess(expr, ctx, eval_, types);
    if (expr.type === "index") return evalIndex(expr, ctx, eval_);
    if (expr.type === "operator") return evalOperator(expr, ctx, eval_, operators);
    if (expr.type === "function") return evalFunction(expr, ctx, eval_, functions);
    if (expr.type === "conversion") return evalConversion(expr, ctx, eval_, conversions);

    if (expr.type === "lambda") {
      return failure({
        category: "structure",
        message: "lambda는 함수 인자로만 사용할 수 있습니다",
        node: expr,
      });
    }

    return failure({ category: "structure", message: "알 수 없는 노드 타입", node: expr });
  };

  return eval_(expression, context);
};
