import type { TypeDefinition } from "./model.js";
import type { TypeRegistry } from "./registry.js";

const BUILTIN_TYPES: readonly TypeDefinition[] = [
  { name: "string", fields: [] },
  { name: "number", fields: [] },
  { name: "boolean", fields: [] },
  { name: "null", fields: [] },
  { name: "datetime", fields: [] },
  {
    name: "date",
    fields: [
      { name: "date", fieldType: "string" },
      { name: "timezone", fieldType: "string" },
    ],
  },
  {
    name: "time",
    fields: [
      { name: "time", fieldType: "string" },
      { name: "timezone", fieldType: "string" },
    ],
  },
  {
    name: "currency",
    fields: [
      { name: "amount", fieldType: "number" },
      { name: "code", fieldType: "string" },
    ],
  },
  { name: "array", fields: [] },
  { name: "object", fields: [] },
];

export function registerBuiltinTypes(registry: TypeRegistry): void {
  for (const definition of BUILTIN_TYPES) {
    registry.register(definition);
  }
}
