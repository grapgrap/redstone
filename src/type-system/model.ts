// --- Value types ---

export type ValueType = string;

// Scalar values (no internal fields, self-explanatory)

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
  value: string; // ISO 8601 UTC
}

// Structured values (have fields, must explain themselves)

export interface DateValue {
  type: "date";
  value: { date: string; timezone: string };
}

export interface TimeValue {
  type: "time";
  value: { time: string; timezone: string };
}

export interface CurrencyValue {
  type: "currency";
  value: { amount: number; code: string };
}

// Container values (runtime only, not AST literals)

export interface ArrayValue {
  type: "array";
  items: Value[];
}

export interface ObjectValue {
  type: "object";
  properties: Record<string, Value>;
}

// --- Union types ---

export type ScalarValue =
  | StringValue
  | NumberValue
  | BooleanValue
  | NullValue
  | DatetimeValue
  | DateValue
  | TimeValue
  | CurrencyValue;

export type ContainerValue = ArrayValue | ObjectValue;

export type Value = ScalarValue | ContainerValue;

// --- Type definition for registry ---

export interface TypeDefinition {
  name: string;
  fields?: Record<string, TypeExpression>;
  compound?: boolean;
}

// --- TypeRegistry interface ---

export interface TypeRegistry {
  register: (...definitions: TypeDefinition[]) => void;
  lookup: (name: string) => TypeDefinition | undefined;
  isLiteral: (name: string) => boolean;
  structuredTypes: () => TypeDefinition[];
}

// Re-export TypeExpression so consumers can import from model
import type { TypeExpression } from "./type-expression.js";
export type { TypeExpression };
