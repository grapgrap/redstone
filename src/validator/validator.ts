import type { Expression } from "../ast/model";
import { isScalarLiteral, expectedArity } from "../ast/guards";
import type { ContextSchema } from "../schema/model";
import type { TypeRegistry } from "../type-system/model";
import type { OperatorRegistry } from "../operator/model";
import type { FunctionRegistry } from "../function/model";
import type { ConversionRegistry } from "../conversion/model";
import type { Diagnostic } from "./model";
import { infer } from "./infer";

// ─── 구조 검증 ─────────────────────────────────

const validateStructure = (
  expression: Expression,
  functions: FunctionRegistry,
  conversions: ConversionRegistry,
  diagnostics: Diagnostic[],
): void => {
  if (isScalarLiteral(expression)) return;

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
    validateStructure(expression.object, functions, conversions, diagnostics);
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
    validateStructure(expression.object, functions, conversions, diagnostics);
    validateStructure(expression.index, functions, conversions, diagnostics);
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
      validateStructure(operand, functions, conversions, diagnostics);
    }
    return;
  }

  if (expression.type === "function") {
    // 명시적 형변환 확인
    const conversionEntry = conversions.lookupByName(expression.name);
    if (conversionEntry) {
      if (expression.params.length !== 1) {
        diagnostics.push({
          category: "structure",
          message: `"${expression.name}" 형변환은 인자 1개가 필요하지만 ${expression.params.length}개입니다`,
          node: expression,
        });
      }
      for (const param of expression.params) {
        validateStructure(param, functions, conversions, diagnostics);
      }
      return;
    }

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
      validateStructure(param, functions, conversions, diagnostics);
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
    validateStructure(expression.body, functions, conversions, diagnostics);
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
  conversions: ConversionRegistry,
): Diagnostic[] => {
  const diagnostics: Diagnostic[] = [];
  validateStructure(expression, functions, conversions, diagnostics);
  infer(expression, schema, types, operators, functions, conversions, diagnostics);
  return diagnostics;
};
