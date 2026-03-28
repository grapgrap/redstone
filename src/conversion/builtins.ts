import type { ConversionDefinition } from "./model";
import type { BooleanValue, NumberValue, StringValue } from "../type-system/model";
import { success, failure } from "../evaluator/model";

// ─── 내부 형변환 (항상 성공) ──────────────────

export const BooleanToNumber: ConversionDefinition = {
  targetType: "number",
  convert: (value) =>
    success({
      type: "number",
      value: (value as BooleanValue).value ? 1 : 0,
    }),
};

export const BooleanToString: ConversionDefinition = {
  targetType: "string",
  convert: (value) =>
    success({
      type: "string",
      value: String((value as BooleanValue).value),
    }),
};

export const NumberToString: ConversionDefinition = {
  targetType: "string",
  convert: (value) =>
    success({
      type: "string",
      value: String((value as NumberValue).value),
    }),
};

// ─── 명시적 형변환 (이름 기반 호출) ────────────

export const StringToNumber: ConversionDefinition = {
  name: "toNumber",
  targetType: "number",
  convert: (value) => {
    const parsed = Number((value as StringValue).value);

    if (Number.isNaN(parsed)) {
      return failure({
        category: "conversion",
        message: `"${(value as StringValue).value}"를 숫자로 변환할 수 없습니다`,
        node: value as never,
      });
    }

    return success({ type: "number" as const, value: parsed });
  },
};

export const NumberToStringExplicit: ConversionDefinition = {
  name: "toString",
  targetType: "string",
  convert: (value) =>
    success({ type: "string" as const, value: String((value as NumberValue).value) }),
};
