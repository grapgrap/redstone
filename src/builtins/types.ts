import type { TypeRegistry } from "../registry";

export const registerBuiltinTypes = (types: TypeRegistry): void => {
  types.register(
    { name: "string" },
    { name: "number" },
    { name: "boolean" },
    { name: "null" },
    { name: "datetime" },
    { name: "date", fields: { date: { type: "string" }, timezone: { type: "string" } } },
    { name: "time", fields: { time: { type: "string" }, timezone: { type: "string" } } },
    { name: "currency", fields: { amount: { type: "number" }, code: { type: "string" } } },
    { name: "array" },
    { name: "object" },
  );
};
