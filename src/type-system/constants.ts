import type { NullValue, BooleanValue } from "./model.js";

export const NULL_VALUE: NullValue = { type: "null" };
export const TRUE_VALUE: BooleanValue = { type: "boolean", value: true };
export const FALSE_VALUE: BooleanValue = { type: "boolean", value: false };
