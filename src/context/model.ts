import type { Value } from "../type-system/model";

export interface Context {
  resolve(name: string): Value | undefined;
  withScope(bindings: Record<string, Value>): Context;
}
