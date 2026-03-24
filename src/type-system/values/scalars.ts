// ─── 스칼라: 내부 필드 없음 ─────────────────────

export interface StringValue {
  type: "string";
  value: string;
}

export interface NumberValue {
  type: "number";
  value: number; // 유한한 숫자만 (Infinity/NaN 제외)
}

export interface BooleanValue {
  type: "boolean";
  value: boolean;
}

export interface NullValue {
  type: "null";
}

export interface DatetimeValue {
  type: "datetime";
  value: string; // ISO 8601, UTC instant
}

// ─── 구조체: 내부 필드 있음 ─────────────────────

export interface DateValue {
  type: "date";
  value: {
    date: string; // "2024-01-15"
    timezone: string; // IANA timezone "Asia/Seoul"
  };
}

export interface TimeValue {
  type: "time";
  value: {
    time: string; // "09:30:00"
    timezone: string; // IANA timezone
  };
}

export interface CurrencyValue {
  type: "currency";
  value: {
    amount: number;
    code: string; // ISO 4217 "KRW"
  };
}

// ─── 리터럴 통합 ────────────────────────────────

export type ScalarValue =
  | StringValue
  | NumberValue
  | BooleanValue
  | NullValue
  | DatetimeValue
  | DateValue
  | TimeValue
  | CurrencyValue;
