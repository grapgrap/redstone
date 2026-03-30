// ---- Value Types ----

export type ValueType =
  | "string"
  | "number"
  | "boolean"
  | "null"
  | "datetime"
  | "date"
  | "time"
  | "currency"
  | "array"
  | "object";

export interface StringValue {
  readonly type: "string";
  readonly value: string;
}

export interface NumberValue {
  readonly type: "number";
  readonly value: number;
}

export interface BooleanValue {
  readonly type: "boolean";
  readonly value: boolean;
}

export interface NullValue {
  readonly type: "null";
}

export interface DatetimeValue {
  readonly type: "datetime";
  readonly value: string; // ISO 8601 UTC
}

export interface DateValue {
  readonly type: "date";
  readonly value: {
    readonly date: string;
    readonly timezone: string;
  };
}

export interface TimeValue {
  readonly type: "time";
  readonly value: {
    readonly time: string;
    readonly timezone: string;
  };
}

export interface CurrencyValue {
  readonly type: "currency";
  readonly value: {
    readonly amount: number;
    readonly code: string;
  };
}

export interface ArrayValue {
  readonly type: "array";
  readonly value: {
    readonly items: readonly Value[];
  };
}

export interface ObjectValue {
  readonly type: "object";
  readonly value: {
    readonly properties: Readonly<Record<string, Value>>;
  };
}

export type Value =
  | StringValue
  | NumberValue
  | BooleanValue
  | NullValue
  | DatetimeValue
  | DateValue
  | TimeValue
  | CurrencyValue
  | ArrayValue
  | ObjectValue;

// ---- Type Classification ----

export type TypeClassification = "primitive" | "structured" | "container";

// ---- Field Declaration (for structured types) ----

export interface FieldDeclaration {
  readonly name: string;
  readonly fieldType: string;
}

// ---- Type Definition ----

export interface TypeDefinition {
  readonly name: string;
  readonly classification: TypeClassification;
  readonly compound: boolean;
  readonly fields: readonly FieldDeclaration[];
}
