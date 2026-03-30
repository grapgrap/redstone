import type { BooleanValue, NullValue } from "./model.js";

export const NULL_VALUE: NullValue = { type: "null" } as const;

export const TRUE_VALUE: BooleanValue = {
  type: "boolean",
  value: true,
} as const;

export const FALSE_VALUE: BooleanValue = {
  type: "boolean",
  value: false,
} as const;
