import type { Value } from "../type-system/model.js";

// ---- Context ----

export interface Context {
  readonly data: Readonly<Record<string, Value>>;
}
