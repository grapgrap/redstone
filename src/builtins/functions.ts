import type { FunctionDefinition } from "../registry";
import type { LambdaNode } from "../ast";
import type { ArrayValue, Value } from "../type-system/values";
import { typeVar, arrayOf, optional, lambda } from "../type-system/type-expression";
import { success, failure } from "../result";

const T = typeVar("T");
const U = typeVar("U");

export const Filter: FunctionDefinition = {
  name: "filter",
  signature: {
    typeParameters: ["T"],
    parameters: [arrayOf(T), lambda([T], { type: "boolean" })],
    returns: arrayOf(T),
  },
  execute: (params, evaluateLambda) => {
    const array = params[0] as ArrayValue;
    const lambdaNode = params[1] as LambdaNode;
    const filtered: Value[] = [];

    for (const item of array.items) {
      const result = evaluateLambda(lambdaNode, { [lambdaNode.params[0]!]: item });
      if (!result.ok) return result;
      if (result.value.type === "boolean" && result.value.value) {
        filtered.push(item);
      }
    }

    return success({ type: "array" as const, items: filtered });
  },
};

export const Map: FunctionDefinition = {
  name: "map",
  signature: {
    typeParameters: ["T", "U"],
    parameters: [arrayOf(T), lambda([T], U)],
    returns: arrayOf(U),
  },
  execute: (params, evaluateLambda) => {
    const array = params[0] as ArrayValue;
    const lambdaNode = params[1] as LambdaNode;
    const mapped: Value[] = [];

    for (const item of array.items) {
      const result = evaluateLambda(lambdaNode, { [lambdaNode.params[0]!]: item });
      if (!result.ok) return result;
      mapped.push(result.value);
    }

    return success({ type: "array" as const, items: mapped });
  },
};

export const Sum: FunctionDefinition = {
  name: "sum",
  signature: {
    typeParameters: [],
    parameters: [arrayOf({ type: "number" })],
    returns: { type: "number" },
  },
  execute: (params) => {
    const array = params[0] as ArrayValue;
    let total = 0;

    for (const item of array.items) {
      if (item.type !== "number") {
        return failure({
          category: "type",
          message: "sum의 요소가 number가 아닙니다",
          node: item as never,
        });
      }
      total += item.value;
    }

    return success({ type: "number" as const, value: total });
  },
};

export const Any: FunctionDefinition = {
  name: "any",
  signature: {
    typeParameters: ["T"],
    parameters: [arrayOf(T), lambda([T], { type: "boolean" })],
    returns: { type: "boolean" },
  },
  execute: (params, evaluateLambda) => {
    const array = params[0] as ArrayValue;
    const lambdaNode = params[1] as LambdaNode;

    for (const item of array.items) {
      const result = evaluateLambda(lambdaNode, { [lambdaNode.params[0]!]: item });
      if (!result.ok) return result;
      if (result.value.type === "boolean" && result.value.value) {
        return success({ type: "boolean" as const, value: true });
      }
    }

    return success({ type: "boolean" as const, value: false });
  },
};

export const Every: FunctionDefinition = {
  name: "every",
  signature: {
    typeParameters: ["T"],
    parameters: [arrayOf(T), lambda([T], { type: "boolean" })],
    returns: { type: "boolean" },
  },
  execute: (params, evaluateLambda) => {
    const array = params[0] as ArrayValue;
    const lambdaNode = params[1] as LambdaNode;

    for (const item of array.items) {
      const result = evaluateLambda(lambdaNode, { [lambdaNode.params[0]!]: item });
      if (!result.ok) return result;
      if (result.value.type !== "boolean" || !result.value.value) {
        return success({ type: "boolean" as const, value: false });
      }
    }

    return success({ type: "boolean" as const, value: true });
  },
};

export const Coalesce: FunctionDefinition = {
  name: "coalesce",
  signature: {
    typeParameters: ["T"],
    parameters: [optional(T), T],
    returns: T,
  },
  execute: (params) => {
    const value = params[0] as Value;
    const defaultValue = params[1] as Value;
    return success(value.type === "null" ? defaultValue : value);
  },
};

export const ToNumber: FunctionDefinition = {
  name: "toNumber",
  signature: {
    typeParameters: [],
    parameters: [{ type: "string" }],
    returns: { type: "number" },
  },
  execute: (params) => {
    const value = params[0] as { type: "string"; value: string };
    const parsed = Number(value.value);

    if (Number.isNaN(parsed)) {
      return failure({
        category: "conversion",
        message: `"${value.value}"를 숫자로 변환할 수 없습니다`,
        node: value as never,
      });
    }

    return success({ type: "number" as const, value: parsed });
  },
};

export const ToString: FunctionDefinition = {
  name: "toString",
  signature: {
    typeParameters: [],
    parameters: [{ type: "number" }],
    returns: { type: "string" },
  },
  execute: (params) => {
    const value = params[0] as { type: "number"; value: number };
    return success({ type: "string" as const, value: String(value.value) });
  },
};
