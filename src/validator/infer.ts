import type { Expression } from "../ast/model";
import { isScalarLiteral } from "../ast/guards";
import type { TypeExpression } from "../type-system/type-expression";
import { isOptional, unwrapOptional, wrapOptional } from "../type-system/type-expression";
import type { ContextSchema } from "../schema/model";
import { fieldToType, findField } from "../schema/resolve";
import type { TypeRegistry } from "../type-system/model";
import type { OperatorRegistry } from "../operator/model";
import type { FunctionRegistry } from "../function/model";
import type { ConversionRegistry } from "../conversion/model";
import type { Diagnostic } from "./model";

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

// ─── infer ─────────────────────────────────────

export const infer = (
  expression: Expression,
  schema: ContextSchema,
  types: TypeRegistry,
  operators: OperatorRegistry,
  functions: FunctionRegistry,
  conversions: ConversionRegistry,
  diagnostics: Diagnostic[],
  scope?: Record<string, TypeExpression>,
): TypeExpression => {
  if (isScalarLiteral(expression)) {
    return { type: expression.type };
  }

  // identifier
  if (expression.type === "identifier") {
    if (scope && expression.name in scope) {
      return scope[expression.name]!;
    }

    const field = schema.fields[expression.name];
    if (!field) {
      diagnostics.push({
        category: "reference",
        message: `"${expression.name}"은 스키마에 정의되지 않았습니다`,
        node: expression,
      });
      return { type: "unknown" };
    }
    return fieldToType(field);
  }

  // access
  if (expression.type === "access") {
    const objectType = infer(
      expression.object,
      schema,
      types,
      operators,
      functions,
      conversions,
      diagnostics,
      scope,
    );
    const baseType = isOptional(objectType) ? unwrapOptional(objectType) : objectType;

    if (baseType.type === "object") {
      if (baseType.properties) {
        const propertyType = baseType.properties[expression.property];
        if (!propertyType) {
          diagnostics.push({
            category: "reference",
            message: `"${expression.property}" 속성이 존재하지 않습니다`,
            node: expression,
          });
          return { type: "unknown" };
        }
        return isOptional(objectType) ? wrapOptional(propertyType) : propertyType;
      }

      const objectField = findField(expression.object, schema);
      if (objectField && "properties" in objectField) {
        const propertyField = objectField.properties[expression.property];
        if (!propertyField) {
          diagnostics.push({
            category: "reference",
            message: `"${expression.property}" 속성이 존재하지 않습니다`,
            node: expression,
          });
          return { type: "unknown" };
        }
        const propertyType = fieldToType(propertyField);
        return isOptional(objectType) ? wrapOptional(propertyType) : propertyType;
      }
    }

    const typeDef = types.lookup(baseType.type);
    if (typeDef?.fields) {
      const fieldType = typeDef.fields[expression.property];
      if (!fieldType) {
        diagnostics.push({
          category: "reference",
          message: `"${baseType.type}" 타입에 "${expression.property}" 필드가 없습니다`,
          node: expression,
        });
        return { type: "unknown" };
      }
      return isOptional(objectType) ? wrapOptional(fieldType) : fieldType;
    }

    diagnostics.push({
      category: "reference",
      message: `"${baseType.type}" 타입에서 속성 접근이 불가능합니다`,
      node: expression,
    });
    return { type: "unknown" };
  }

  // index
  if (expression.type === "index") {
    const objectType = infer(
      expression.object,
      schema,
      types,
      operators,
      functions,
      conversions,
      diagnostics,
      scope,
    );
    const baseType = isOptional(objectType) ? unwrapOptional(objectType) : objectType;

    if (baseType.type !== "array") {
      diagnostics.push({
        category: "type",
        message: "인덱스 접근은 배열 타입에서만 가능합니다",
        node: expression,
      });
      return { type: "unknown" };
    }

    const arrayField = findField(expression.object, schema);
    if (arrayField && "items" in arrayField) {
      const itemType = fieldToType(arrayField.items);
      return isOptional(objectType) ? wrapOptional(itemType) : itemType;
    }

    return { type: "unknown" };
  }

  // operator
  if (expression.type === "operator") {
    // contains: string 부분문자열 또는 array 원소 포함
    if (expression.operator === "contains") {
      const leftType = infer(
        expression.operands[0]!,
        schema,
        types,
        operators,
        functions,
        conversions,
        diagnostics,
        scope,
      );
      const rightType = infer(
        expression.operands[1]!,
        schema,
        types,
        operators,
        functions,
        conversions,
        diagnostics,
        scope,
      );

      if (isOptional(leftType)) {
        diagnostics.push({
          category: "type",
          message: "optional 타입에 직접 연산할 수 없습니다. coalesce를 사용하세요",
          node: expression,
        });
        return { type: "unknown" };
      }

      const baseLeft = leftType;

      if (baseLeft.type === "string") {
        if (rightType.type !== "string" && rightType.type !== "unknown") {
          diagnostics.push({
            category: "type",
            message: `string contains는 string만 허용하지만 ${rightType.type}입니다`,
            node: expression,
          });
        }
        return { type: "boolean" };
      }

      if (baseLeft.type === "array") {
        const elementType = baseLeft.typeParameters?.[0];
        if (elementType && rightType.type !== elementType.type && rightType.type !== "unknown") {
          diagnostics.push({
            category: "type",
            message: `array<${elementType.type}> contains에 ${rightType.type}은 허용되지 않습니다`,
            node: expression,
          });
        }
        return { type: "boolean" };
      }

      diagnostics.push({
        category: "type",
        message: `"contains" 연산자는 string 또는 array에서만 사용할 수 있습니다`,
        node: expression,
      });
      return { type: "unknown" };
    }

    const operandTypes = expression.operands.map((operand) =>
      infer(operand, schema, types, operators, functions, conversions, diagnostics, scope),
    );

    for (const operandType of operandTypes) {
      if (isOptional(operandType)) {
        diagnostics.push({
          category: "type",
          message: "optional 타입에 직접 연산할 수 없습니다. coalesce를 사용하세요",
          node: expression,
        });
        return { type: "unknown" };
      }
    }

    const typeNames = operandTypes.map((t) => t.type);
    const definition = operators.lookup(expression.operator, typeNames as never);
    if (!definition) {
      diagnostics.push({
        category: "type",
        message: `"${expression.operator}" 연산자는 [${typeNames.join(", ")}] 타입 조합을 지원하지 않습니다`,
        node: expression,
      });
      return { type: "unknown" };
    }
    return definition.returnType;
  }

  // function — 명시적 형변환 우선 조회
  if (expression.type === "function") {
    const conversionEntry = conversions.lookupByName(expression.name);
    if (conversionEntry) {
      if (expression.params[0]) {
        const argType = infer(
          expression.params[0],
          schema,
          types,
          operators,
          functions,
          conversions,
          diagnostics,
          scope,
        );
        if (argType.type !== conversionEntry.sourceType && argType.type !== "unknown") {
          diagnostics.push({
            category: "type",
            message: `"${expression.name}" 형변환은 ${conversionEntry.sourceType} 타입을 받지만 ${argType.type}입니다`,
            node: expression,
          });
        }
      }
      return { type: conversionEntry.definition.targetType };
    }

    const definition = functions.lookup(expression.name);
    if (!definition) {
      diagnostics.push({
        category: "reference",
        message: `"${expression.name}" 함수가 등록되지 않았습니다`,
        node: expression,
      });
      return { type: "unknown" };
    }

    const { signature } = definition;
    const bindings = new Map<string, TypeExpression>();

    for (let i = 0; i < signature.parameters.length; i++) {
      const paramExpr = expression.params[i];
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

        const bodyType = infer(
          paramExpr.body,
          schema,
          types,
          operators,
          functions,
          conversions,
          diagnostics,
          lambdaScope,
        );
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

      const actualType = infer(
        paramExpr,
        schema,
        types,
        operators,
        functions,
        conversions,
        diagnostics,
        scope,
      );
      resolveTypeVariable(sigType, actualType, signature.typeParameters, bindings);
    }

    return substituteBindings(signature.returns, bindings);
  }

  // lambda (단독 평가 불가)
  if (expression.type === "lambda") {
    diagnostics.push({
      category: "structure",
      message: "lambda는 함수 인자로만 사용할 수 있습니다",
      node: expression,
    });
    return { type: "unknown" };
  }

  return { type: "unknown" };
};
