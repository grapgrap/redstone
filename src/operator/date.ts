import type { OperatorDefinition } from "./model";
import type { DatetimeValue, DateValue, TimeValue, Value } from "../type-system/model";
import type { Failure } from "../evaluator/model";
import { success, failure } from "../evaluator/model";

const assertSameTimezone = (
  left: { value: { timezone: string } },
  right: { value: { timezone: string } },
  label: string,
  node: Value,
): Failure | undefined => {
  if (left.value.timezone !== right.value.timezone) {
    return failure({
      category: "comparison",
      message: `이종 timezone ${label}: ${left.value.timezone}와 ${right.value.timezone}`,
      node: node as never,
    });
  }
  return undefined;
};

const compare: Record<string, (a: string, b: string) => boolean> = {
  ">": (a, b) => a > b,
  "<": (a, b) => a < b,
  ">=": (a, b) => a >= b,
  "<=": (a, b) => a <= b,
};

export const DatetimeComparable: OperatorDefinition = {
  name: "comparable",
  operators: [">", "<", ">=", "<="],
  operands: ["datetime", "datetime"],
  returnType: { type: "boolean" },
  execute: (operator, operands) => {
    const left = operands[0] as DatetimeValue;
    const right = operands[1] as DatetimeValue;
    return success({
      type: "boolean" as const,
      value: compare[operator]!(left.value, right.value),
    });
  },
};

export const DateComparable: OperatorDefinition = {
  name: "comparable",
  operators: [">", "<", ">=", "<="],
  operands: ["date", "date"],
  returnType: { type: "boolean" },
  execute: (operator, operands) => {
    const left = operands[0] as DateValue;
    const right = operands[1] as DateValue;

    const check = assertSameTimezone(left, right, "비교", operands[0]!);
    if (check) return check;

    return success({
      type: "boolean" as const,
      value: compare[operator]!(left.value.date, right.value.date),
    });
  },
};

export const TimeComparable: OperatorDefinition = {
  name: "comparable",
  operators: [">", "<", ">=", "<="],
  operands: ["time", "time"],
  returnType: { type: "boolean" },
  execute: (operator, operands) => {
    const left = operands[0] as TimeValue;
    const right = operands[1] as TimeValue;

    const check = assertSameTimezone(left, right, "비교", operands[0]!);
    if (check) return check;

    return success({
      type: "boolean" as const,
      value: compare[operator]!(left.value.time, right.value.time),
    });
  },
};
