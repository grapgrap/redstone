import type { Value } from "../type-system/values";

export interface Context {
  resolve(name: string): Value | undefined;
  withScope(bindings: Record<string, Value>): Context;
}

const toValue = (raw: unknown): Value => {
  if (raw === null || raw === undefined) return { type: "null" };
  if (typeof raw === "string") return { type: "string", value: raw };
  if (typeof raw === "number") return { type: "number", value: raw };
  if (typeof raw === "boolean") return { type: "boolean", value: raw };

  if (Array.isArray(raw)) {
    return { type: "array", items: raw.map(toValue) };
  }

  if (typeof raw === "object") {
    const properties: Record<string, Value> = {};
    for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
      properties[key] = toValue(val);
    }
    return { type: "object", properties };
  }

  return { type: "null" };
};

export const createContext = (root: Record<string, unknown>): Context => {
  const rootValues: Record<string, Value> = {};
  for (const [key, val] of Object.entries(root)) {
    rootValues[key] = toValue(val);
  }

  const make = (scopes: Record<string, Value>[]): Context => ({
    resolve: (name: string): Value | undefined => {
      for (let i = scopes.length - 1; i >= 0; i--) {
        const scope = scopes[i]!;
        if (name in scope) return scope[name];
      }
      return undefined;
    },
    withScope: (bindings: Record<string, Value>): Context => make([...scopes, bindings]),
  });

  return make([rootValues]);
};
