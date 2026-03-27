import type { Expression, Operator } from "../ast";
import type { Value } from "../type-system/values";
import type { OperatorRegistry, FunctionRegistry } from "../registry";
import type { Result } from "../result";
import { success, failure } from "../result";
import type { Context } from "./context";

// ─── 논리 연산자 단축 평가 ─────────────────────

const SHORT_CIRCUIT_OPERATORS: Set<string> = new Set(["and", "or"]);
const UNARY_OPERATORS: Set<string> = new Set(["not"]);

const isTruthy = (value: Value): boolean => {
  if (value.type === "boolean") return value.value;
  if (value.type === "null") return false;
  return false;
};

const isBooleanOrNull = (value: Value): boolean =>
  value.type === "boolean" || value.type === "null";

// ─── 구조체 필드 접근 ──────────────────────────

const accessStructField = (value: Value, property: string): Value | undefined => {
  if (value.type === "currency") {
    if (property === "amount") return { type: "number", value: value.value.amount };
    if (property === "code") return { type: "string", value: value.value.code };
  }
  if (value.type === "date") {
    if (property === "date") return { type: "string", value: value.value.date };
    if (property === "timezone") return { type: "string", value: value.value.timezone };
  }
  if (value.type === "time") {
    if (property === "time") return { type: "string", value: value.value.time };
    if (property === "timezone") return { type: "string", value: value.value.timezone };
  }
  return undefined;
};

// ─── evaluate ──────────────────────────────────

export const evaluate = (
  expression: Expression,
  context: Context,
  operators: OperatorRegistry,
  functions: FunctionRegistry,
): Result<Value> => {
  // 리터럴
  if (
    expression.type === "string" ||
    expression.type === "number" ||
    expression.type === "boolean" ||
    expression.type === "null" ||
    expression.type === "datetime" ||
    expression.type === "date" ||
    expression.type === "time" ||
    expression.type === "currency"
  ) {
    return success(expression);
  }

  // identifier
  if (expression.type === "identifier") {
    const value = context.resolve(expression.name);
    return success(value ?? { type: "null" });
  }

  // access
  if (expression.type === "access") {
    const objectResult = evaluate(expression.object, context, operators, functions);
    if (!objectResult.ok) return objectResult;

    const object = objectResult.value;

    // null 전파
    if (object.type === "null") return success({ type: "null" });

    // object 속성 접근
    if (object.type === "object") {
      const value = object.properties[expression.property];
      return success(value ?? { type: "null" });
    }

    // 구조체 필드 접근
    const fieldValue = accessStructField(object, expression.property);
    if (fieldValue) return success(fieldValue);

    return success({ type: "null" });
  }

  // index
  if (expression.type === "index") {
    const objectResult = evaluate(expression.object, context, operators, functions);
    if (!objectResult.ok) return objectResult;

    const object = objectResult.value;
    if (object.type === "null") return success({ type: "null" });

    if (object.type !== "array") {
      return failure({
        category: "type",
        message: "인덱스 접근은 배열에서만 가능합니다",
        node: expression,
      });
    }

    const indexResult = evaluate(expression.index, context, operators, functions);
    if (!indexResult.ok) return indexResult;

    const index = indexResult.value;
    if (index.type !== "number") {
      return failure({ category: "type", message: "인덱스는 숫자여야 합니다", node: expression });
    }

    const item = object.items[index.value];
    return success(item ?? { type: "null" });
  }

  // operator
  if (expression.type === "operator") {
    const { operator, operands } = expression;

    // 단항 연산자
    if (UNARY_OPERATORS.has(operator)) {
      const operandResult = evaluate(operands[0]!, context, operators, functions);
      if (!operandResult.ok) return operandResult;

      const operand = operandResult.value;
      if (!isBooleanOrNull(operand)) {
        return failure({
          category: "type",
          message: `"${operator}" 연산자는 boolean 또는 null만 허용합니다`,
          node: expression,
        });
      }

      const definition = operators.lookup(operator, [operand.type]);
      if (!definition) {
        return failure({
          category: "type",
          message: `"${operator}" 연산자는 ${operand.type} 타입을 지원하지 않습니다`,
          node: expression,
        });
      }

      return definition.execute(operator, [operand]);
    }

    // 논리 연산자 단축 평가
    if (SHORT_CIRCUIT_OPERATORS.has(operator)) {
      const leftResult = evaluate(operands[0]!, context, operators, functions);
      if (!leftResult.ok) return leftResult;

      const left = leftResult.value;
      if (!isBooleanOrNull(left)) {
        return failure({
          category: "type",
          message: `"${operator}" 연산자는 boolean 또는 null만 허용합니다`,
          node: expression,
        });
      }

      // 단축 평가
      if (operator === "and" && !isTruthy(left)) return success({ type: "boolean", value: false });
      if (operator === "or" && isTruthy(left)) return success({ type: "boolean", value: true });

      const rightResult = evaluate(operands[1]!, context, operators, functions);
      if (!rightResult.ok) return rightResult;

      const right = rightResult.value;
      if (!isBooleanOrNull(right)) {
        return failure({
          category: "type",
          message: `"${operator}" 연산자는 boolean 또는 null만 허용합니다`,
          node: expression,
        });
      }

      const definition = operators.lookup(operator as Operator, [left.type, right.type]);
      if (!definition) {
        return failure({
          category: "type",
          message: `"${operator}" 연산자는 [${left.type}, ${right.type}] 조합을 지원하지 않습니다`,
          node: expression,
        });
      }

      return definition.execute(operator as Operator, [left, right]);
    }

    // 일반 이항 연산자
    const leftResult = evaluate(operands[0]!, context, operators, functions);
    if (!leftResult.ok) return leftResult;

    const rightResult = evaluate(operands[1]!, context, operators, functions);
    if (!rightResult.ok) return rightResult;

    const left = leftResult.value;
    const right = rightResult.value;

    const definition = operators.lookup(operator, [left.type, right.type]);
    if (!definition) {
      return failure({
        category: "type",
        message: `"${operator}" 연산자는 [${left.type}, ${right.type}] 조합을 지원하지 않습니다`,
        node: expression,
      });
    }

    return definition.execute(operator, [left, right]);
  }

  // function
  if (expression.type === "function") {
    const definition = functions.lookup(expression.name);
    if (!definition) {
      return failure({
        category: "reference",
        message: `"${expression.name}" 함수가 등록되지 않았습니다`,
        node: expression,
      });
    }

    // 인자 평가: lambda는 그대로, 나머지는 평가
    const evaluatedParams: (Value | import("../ast").LambdaNode)[] = [];
    for (const param of expression.params) {
      if (param.type === "lambda") {
        evaluatedParams.push(param);
      } else {
        const result = evaluate(param, context, operators, functions);
        if (!result.ok) return result;
        evaluatedParams.push(result.value);
      }
    }

    const evaluateLambda = (
      lambda: import("../ast").LambdaNode,
      bindings: Record<string, Value>,
    ): Result<Value> => {
      const childContext = context.withScope(bindings);
      return evaluate(lambda.body, childContext, operators, functions);
    };

    return definition.execute(evaluatedParams, evaluateLambda);
  }

  // lambda 단독 평가 불가
  if (expression.type === "lambda") {
    return failure({
      category: "structure",
      message: "lambda는 함수 인자로만 사용할 수 있습니다",
      node: expression,
    });
  }

  return failure({ category: "structure", message: `알 수 없는 노드 타입`, node: expression });
};
