// ---- Schema Field Variants ----

interface BaseSchemaField {
  readonly name: string;
  readonly optional?: boolean;
}

export interface ScalarSchemaField extends BaseSchemaField {
  readonly kind: "scalar";
  readonly type: string;
}

export interface EnumSchemaField extends BaseSchemaField {
  readonly kind: "enum";
  readonly values: readonly string[];
}

export interface ArraySchemaField extends BaseSchemaField {
  readonly kind: "array";
  readonly elementType: SchemaField;
}

export interface ObjectSchemaField extends BaseSchemaField {
  readonly kind: "object";
  readonly fields: readonly SchemaField[];
}

export type SchemaField =
  | ScalarSchemaField
  | EnumSchemaField
  | ArraySchemaField
  | ObjectSchemaField;

// ---- Context Schema ----

export interface ContextSchema {
  readonly fields: readonly SchemaField[];
}
