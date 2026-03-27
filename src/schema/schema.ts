import type { ValueType } from "../type-system/values";

// ─── 스칼라 필드 ───────────────────────────────

export interface ScalarSchemaField {
  type: ValueType;
  optional?: boolean;
}

// ─── 열거형 필드 ───────────────────────────────

export interface EnumSchemaField {
  type: "enum";
  values: string[];
  optional?: boolean;
}

// ─── 배열 필드 ─────────────────────────────────

export interface ArraySchemaField {
  type: "array";
  items: SchemaField;
  optional?: boolean;
}

// ─── 객체 필드 ─────────────────────────────────

export interface ObjectSchemaField {
  type: "object";
  properties: Record<string, SchemaField>;
  optional?: boolean;
}

export type SchemaField =
  | ScalarSchemaField
  | EnumSchemaField
  | ArraySchemaField
  | ObjectSchemaField;

export interface ContextSchema {
  fields: Record<string, SchemaField>;
}
