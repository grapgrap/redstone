import type { ConversionDefinition } from "../registry";
import type { BooleanValue, NumberValue } from "../type-system/values";

export const BooleanToNumber: ConversionDefinition = {
  targetType: "number",
  convert: (value) => ({
    type: "number",
    value: (value as BooleanValue).value ? 1 : 0,
  }),
};

export const BooleanToString: ConversionDefinition = {
  targetType: "string",
  convert: (value) => ({
    type: "string",
    value: String((value as BooleanValue).value),
  }),
};

export const NumberToString: ConversionDefinition = {
  targetType: "string",
  convert: (value) => ({
    type: "string",
    value: String((value as NumberValue).value),
  }),
};
