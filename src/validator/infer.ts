import type { Expression } from "../ast/model";
import { isScalarLiteral } from "../ast/guards";
import type { TypeExpression } from "../type-system/type-expression";
import { isOptional, unwrapOptional, wrapOptional } from "../type-system/type-expression";
import type { TypeRegistry } from "../type-system/model";
import type { OperatorRegistry } from "../operator/model";
import type { FunctionRegistry } from "../function/model";
import type { ConversionRegistry } from "../conversion/model";
import type { ContextSchema } from "../schema/model";
import { fieldToType, findField } from "../schema/resolve";
import type { Registries } from "../registries";
import type { Diagnostic } from "./model";

type Infer = (expr: Expression, scope?: Record<string, TypeExpression>) => TypeExpression;

// ─── 타입 변수 해소 ────────────────────────────

const resolveTypeVariable = (
  signatureType: TypeExpression,
  actualType: TypeExpression,
  typeParameters: string[],
  bindings: Map<string, TypeExpression>,
): void => {
  if (typeParameters.includes(signatureType.type)) {
    if (!bindings.has(signatureType.type)) {
      bindings.set(signatureType.type, actualType);
    }
    return;
  }

  if (signatureType.typeParameters && actualType.typeParameters) {
    for (let i = 0; i < signatureType.typeParameters.length; i++) {
      const sigParam = signatureType.typeParameters[i];
      const actParam = actualType.typeParameters[i];
      if (sigParam && actParam) {
        resolveTypeVariable(sigParam, actParam, typeParameters, bindings);
      }
    }
  }
};

const substituteBindings = (
  type: TypeExpression,
  bindings: Map<string, TypeExpression>,
): TypeExpression => {
  const bound = bindings.get(type.type);
  if (bound) return bound;

  const result: TypeExpression = { type: type.type };

  if (type.typeParameters) {
    result.typeParameters = type.typeParameters.map((t) => substituteBindings(t, bindings));
  }
  if (type.parameters) {
    result.parameters = type.parameters.map((t) => substituteBindings(t, bindings));
  }
  if (type.returns) {
    result.returns = substituteBindings(type.returns, bindings);
  }
  if (type.properties) {
    const properties: Record<string, TypeExpression> = {};
    for (const [key, value] of Object.entries(type.properties)) {
      properties[key] = substituteBindings(value, bindings);
    }
    result.properties = properties;
  }

  return result;
};

// ─── access ───────────────────────────────────

const inferAccess = (
  expr: Expression & { type: "access" },
  scope: Record<string, TypeExpression> | undefined,
  infer_: Infer,
  types: TypeRegistry,
  schema: ContextSchema,
  diagnostics: Diagnostic[],
): TypeExpression => {
  const objectType = infer_(expr.object, scope);
  const baseType = isOptional(objectType) ? unwrapOptional(objectType) : objectType;

  if (baseType.type === "object") {
    if (baseType.properties) {
      const propertyType = baseType.properties[expr.property];
      if (!propertyType) {
        diagnostics.push({
          category: "reference",
          message: `"${expr.property}" 속성이 존재하지 않습니다`,
          node: expr,
        });
        return { type: "unknown" };
      }
      return isOptional(objectType) ? wrapOptional(propertyType) : propertyType;
    }

    const objectField = findField(expr.object, schema);
    if (objectField && "properties" in objectField) {
      const propertyField = objectField.properties[expr.property];
      if (!propertyField) {
        diagnostics.push({
          category: "reference",
          message: `"${expr.property}" 속성이 존재하지 않습니다`,
          node: expr,
        });
        return { type: "unknown" };
      }
      const propertyType = fieldToType(propertyField);
      return isOptional(objectType) ? wrapOptional(propertyType) : propertyType;
    }
  }

  const typeDef = types.lookup(baseType.type);
  if (typeDef?.fields) {
    const fieldType = typeDef.fields[expr.property];
    if (!fieldType) {
      diagnostics.push({
        category: "reference",
        message: `"${baseType.type}" 타입에 "${expr.property}" 필드가 없습니다`,
        node: expr,
      });
      return { type: "unknown" };
    }
    return isOptional(objectType) ? wrapOptional(fieldType) : fieldType;
  }

  diagnostics.push({
    category: "reference",
    message: `"${baseType.type}" 타입에서 속성 접근이 불가능합니다`,
    node: expr,
  });
  return { type: "unknown" };
};

