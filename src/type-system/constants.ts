import type { Value } from "./model";

export const NULL_VALUE: Value = { type: "null" };
export const TRUE_VALUE: Value = { type: "boolean", value: true };
export const FALSE_VALUE: Value = { type: "boolean", value: false };
