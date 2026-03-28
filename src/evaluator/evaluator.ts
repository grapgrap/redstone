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
import type { Result } from "./model";
import { success, failure } from "./model";
import type { Context } from "../context/model";

const SHORT_CIRCUIT_OPERATORS: ReadonlySet<string> = new Set(["and", "or"]);
const CONTAINS_OPERATOR = "contains";

const SUCCESS_NULL = success(NULL_VALUE);

// ─── 구조체 필드 접근 ──────────────────────────

const accessField = (value: Value, property: string, types: TypeRegistry): Value | undefined => {
  const typeDef = types.lookup(value.type);
  if (!typeDef?.fields?.[property]) return undefined;

  if ("value" in value && typeof value.value === "object" && value.value !== null) {
    const raw = (value.value as Record<string, unknown>)[property];
    if (typeof raw === "string") return { type: "string", value: raw };
    if (typeof raw === "number") return { type: "number", value: raw };
    if (typeof raw === "boolean") return { type: "boolean", value: raw };
  }

  return undefined;
};

// ─── evaluate ──────────────────────────────────

export const evaluate = (
  expression: Expression,
  context: Context,
  types: TypeRegistry,
  operators: OperatorRegistry,
  functions: FunctionRegistry,
  conversions: ConversionRegistry,
): Result<Value> => {
  if (isScalarLiteral(expression)) {
    return success(expression);
  }

  if (expression.type === "identifier") {
    return success(context.resolve(expression.name) ?? NULL_VALUE);
  }

  if (expression.type === "access") {
    const objectResult = evaluate(
      expression.object,
      context,
      types,
      operators,
      functions,
      conversions,
    );
    if (!objectResult.ok) return objectResult;

    const object = objectResult.value;
    if (object.type === "null") return SUCCESS_NULL;

    if (object.type === "object") {
      return success(object.properties[expression.property] ?? NULL_VALUE);
    }

    const fieldValue = accessField(object, expression.property, types);
    if (fieldValue) return success(fieldValue);

    return SUCCESS_NULL;
  }

  if (expression.type === "index") {
    const objectResult = evaluate(
      expression.object,
      context,
      types,
      operators,
      functions,
      conversions,
    );
    if (!objectResult.ok) return objectResult;

    const object = objectResult.value;
    if (object.type === "null") return SUCCESS_NULL;

    if (object.type !== "array") {
      return failure({
        category: "type",
        message: "인덱스 접근은 배열에서만 가능합니다",
        node: expression,
      });
    }

    const indexResult = evaluate(
      expression.index,
      context,
      types,
      operators,
      functions,
      conversions,
    );
    if (!indexResult.ok) return indexResult;

    const index = indexResult.value;
    if (index.type !== "number") {
      return failure({ category: "type", message: "인덱스는 숫자여야 합니다", node: expression });
    }
    if (!Number.isInteger(index.value)) {
      return failure({ category: "type", message: "인덱스는 정수여야 합니다", node: expression });
    }

    return success(object.items[index.value] ?? NULL_VALUE);
  }

  if (expression.type === "operator") {
    return evaluateOperator(expression, context, types, operators, functions, conversions);
  }

  if (expression.type === "function") {
    // 명시적 형변환 조회
    const conversionEntry = conversions.lookupByName(expression.name);
    if (conversionEntry) {
      const argResult = evaluate(
        expression.params[0]!,
        context,
        types,
        operators,
        functions,
        conversions,
      );
      if (!argResult.ok) return argResult;
      return conversionEntry.definition.convert(argResult.value);
    }

    return evaluateFunction(expression, context, types, operators, functions, conversions);
  }

  if (expression.type === "lambda") {
    return failure({
      category: "structure",
      message: "lambda는 함수 인자로만 사용할 수 있습니다",
      node: expression,
    });
  }

  return failure({ category: "structure", message: "알 수 없는 노드 타입", node: expression });
};

// ─── 연산자 평가 ───────────────────────────────

const evaluateOperator = (
  expression: Expression & { type: "operator" },
  context: Context,
  types: TypeRegistry,
  operators: OperatorRegistry,
  functions: FunctionRegistry,
  conversions: ConversionRegistry,
): Result<Value> => {
  const { operator, operands } = expression;

  if (UNARY_OPERATORS.has(operator)) {
    const operandResult = evaluate(operands[0]!, context, types, operators, functions, conversions);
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

  if (operator === CONTAINS_OPERATOR) {
    const leftResult = evaluate(operands[0]!, context, types, operators, functions, conversions);
    if (!leftResult.ok) return leftResult;
    const rightResult = evaluate(operands[1]!, context, types, operators, functions, conversions);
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
      node: expression,
    });
  }

  if (SHORT_CIRCUIT_OPERATORS.has(operator)) {
    const leftResult = evaluate(operands[0]!, context, types, operators, functions, conversions);
    if (!leftResult.ok) return leftResult;

    const left = leftResult.value;
    if (!isBooleanOrNull(left)) {
      return failure({
        category: "type",
        message: `"${operator}" 연산자는 boolean 또는 null만 허용합니다`,
        node: expression,
      });
    }

    if (operator === "and" && !isTruthy(left)) return success(FALSE_VALUE);
    if (operator === "or" && isTruthy(left)) return success(TRUE_VALUE);

    const rightResult = evaluate(operands[1]!, context, types, operators, functions, conversions);
    if (!rightResult.ok) return rightResult;

    const right = rightResult.value;
    if (!isBooleanOrNull(right)) {
      return failure({
        category: "type",
        message: `"${operator}" 연산자는 boolean 또는 null만 허용합니다`,
        node: expression,
      });
    }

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

  const leftResult = evaluate(operands[0]!, context, types, operators, functions, conversions);
  if (!leftResult.ok) return leftResult;

  const rightResult = evaluate(operands[1]!, context, types, operators, functions, conversions);
  if (!rightResult.ok) return rightResult;

  const definition = operators.lookup(operator, [leftResult.value.type, rightResult.value.type]);
  if (!definition) {
    return failure({
      category: "type",
      message: `"${operator}" 연산자는 [${leftResult.value.type}, ${rightResult.value.type}] 조합을 지원하지 않습니다`,
      node: expression,
    });
  }

  return definition.execute(operator, [leftResult.value, rightResult.value]);
};

// ─── 함수 평가 ─────────────────────────────────

const evaluateFunction = (
  expression: Expression & { type: "function" },
  context: Context,
  types: TypeRegistry,
  operators: OperatorRegistry,
  functions: FunctionRegistry,
  conversions: ConversionRegistry,
): Result<Value> => {
  const definition = functions.lookup(expression.name);
  if (!definition) {
    return failure({
      category: "reference",
      message: `"${expression.name}" 함수가 등록되지 않았습니다`,
      node: expression,
    });
  }

  const evaluatedParams: (Value | LambdaNode)[] = [];
  let hasLambda = false;

  for (const param of expression.params) {
    if (param.type === "lambda") {
      evaluatedParams.push(param);
      hasLambda = true;
    } else {
      const result = evaluate(param, context, types, operators, functions, conversions);
      if (!result.ok) return result;
      evaluatedParams.push(result.value);
    }
  }

  const evaluateLambda = hasLambda
    ? (lambda: LambdaNode, bindings: Record<string, Value>): Result<Value> => {
        const childContext = context.withScope(bindings);
        return evaluate(lambda.body, childContext, types, operators, functions, conversions);
      }
    : () => failure({ category: "structure", message: "lambda가 없습니다", node: expression });

  return definition.execute(evaluatedParams, evaluateLambda);
};
