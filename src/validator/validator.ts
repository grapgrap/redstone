import type { Expression, Operator } from "../ast";
import type { ContextSchema } from "../schema";
import type { TypeRegistry, OperatorRegistry, FunctionRegistry } from "../registry";
import type { Diagnostic } from "./diagnostic";
import { infer } from "./infer";

// ─── 항수 매핑 ─────────────────────────────────

const UNARY_OPERATORS: Set<string> = new Set(["not"]);

const expectedArity = (operator: Operator): number => (UNARY_OPERATORS.has(operator) ? 1 : 2);

// ─── 구조 검증 ─────────────────────────────────

const validateStructure = (
  expression: Expression,
  functions: FunctionRegistry,
  diagnostics: Diagnostic[],
): void => {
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
    return;
  }

  if (expression.type === "identifier") {
    if (!expression.name || typeof expression.name !== "string") {
      diagnostics.push({
        category: "structure",
        message: "identifier의 name이 비어 있습니다",
        node: expression,
      });
    }
    return;
  }

  if (expression.type === "access") {
    validateStructure(expression.object, functions, diagnostics);
    if (!expression.property || typeof expression.property !== "string") {
      diagnostics.push({
        category: "structure",
        message: "access의 property가 비어 있습니다",
        node: expression,
      });
    }
    return;
  }

  if (expression.type === "index") {
    validateStructure(expression.object, functions, diagnostics);
    validateStructure(expression.index, functions, diagnostics);
    return;
  }

  if (expression.type === "operator") {
    const expected = expectedArity(expression.operator);
    if (expression.operands.length !== expected) {
      diagnostics.push({
        category: "structure",
        message: `"${expression.operator}" 연산자는 피연산자 ${expected}개가 필요하지만 ${expression.operands.length}개입니다`,
        node: expression,
      });
    }
    for (const operand of expression.operands) {
      validateStructure(operand, functions, diagnostics);
    }
    return;
  }

  if (expression.type === "function") {
    const definition = functions.lookup(expression.name);
    if (!definition) {
      diagnostics.push({
        category: "reference",
        message: `"${expression.name}" 함수가 등록되지 않았습니다`,
        node: expression,
      });
    } else if (expression.params.length !== definition.signature.parameters.length) {
      diagnostics.push({
        category: "structure",
        message: `"${expression.name}" 함수는 인자 ${definition.signature.parameters.length}개가 필요하지만 ${expression.params.length}개입니다`,
        node: expression,
      });
    }
    for (const param of expression.params) {
      validateStructure(param, functions, diagnostics);
    }
    return;
  }

  if (expression.type === "lambda") {
    if (!expression.params.length) {
      diagnostics.push({
        category: "structure",
        message: "lambda의 params가 비어 있습니다",
        node: expression,
      });
    }
    validateStructure(expression.body, functions, diagnostics);
    return;
  }

  diagnostics.push({
    category: "structure",
    message: `알 수 없는 노드 타입: "${(expression as { type: string }).type}"`,
    node: expression,
  });
};

// ─── validate ──────────────────────────────────

export const validate = (
  expression: Expression,
  schema: ContextSchema,
  types: TypeRegistry,
  operators: OperatorRegistry,
  functions: FunctionRegistry,
): Diagnostic[] => {
  const diagnostics: Diagnostic[] = [];

  validateStructure(expression, functions, diagnostics);
  infer(expression, schema, types, operators, functions, diagnostics);

  return diagnostics;
};
