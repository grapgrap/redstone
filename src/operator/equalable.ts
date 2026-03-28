import type { OperatorDefinition } from "./model";
import type { Value } from "../type-system/model";
import { success } from "../evaluator/model";

export const deepEqual = (a: Value, b: Value): boolean => {
  if (a.type !== b.type) return false;

  if (a.type === "null") return true;

  if (a.type === "string" || a.type === "number" || a.type === "boolean" || a.type === "datetime") {
    return (a as { value: unknown }).value === (b as { value: unknown }).value;
  }

  if (a.type === "currency") {
    const av = (a as { value: { amount: number; code: string } }).value;
    const bv = (b as { value: { amount: number; code: string } }).value;
    return av.amount === bv.amount && av.code === bv.code;
  }

  if (a.type === "date") {
    const av = (a as { value: { date: string; timezone: string } }).value;
    const bv = (b as { value: { date: string; timezone: string } }).value;
    return av.date === bv.date && av.timezone === bv.timezone;
  }

  if (a.type === "time") {
    const av = (a as { value: { time: string; timezone: string } }).value;
    const bv = (b as { value: { time: string; timezone: string } }).value;
    return av.time === bv.time && av.timezone === bv.timezone;
  }

  if (a.type === "array") {
    const ai = (a as { items: Value[] }).items;
    const bi = (b as { items: Value[] }).items;
    if (ai.length !== bi.length) return false;
    return ai.every((item, index) => deepEqual(item, bi[index]!));
  }

  if (a.type === "object") {
    const ap = (a as { properties: Record<string, Value> }).properties;
    const bp = (b as { properties: Record<string, Value> }).properties;
    const aKeys = Object.keys(ap);
    const bKeys = Object.keys(bp);
    if (aKeys.length !== bKeys.length) return false;
    return aKeys.every((key) => key in bp && deepEqual(ap[key]!, bp[key]!));
  }

  return false;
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
