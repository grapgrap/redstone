import type { Value } from "../type-system/model.js";
import type { Context } from "./model.js";

// ---- Scope ----

export interface Scope {
  readonly bindings: Readonly<Record<string, Value>>;
  readonly parent: Scope | null;
}

// ---- Factory Functions ----

export function createContext(data: Record<string, Value>): Context {
  return { data };
}

export function createScope(bindings: Record<string, Value>, parent?: Scope | null): Scope {
  return { bindings, parent: parent ?? null };
}

// ---- Name Resolution ----

export function resolveName(
  name: string,
  context: Context,
  scope: Scope | null,
): Value | undefined {
  let current = scope;
  while (current !== null) {
    if (name in current.bindings) {
      return current.bindings[name];
    }
    current = current.parent;
  }

  if (name in context.data) {
    return context.data[name];
  }

  return undefined;
}

// ---- Property Resolution ----

export function resolveProperty(value: Value, property: string): Value | undefined {
  switch (value.type) {
    case "object": {
      if (property in value.value.properties) {
        return value.value.properties[property];
      }
      return undefined;
    }

    case "date": {
      if (property === "date") {
        return { type: "string", value: value.value.date };
      }
      if (property === "timezone") {
        return { type: "string", value: value.value.timezone };
      }
      return undefined;
    }

    case "time": {
      if (property === "time") {
        return { type: "string", value: value.value.time };
      }
      if (property === "timezone") {
        return { type: "string", value: value.value.timezone };
      }
      return undefined;
    }

    case "currency": {
      if (property === "amount") {
        return { type: "number", value: value.value.amount };
      }
      if (property === "code") {
        return { type: "string", value: value.value.code };
      }
      return undefined;
    }

    case "null":
      return undefined;

    default:
      return undefined;
  }
}
