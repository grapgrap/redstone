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
      { name: "date", type: "string" },
      { name: "timezone", type: "string" },
    ],
  },
  {
    name: "time",
    fields: [
      { name: "time", type: "string" },
      { name: "timezone", type: "string" },
    ],
  },
  {
    name: "currency",
    fields: [
      { name: "amount", type: "number" },
      { name: "code", type: "string" },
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
