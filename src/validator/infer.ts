import type { Expression } from "../ast";
import type { TypeExpression } from "../type-system/type-expression";
import type { ContextSchema, SchemaField } from "../schema";
import type { TypeRegistry, OperatorRegistry, FunctionRegistry } from "../registry";
import type { Diagnostic } from "./diagnostic";

// ─── SchemaField → TypeExpression 변환 ─────────

const schemaFieldToType = (field: SchemaField): TypeExpression => {
  let base: TypeExpression;

  if (field.type === "array" && "items" in field) {
    base = { type: "array", typeParameters: [schemaFieldToType(field.items)] };
  } else if (field.type === "object" && "properties" in field) {
    const properties: Record<string, TypeExpression> = {};
    for (const [key, value] of Object.entries(field.properties)) {
      properties[key] = schemaFieldToType(value);
    }
    base = { type: "object", properties };
  } else {
    base = { type: field.type };
  }

  if (field.optional) {
    return { type: "optional", typeParameters: [base] };
  }
  return base;
};

// ─── optional 유틸리티 ─────────────────────────

const isOptional = (type: TypeExpression): boolean => type.type === "optional";

const unwrapOptional = (type: TypeExpression): TypeExpression => {
  if (type.type === "optional" && type.typeParameters?.[0]) {
    return type.typeParameters[0];
  }
  return type;
};

const wrapOptional = (type: TypeExpression): TypeExpression => {
  if (isOptional(type)) return type;
  return { type: "optional", typeParameters: [type] };
};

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
  diagnostics: Diagnostic[],
  scope?: Record<string, TypeExpression>,
): TypeExpression => {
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
    return schemaFieldToType(field);
  }

  // access
  if (expression.type === "access") {
    const objectType = infer(
      expression.object,
      schema,
      types,
      operators,
      functions,
      diagnostics,
      scope,
    );
    const baseType = isOptional(objectType) ? unwrapOptional(objectType) : objectType;

    // object 타입의 properties에서 조회 (TypeExpression.properties 또는 SchemaField.properties)
    if (baseType.type === "object") {
      // 먼저 TypeExpression의 properties 확인 (lambda scope에서 해소된 타입)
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

      // SchemaField에서 조회
      const objectField = findSchemaField(expression.object, schema);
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
        const propertyType = schemaFieldToType(propertyField);
        return isOptional(objectType) ? wrapOptional(propertyType) : propertyType;
      }
    }

    // 구조체 타입에서 필드 조회 (TypeRegistry)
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

    const arrayField = findSchemaField(expression.object, schema);
    if (arrayField && "items" in arrayField) {
      const itemType = schemaFieldToType(arrayField.items);
      return isOptional(objectType) ? wrapOptional(itemType) : itemType;
    }

    return { type: "unknown" };
  }

  // operator
  if (expression.type === "operator") {
    const operandTypes = expression.operands.map((operand) =>
      infer(operand, schema, types, operators, functions, diagnostics, scope),
    );

    // optional 타입에 직접 연산 시도 → diagnostic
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

  // function
  if (expression.type === "function") {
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

      // lambda 인자
      if (paramExpr.type === "lambda" && sigType.type === "lambda") {
        // 먼저 이전 인자에서 해소된 bindings로 lambda params 타입 결정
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
          diagnostics,
          lambdaScope,
        );
        const expectedReturn = substituteBindings(sigType.returns ?? { type: "unknown" }, bindings);

        if (bodyType.type !== expectedReturn.type && expectedReturn.type !== "unknown") {
          // U 같은 미해소 타입 변수면 바인딩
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

      // 일반 인자
      const actualType = infer(paramExpr, schema, types, operators, functions, diagnostics, scope);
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

// ─── 내부 헬퍼: schema에서 object/array 필드 찾기 ──

const findSchemaField = (
  expression: Expression,
  schema: ContextSchema,
): SchemaField | undefined => {
  if (expression.type === "identifier") {
    return schema.fields[expression.name];
  }
  if (expression.type === "access") {
    const parentField = findSchemaField(expression.object, schema);
    if (parentField && "properties" in parentField) {
      return parentField.properties[expression.property];
    }
    if (parentField && "items" in parentField) {
      return parentField.items;
    }
  }
  if (expression.type === "index") {
    const parentField = findSchemaField(expression.object, schema);
    if (parentField && "items" in parentField) {
      return parentField.items;
    }
  }
  return undefined;
};
