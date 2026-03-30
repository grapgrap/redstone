import type { TypeDefinition } from "./model.js";
import type { TypeRegistry } from "./registry.js";

const BUILTIN_TYPES: readonly TypeDefinition[] = [
  // Primitive types
  {
    name: "string",
    classification: "primitive",
    compound: false,
    fields: [],
  },
  {
    name: "number",
    classification: "primitive",
    compound: false,
    fields: [],
  },
  {
    name: "boolean",
    classification: "primitive",
    compound: false,
    fields: [],
  },
  {
    name: "null",
    classification: "primitive",
    compound: false,
    fields: [],
  },
  {
    name: "datetime",
    classification: "primitive",
    compound: false,
    fields: [],
  },

  // Structured types
  {
    name: "date",
    classification: "structured",
    compound: true,
    fields: [
      { name: "date", fieldType: "string" },
      { name: "timezone", fieldType: "string" },
    ],
  },
  {
    name: "time",
    classification: "structured",
    compound: true,
    fields: [
      { name: "time", fieldType: "string" },
      { name: "timezone", fieldType: "string" },
    ],
  },
  {
    name: "currency",
    classification: "structured",
    compound: true,
    fields: [
      { name: "amount", fieldType: "number" },
      { name: "code", fieldType: "string" },
    ],
  },

  // Container types
  {
    name: "array",
    classification: "container",
    compound: true,
    fields: [],
  },
  {
    name: "object",
    classification: "container",
    compound: true,
    fields: [],
  },
];

export function registerBuiltinTypes(registry: TypeRegistry): void {
  for (const definition of BUILTIN_TYPES) {
    registry.register(definition);
  }
}
