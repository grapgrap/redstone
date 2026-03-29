import type { OperatorDefinition } from "./model";
import type { Value } from "../type-system/model";
import { success } from "../evaluator/model";

export const deepEqual = (a: Value, b: Value): boolean => {
  if (a.type !== b.type) return false;

  // container: array (has items)
  if ("items" in a && "items" in b) {
    const ai = (a as { items: Value[] }).items;
    const bi = (b as { items: Value[] }).items;
    if (ai.length !== bi.length) return false;
    return ai.every((item, index) => deepEqual(item, bi[index]!));
  }

  // container: object (has properties)
  if ("properties" in a && "properties" in b) {
    const ap = (a as { properties: Record<string, Value> }).properties;
    const bp = (b as { properties: Record<string, Value> }).properties;
    const aKeys = Object.keys(ap);
    if (aKeys.length !== Object.keys(bp).length) return false;
    return aKeys.every((key) => key in bp && deepEqual(ap[key]!, bp[key]!));
  }

  // no value field (null)
  if (!("value" in a)) return !("value" in b);
  if (!("value" in b)) return false;

  const av = (a as { value: unknown }).value;
  const bv = (b as { value: unknown }).value;

  // primitive value (string, number, boolean, datetime, ...)
  if (typeof av !== "object" || av === null) return av === bv;

  // structured value (date, time, currency, ...) — compare all fields
  const aObj = av as Record<string, unknown>;
  const bObj = bv as Record<string, unknown>;
  const keys = Object.keys(aObj);
  if (keys.length !== Object.keys(bObj).length) return false;
  return keys.every((key) => aObj[key] === bObj[key]);
};

export const Equalable: OperatorDefinition = {
  name: "equalable",
  operators: ["==", "!="],
  operands: [],
  returnType: { type: "boolean" },
  execute: (operator, operands) => {
    const equal = deepEqual(operands[0]!, operands[1]!);
    return success({ type: "boolean" as const, value: operator === "==" ? equal : !equal });
  },
};
