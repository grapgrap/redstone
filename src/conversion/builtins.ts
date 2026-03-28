import type { ConversionDefinition } from "./model";
import type { DatetimeValue } from "../type-system/model";
import { success, failure } from "../evaluator/model";

const DATETIME_REGEX = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})(?:\.\d+)?(Z|[+-]\d{2}:\d{2})?$/;

const normalizeTimezone = (raw: string | undefined): string => {
  if (!raw || raw === "Z") return "UTC";
  return raw;
};

export const DatetimeToDate: ConversionDefinition = {
  name: "toDate",
  targetType: "date",
  convert: (value) => {
    const datetime = (value as DatetimeValue).value;
    const match = DATETIME_REGEX.exec(datetime);

    if (!match) {
      return failure({
        category: "conversion",
        message: `"${datetime}"를 date로 변환할 수 없습니다`,
        node: value as never,
      });
    }

    return success({
      type: "date" as const,
      value: { date: match[1]!, timezone: normalizeTimezone(match[3]) },
    });
  },
};

export const DatetimeToTime: ConversionDefinition = {
  name: "toTime",
  targetType: "time",
  convert: (value) => {
    const datetime = (value as DatetimeValue).value;
    const match = DATETIME_REGEX.exec(datetime);

    if (!match) {
      return failure({
        category: "conversion",
        message: `"${datetime}"를 time으로 변환할 수 없습니다`,
        node: value as never,
      });
    }

    return success({
      type: "time" as const,
      value: { time: match[2]!, timezone: normalizeTimezone(match[3]) },
    });
  },
};
