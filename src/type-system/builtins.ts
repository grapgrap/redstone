import type { TypeRegistry } from "./model.js";
import { typeVar } from "./type-expression.js";

export const registerBuiltinTypes = (registry: TypeRegistry): void => {
  registry.register(
    // Primitive types (no fields)
    { name: "string" },
    { name: "number" },
    { name: "boolean" },
    { name: "null" },
    { name: "datetime" },

    // Structured types (have fields)
    {
      name: "date",
      fields: { date: typeVar("string"), timezone: typeVar("string") },
    },
    {
      name: "time",
      fields: { time: typeVar("string"), timezone: typeVar("string") },
    },
    {
      name: "currency",
      fields: { amount: typeVar("number"), code: typeVar("string") },
    },

    // Container types (compound)
    { name: "array", compound: true },
    { name: "object", compound: true },
  );
};
