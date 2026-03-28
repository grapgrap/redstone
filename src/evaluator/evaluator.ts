import type { Expression, LambdaNode } from "../ast/model";
import { isScalarLiteral, UNARY_OPERATORS } from "../ast/guards";
import { isTruthy, isBooleanOrNull } from "../operator/logical";
import { deepEqual } from "../operator/equalable";
import { NULL_VALUE, TRUE_VALUE, FALSE_VALUE } from "../type-system/constants";
import type { Value } from "../type-system/model";
import type { Registries } from "../registries";
import type { Result } from "./model";
import { success, failure } from "./model";
import type { Context } from "../context/model";

const SHORT_CIRCUIT_OPERATORS: ReadonlySet<string> = new Set(["and", "or"]);
const CONTAINS_OPERATOR = "contains";

const SUCCESS_NULL = success(NULL_VALUE);

// ─── evaluate ──────────────────────────────────

export const evaluate = (
  expression: Expression,
  context: Context,
  registries: Registries,
): Result<Value> => {
  const { types, operators, functions, conversions } = registries;

  const eval_ = (expr: Expression, ctx: Context): Result<Value> => {
    if (isScalarLiteral(expr)) {
      return success(expr);
    }

    if (expr.type === "identifier") {
      return success(ctx.resolve(expr.name) ?? NULL_VALUE);
    }

    if (expr.type === "access") {
      return evalAccess(expr, ctx);
    }

    if (expr.type === "index") {
      return evalIndex(expr, ctx);
    }

    if (expr.type === "operator") {
      return evalOperator(expr, ctx);
    }

    if (expr.type === "function") {
      const conversionEntry = conversions.lookupByName(expr.name);
      if (conversionEntry) {
        const argResult = eval_(expr.params[0]!, ctx);
        if (!argResult.ok) return argResult;
        return conversionEntry.definition.convert(argResult.value);
      }
      return evalFunction(expr, ctx);
    }

    if (expr.type === "lambda") {
      return failure({
        category: "structure",
        message: "lambda는 함수 인자로만 사용할 수 있습니다",
        node: expr,
      });
    }

    return failure({ category: "structure", message: "알 수 없는 노드 타입", node: expr });
  };

  // ─── access ───────────────────────────────────

  const evalAccess = (expr: Expression & { type: "access" }, ctx: Context): Result<Value> => {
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

  const evalIndex = (expr: Expression & { type: "index" }, ctx: Context): Result<Value> => {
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

  const evalOperator = (expr: Expression & { type: "operator" }, ctx: Context): Result<Value> => {
    const { operator, operands } = expr;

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

    if (operator === CONTAINS_OPERATOR) {
      return evalContains(expr, ctx);
    }

    if (SHORT_CIRCUIT_OPERATORS.has(operator)) {
      return evalShortCircuit(expr, ctx);
    }

    return evalBinary(expr, ctx);
  };

  // ─── contains ─────────────────────────────────

  const evalContains = (expr: Expression & { type: "operator" }, ctx: Context): Result<Value> => {
    const leftResult = eval_(expr.operands[0]!, ctx);
    if (!leftResult.ok) return leftResult;
    const rightResult = eval_(expr.operands[1]!, ctx);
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
  };

  // ─── short-circuit ────────────────────────────

  const evalShortCircuit = (
    expr: Expression & { type: "operator" },
    ctx: Context,
  ): Result<Value> => {
    const { operator } = expr;

    const leftResult = eval_(expr.operands[0]!, ctx);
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

    const rightResult = eval_(expr.operands[1]!, ctx);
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
  };

  // ─── binary ───────────────────────────────────

  const evalBinary = (expr: Expression & { type: "operator" }, ctx: Context): Result<Value> => {
    const leftResult = eval_(expr.operands[0]!, ctx);
    if (!leftResult.ok) return leftResult;

    const rightResult = eval_(expr.operands[1]!, ctx);
    if (!rightResult.ok) return rightResult;

    const definition = operators.lookup(expr.operator, [
      leftResult.value.type,
      rightResult.value.type,
    ]);
    if (!definition) {
      return failure({
        category: "type",
        message: `"${expr.operator}" 연산자는 [${leftResult.value.type}, ${rightResult.value.type}] 조합을 지원하지 않습니다`,
        node: expr,
      });
    }

    return definition.execute(expr.operator, [leftResult.value, rightResult.value]);
  };

  // ─── function ─────────────────────────────────

  const evalFunction = (expr: Expression & { type: "function" }, ctx: Context): Result<Value> => {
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

  return eval_(expression, context);
};
