import type { Value } from "../type-system/model.js";
import type { Context } from "../context/model.js";
import type { ContextSchema, SchemaField } from "../schema/model.js";
import type { ValidationDiagnostic } from "./model.js";

// ---- Public API ----

export const validate = (context: Context, schema: ContextSchema): ValidationDiagnostic[] => {
  const diagnostics: ValidationDiagnostic[] = [];
  checkFields(schema.fields, context.data, "", diagnostics);
  return diagnostics;
};

// ---- Field Checking ----

const checkFields = (
  fields: readonly SchemaField[],
  data: Readonly<Record<string, Value>>,
  parentPath: string,
  diagnostics: ValidationDiagnostic[],
): void => {
  for (const field of fields) {
    const path = parentPath === "" ? field.name : `${parentPath}.${field.name}`;
    const value = data[field.name] as Value | undefined;

    if (value === undefined || value.type === "null") {
      if (!field.optional) {
        diagnostics.push({
          category: "error",
          message: `Required field "${field.name}" is missing`,
          path,
        });
      }
      continue;
    }

    checkField(field, value, path, diagnostics);
  }
};

const checkField = (
  field: SchemaField,
  value: Value,
  path: string,
  diagnostics: ValidationDiagnostic[],
): void => {
  switch (field.kind) {
    case "scalar":
      return checkScalar(field.type, value, path, diagnostics);
    case "enum":
      return checkEnum(field.values, value, path, diagnostics);
    case "object":
      return checkObject(field.fields, value, path, diagnostics);
    case "array":
      return checkArray(field.elementType, value, path, diagnostics);
  }
};

// ---- Kind-specific Checks ----

const checkScalar = (
  expectedType: string,
  value: Value,
  path: string,
  diagnostics: ValidationDiagnostic[],
): void => {
  if (value.type !== expectedType) {
    diagnostics.push({
      category: "error",
      message: `Expected type "${expectedType}", got "${value.type}"`,
      path,
    });
  }
};

const checkEnum = (
  allowedValues: readonly string[],
  value: Value,
  path: string,
  diagnostics: ValidationDiagnostic[],
): void => {
  if (value.type !== "string") {
    diagnostics.push({
      category: "error",
      message: `Enum field expects type "string", got "${value.type}"`,
      path,
    });
    return;
  }

  if (!allowedValues.includes(value.value)) {
    diagnostics.push({
      category: "error",
      message: `Value "${value.value}" is not in allowed values [${allowedValues.join(", ")}]`,
      path,
    });
  }
};

const checkObject = (
  fields: readonly SchemaField[],
  value: Value,
  path: string,
  diagnostics: ValidationDiagnostic[],
): void => {
  if (value.type !== "object") {
    diagnostics.push({
      category: "error",
      message: `Expected type "object", got "${value.type}"`,
      path,
    });
    return;
  }

  checkFields(fields, value.value.properties, path, diagnostics);
};

const checkArray = (
  elementType: SchemaField,
  value: Value,
  path: string,
  diagnostics: ValidationDiagnostic[],
): void => {
  if (value.type !== "array") {
    diagnostics.push({
      category: "error",
      message: `Expected type "array", got "${value.type}"`,
      path,
    });
    return;
  }

  for (let i = 0; i < value.value.items.length; i++) {
    const item = value.value.items[i]!;
    const itemPath = `${path}[${String(i)}]`;
    checkField(elementType, item, itemPath, diagnostics);
  }
};
