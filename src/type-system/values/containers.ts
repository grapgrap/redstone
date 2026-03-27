import type { ScalarValue } from "./scalars";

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
