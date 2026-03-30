import type { SchemaField } from "./model.js";

export function fieldToType(field: SchemaField): string {
  switch (field.kind) {
    case "scalar":
      return field.type;
    case "enum":
      return "string";
    case "array":
      return "array";
    case "object":
      return "object";
  }
}

export function findField(fields: readonly SchemaField[], name: string): SchemaField | undefined {
  return fields.find((f) => f.name === name);
}
