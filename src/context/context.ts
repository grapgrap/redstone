import type { Value, TypeDefinition, TypeRegistry } from "../type-system/model";
import type { Context } from "./model";

// ─── 구조체 타입 매칭 ─────────────────────────────

const JS_TYPE_MAP: Record<string, string> = {
  string: "string",
  number: "number",
  boolean: "boolean",
};

const matchStructured = (
  obj: Record<string, unknown>,
  structured: TypeDefinition[],
): Value | undefined => {
  const objKeys = Object.keys(obj);

  for (const typeDef of structured) {
    const fields = typeDef.fields!;
    const fieldEntries = Object.entries(fields);

    if (fieldEntries.length !== objKeys.length) continue;

    let matched = true;
    for (const [name, typeExpression] of fieldEntries) {
      if (!(name in obj)) {
        matched = false;
        break;
      }
      const expected = JS_TYPE_MAP[typeExpression.type];
      if (!expected || typeof obj[name] !== expected) {
        matched = false;
        break;
      }
    }

    if (matched) return { type: typeDef.name, value: obj } as Value;
  }

  return undefined;
};

// ─── 값 변환 ──────────────────────────────────────

const toValue = (raw: unknown, structured: TypeDefinition[]): Value => {
  if (raw === null || raw === undefined) return { type: "null" };
  if (typeof raw === "string") return { type: "string", value: raw };
  if (typeof raw === "number") return { type: "number", value: raw };
  if (typeof raw === "boolean") return { type: "boolean", value: raw };

  if (Array.isArray(raw)) {
    return { type: "array", items: raw.map((item) => toValue(item, structured)) };
  }

  if (typeof raw === "object") {
    const asRecord = raw as Record<string, unknown>;

    if (structured.length > 0) {
      const match = matchStructured(asRecord, structured);
      if (match) return match;
    }

    const properties: Record<string, Value> = {};
    for (const [key, val] of Object.entries(asRecord)) {
      properties[key] = toValue(val, structured);
    }
    return { type: "object", properties };
  }

  return { type: "null" };
};

// ─── Context ──────────────────────────────────────

const makeContext = (bindings: Record<string, Value>, parent?: Context): Context => ({
  resolve: (name: string): Value | undefined => {
    if (name in bindings) return bindings[name];
    return parent?.resolve(name);
  },
  withScope: (childBindings: Record<string, Value>): Context =>
    makeContext(childBindings, makeContext(bindings, parent)),
});

export const createContext = (root: Record<string, unknown>, types?: TypeRegistry): Context => {
  const structured = types?.structuredTypes() ?? [];
  const rootValues: Record<string, Value> = {};
  for (const [key, val] of Object.entries(root)) {
    rootValues[key] = toValue(val, structured);
  }
  return makeContext(rootValues);
};
