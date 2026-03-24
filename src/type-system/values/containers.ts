import type { ScalarValue } from "./scalars.js";

// ─── 컨테이너: 내부에 값을 포함 ─────────────────

export interface ArrayValue {
  type: "array";
  items: Value[];
}

export interface ObjectValue {
  type: "object";
  properties: Record<string, Value>;
}

export type ContainerValue = ArrayValue | ObjectValue;

// ─── 값 통합 ────────────────────────────────────

export type Value = ScalarValue | ContainerValue;

export type ValueType = Value["type"];