// ─── index ────────────────────────────────────

const inferIndex = (
  expr: Expression & { type: "index" },
  scope: Record<string, TypeExpression> | undefined,
  infer_: Infer,
  schema: ContextSchema,
  diagnostics: Diagnostic[],
): TypeExpression => {
  const objectType = infer_(expr.object, scope);
  const baseType = isOptional(objectType) ? unwrapOptional(objectType) : objectType;

  if (baseType.type !== "array") {
    diagnostics.push({
      category: "type",
      message: "인덱스 접근은 배열 타입에서만 가능합니다",
      node: expr,
    });
    return { type: "unknown" };
  }

  const arrayField = findField(expr.object, schema);
  if (arrayField && "items" in arrayField) {
    const itemType = fieldToType(arrayField.items);
    return isOptional(objectType) ? wrapOptional(itemType) : itemType;
  }

  return { type: "unknown" };
};

// ─── operator ─────────────────────────────────

const inferOperator = (
  expr: Expression & { type: "operator" },
  scope: Record<string, TypeExpression> | undefined,
  infer_: Infer,
  operators: OperatorRegistry,
  diagnostics: Diagnostic[],
): TypeExpression => {
  // contains (sugar)
  if (expr.operator === "contains") {
    const leftType = infer_(expr.operands[0]!, scope);
    const rightType = infer_(expr.operands[1]!, scope);

    if (isOptional(leftType)) {
      diagnostics.push({
        category: "type",
        message: "optional 타입에 직접 연산할 수 없습니다. coalesce를 사용하세요",
        node: expr,
      });
      return { type: "unknown" };
    }

    if (leftType.type === "string") {
      if (rightType.type !== "string" && rightType.type !== "unknown") {
        diagnostics.push({
          category: "type",
          message: `string contains는 string만 허용하지만 ${rightType.type}입니다`,
          node: expr,
        });
      }
      return { type: "boolean" };
    }

    if (leftType.type === "array") {
      const elementType = leftType.typeParameters?.[0];
      if (elementType && rightType.type !== elementType.type && rightType.type !== "unknown") {
        diagnostics.push({
          category: "type",
          message: `array<${elementType.type}> contains에 ${rightType.type}은 허용되지 않습니다`,
          node: expr,
        });
      }
      return { type: "boolean" };
    }

    diagnostics.push({
      category: "type",
      message: `"contains" 연산자는 string 또는 array에서만 사용할 수 있습니다`,
      node: expr,
    });
    return { type: "unknown" };
  }

  // general
  const operandTypes = expr.operands.map((operand) => infer_(operand, scope));

  for (const operandType of operandTypes) {
    if (isOptional(operandType)) {
      diagnostics.push({
        category: "type",
        message: "optional 타입에 직접 연산할 수 없습니다. coalesce를 사용하세요",
        node: expr,
      });
      return { type: "unknown" };
    }
  }

  const typeNames = operandTypes.map((t) => t.type);
  const definition = operators.lookup(expr.operator, typeNames as never);
  if (!definition) {
    diagnostics.push({
      category: "type",
      message: `"${expr.operator}" 연산자는 [${typeNames.join(", ")}] 타입 조합을 지원하지 않습니다`,
      node: expr,
    });
    return { type: "unknown" };
  }
  return definition.returnType;
};

// ─── function ─────────────────────────────────

