import type { ValueType } from "../type-system/model";

export type ScalarSchemaField = {
  type: ValueType;
  optional?: boolean;
};

export type EnumSchemaField = {
  type: "enum";
  values: string[];
  optional?: boolean;
};

export type ArraySchemaField = {
  type: "array";
  items: SchemaField;
  optional?: boolean;
};

export type ObjectSchemaField = {
  type: "object";
  properties: Record<string, SchemaField>;
  optional?: boolean;
};

export type SchemaField =
  | ScalarSchemaField
  | EnumSchemaField
  | ArraySchemaField
  | ObjectSchemaField;

export interface ContextSchema {
  fields: Record<string, SchemaField>;
}
