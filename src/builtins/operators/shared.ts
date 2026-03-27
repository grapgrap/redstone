import type { CurrencyValue, Value } from "../../type-system/values";
import type { Operator } from "../../ast";
import type { Failure } from "../../result";
import { failure } from "../../result";

export const assertSameCurrency = (
  left: CurrencyValue,
  right: CurrencyValue,
  category: string,
  node: Value,
): Failure | undefined => {
  if (left.value.code !== right.value.code) {
    return failure({
      category,
      message: `이종 통화 ${category === "arithmetic" ? "연산" : "비교"}: ${left.value.code}와 ${right.value.code}`,
      node: node as never,
    });
  }
  return undefined;
};

export const assertNonZeroDivisor = (
  operator: Operator,
  divisor: number,
  node: Value,
): Failure | undefined => {
  if ((operator === "/" || operator === "%") && divisor === 0) {
    return failure({
      category: "arithmetic",
      message: "0으로 나눌 수 없습니다",
      node: node as never,
    });
  }
  return undefined;
};