const inferFunction = (
  expr: Expression & { type: "function" },
  scope: Record<string, TypeExpression> | undefined,
  infer_: Infer,
  functions: FunctionRegistry,
  diagnostics: Diagnostic[],
): TypeExpression => {
  const definition = functions.lookup(expr.name);
  if (!definition) {
    diagnostics.push({
      category: "reference",
      message: `"${expr.name}" 함수가 등록되지 않았습니다`,
      node: expr,
    });
    return { type: "unknown" };
  }

  const { signature } = definition;
  const bindings = new Map<string, TypeExpression>();

  for (let i = 0; i < signature.parameters.length; i++) {
    const paramExpr = expr.params[i];
    const sigType = signature.parameters[i]!;

    if (!paramExpr) continue;

    if (paramExpr.type === "lambda" && sigType.type === "lambda") {
      const lambdaParamTypes: TypeExpression[] = (sigType.parameters ?? []).map((p) =>
        substituteBindings(p, bindings),
      );

      const lambdaScope: Record<string, TypeExpression> = { ...scope };
      for (let j = 0; j < paramExpr.params.length; j++) {
        lambdaScope[paramExpr.params[j]!] = lambdaParamTypes[j] ?? { type: "unknown" };
      }

      const bodyType = infer_(paramExpr.body, lambdaScope);
      const expectedReturn = substituteBindings(sigType.returns ?? { type: "unknown" }, bindings);

      if (bodyType.type !== expectedReturn.type && expectedReturn.type !== "unknown") {
        if (signature.typeParameters.includes(expectedReturn.type)) {
          bindings.set(expectedReturn.type, bodyType);
        } else {
          diagnostics.push({
            category: "type",
            message: `lambda body의 타입이 ${expectedReturn.type}이어야 하지만 ${bodyType.type}입니다`,
            node: paramExpr,
          });
        }
      }
      continue;
    }

    const actualType = infer_(paramExpr, scope);
    resolveTypeVariable(sigType, actualType, signature.typeParameters, bindings);
  }

  return substituteBindings(signature.returns, bindings);
};

// ─── conversion ─────────────────────────────────

const inferConversion = (
  expr: Expression & { type: "conversion" },
  scope: Record<string, TypeExpression> | undefined,
  infer_: Infer,
  conversions: ConversionRegistry,
  diagnostics: Diagnostic[],
): TypeExpression => {
  const entry = conversions.lookupByName(expr.name);
  if (!entry) {
    diagnostics.push({
      category: "reference",
      message: `"${expr.name}" 형변환이 등록되지 않았습니다`,
      node: expr,
    });
    return { type: "unknown" };
  }

  const argType = infer_(expr.operand, scope);
  if (argType.type !== entry.sourceType && argType.type !== "unknown") {
    diagnostics.push({
      category: "type",
      message: `"${expr.name}" 형변환은 ${entry.sourceType} 타입을 받지만 ${argType.type}입니다`,
      node: expr,
    });
  }

  return { type: entry.definition.targetType };
};

// ─── infer ─────────────────────────────────────

export const infer = (
  expression: Expression,
  schema: ContextSchema,
  registries: Registries,
  diagnostics: Diagnostic[],
  scope?: Record<string, TypeExpression>,
): TypeExpression => {
  const { types, operators, functions, conversions } = registries;

  const infer_: Infer = (expr, currentScope) => {
    if (isScalarLiteral(expr)) return { type: expr.type };

    if (expr.type === "identifier") {
      if (currentScope && expr.name in currentScope) {
        return currentScope[expr.name]!;
      }
      const field = schema.fields[expr.name];
      if (!field) {
        diagnostics.push({
          category: "reference",
          message: `"${expr.name}"은 스키마에 정의되지 않았습니다`,
          node: expr,
        });
        return { type: "unknown" };
      }
      return fieldToType(field);
    }

    if (expr.type === "access")
      return inferAccess(expr, currentScope, infer_, types, schema, diagnostics);
    if (expr.type === "index") return inferIndex(expr, currentScope, infer_, schema, diagnostics);
    if (expr.type === "operator")
      return inferOperator(expr, currentScope, infer_, operators, diagnostics);
    if (expr.type === "function")
      return inferFunction(expr, currentScope, infer_, functions, diagnostics);
    if (expr.type === "conversion")
      return inferConversion(expr, currentScope, infer_, conversions, diagnostics);

    if (expr.type === "lambda") {
      diagnostics.push({
        category: "structure",
        message: "lambda는 함수 인자로만 사용할 수 있습니다",
        node: expr,
      });
      return { type: "unknown" };
    }

    return { type: "unknown" };
  };

  return infer_(expression, scope);
};
