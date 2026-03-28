import type { Expression } from "../ast/model";
import type { TypeExpression } from "../type-system/type-expression";
import type { ContextSchema, SchemaField } from "./model";

// ─── SchemaField → TypeExpression 변환 ─────────

export const fieldToType = (field: SchemaField): TypeExpression => {
  let base: TypeExpression;

  if (field.type === "enum") {
    base = { type: "string" };
  } else if (field.type === "array" && "items" in field) {
    base = { type: "array", typeParameters: [fieldToType(field.items)] };
  } else if (field.type === "object" && "properties" in field) {
    const properties: Record<string, TypeExpression> = {};
    for (const [key, value] of Object.entries(field.properties)) {
      properties[key] = fieldToType(value);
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

// ─── schema에서 필드 탐색 ──────────────────────

export const findField = (
  expression: Expression,
  schema: ContextSchema,
): SchemaField | undefined => {
  if (expression.type === "identifier") {
    return schema.fields[expression.name];
  }
  if (expression.type === "access") {
    const parentField = findField(expression.object, schema);
    if (parentField && "properties" in parentField) {
      return parentField.properties[expression.property];
    }
    if (parentField && "items" in parentField) {
      return parentField.items;
    }
  }
  if (expression.type === "index") {
    const parentField = findField(expression.object, schema);
    if (parentField && "items" in parentField) {
      return parentField.items;
    }
  }
  return undefined;
};
