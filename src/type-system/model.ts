import type { TypeExpression } from "./type-expression";

// ─── 스칼라: 내부 필드 없음 ─────────────────────

export interface StringValue {
  type: "string";
  value: string;
}

export interface NumberValue {
  type: "number";
  value: number;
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
  value: string;
}

// ─── 구조체: 내부 필드 있음 ─────────────────────

export interface DateValue {
  type: "date";
  value: {
    date: string;
    timezone: string;
  };
}

export interface TimeValue {
  type: "time";
  value: {
    time: string;
    timezone: string;
  };
}

export interface CurrencyValue {
  type: "currency";
  value: {
    amount: number;
    code: string;
  };
}

export type ScalarValue =
  | StringValue
  | NumberValue
  | BooleanValue
  | NullValue
  | DatetimeValue
  | DateValue
  | TimeValue
  | CurrencyValue;

// ─── 컨테이너: 런타임 값 전용 ───────────────────

export interface ArrayValue {
  type: "array";
  items: Value[];
}

export interface ObjectValue {
  type: "object";
  properties: Record<string, Value>;
}

export type ContainerValue = ArrayValue | ObjectValue;

export type Value = ScalarValue | ContainerValue;

export type ValueType = Value["type"];

// ─── 타입 정의 ─────────────────────────────────

export interface TypeDefinition {
  name: string;
  fields?: Record<string, TypeExpression>;
  compound?: boolean;
}

export interface TypeRegistry {
  register(...definitions: TypeDefinition[]): void;
  lookup(name: string): TypeDefinition | undefined;
  isLiteral(name: string): boolean;
  structuredTypes(): TypeDefinition[];
}
