import type { Expression } from "../ast/model";
import { isScalarLiteral, expectedArity } from "../ast/guards";
import type { ContextSchema } from "../schema/model";
import type { Registries } from "../registries";
import type { Diagnostic } from "./model";
import { infer } from "./infer";

// ─── 구조 검증 ─────────────────────────────────

const validateStructure = (
  expression: Expression,
  registries: Registries,
  diagnostics: Diagnostic[],
): void => {
  const { functions, conversions } = registries;

  const walk = (expr: Expression): void => {
    if (isScalarLiteral(expr)) return;

    if (expr.type === "identifier") {
      if (!expr.name || typeof expr.name !== "string") {
        diagnostics.push({
          category: "structure",
          message: "identifier의 name이 비어 있습니다",
          node: expr,
        });
      }
      return;
    }

    if (expr.type === "access") {
      walk(expr.object);
      if (!expr.property || typeof expr.property !== "string") {
        diagnostics.push({
          category: "structure",
          message: "access의 property가 비어 있습니다",
          node: expr,
        });
      }
      return;
    }

    if (expr.type === "index") {
      walk(expr.object);
      walk(expr.index);
      return;
    }

    if (expr.type === "operator") {
      const expected = expectedArity(expr.operator);
      if (expr.operands.length !== expected) {
        diagnostics.push({
          category: "structure",
          message: `"${expr.operator}" 연산자는 피연산자 ${expected}개가 필요하지만 ${expr.operands.length}개입니다`,
          node: expr,
        });
      }
      for (const operand of expr.operands) {
        walk(operand);
      }
      return;
    }

    if (expr.type === "function") {
      const conversionEntry = conversions.lookupByName(expr.name);
      if (conversionEntry) {
        if (expr.params.length !== 1) {
          diagnostics.push({
            category: "structure",
            message: `"${expr.name}" 형변환은 인자 1개가 필요하지만 ${expr.params.length}개입니다`,
            node: expr,
          });
        }
        for (const param of expr.params) {
          walk(param);
        }
        return;
      }

      const definition = functions.lookup(expr.name);
      if (!definition) {
        diagnostics.push({
          category: "reference",
          message: `"${expr.name}" 함수가 등록되지 않았습니다`,
          node: expr,
        });
      } else if (expr.params.length !== definition.signature.parameters.length) {
        diagnostics.push({
          category: "structure",
          message: `"${expr.name}" 함수는 인자 ${definition.signature.parameters.length}개가 필요하지만 ${expr.params.length}개입니다`,
          node: expr,
        });
      }
      for (const param of expr.params) {
        walk(param);
      }
      return;
    }

    if (expr.type === "lambda") {
      if (!expr.params.length) {
        diagnostics.push({
          category: "structure",
          message: "lambda의 params가 비어 있습니다",
          node: expr,
        });
      }
      walk(expr.body);
      return;
    }

    diagnostics.push({
      category: "structure",
      message: `알 수 없는 노드 타입: "${(expr as { type: string }).type}"`,
      node: expr,
    });
  };

  walk(expression);
};

// ─── validate ──────────────────────────────────

export const validate = (
  expression: Expression,
  schema: ContextSchema,
  registries: Registries,
): Diagnostic[] => {
  const diagnostics: Diagnostic[] = [];
  validateStructure(expression, registries, diagnostics);
  infer(expression, schema, registries, diagnostics);
  return diagnostics;
};
