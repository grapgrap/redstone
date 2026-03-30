import type { Value, ArrayValue, NumberValue } from "../type-system/model.js";
import type { LambdaNode } from "../ast/model.js";
import { typeReference, parameterizedType, lambdaType } from "../type-system/type-expression.js";
import { TRUE_VALUE, FALSE_VALUE } from "../type-system/constants.js";
import type { FunctionRegistry, FunctionDefinition, FunctionCallContext } from "./model.js";

// ---- helpers ----

function asArray(v: Value): ArrayValue {
  if (v.type !== "array") {
    throw new Error(`Expected array, got ${v.type}`);
  }
  return v;
}

function asNumber(v: Value): number {
  if (v.type !== "number") {
    throw new Error(`Expected number, got ${v.type}`);
  }
  return v.value;
}

function asLambda(ctx: FunctionCallContext, index: number): LambdaNode {
  const raw = ctx.rawArgs[index];
  if (raw === undefined || raw.type !== "lambda") {
    throw new Error(`Expected lambda at argument index ${String(index)}`);
  }
  return raw;
}

async function evaluateLambda(
  ctx: FunctionCallContext,
  lambda: LambdaNode,
  item: Value,
): Promise<Value> {
  const paramName = lambda.params[0];
  if (paramName === undefined) {
    throw new Error("Lambda must have at least one parameter");
  }
  return ctx.evaluateWithScope(lambda.body, { [paramName]: item });
}

// ---- builtin definitions ----

function filterDefinition(): FunctionDefinition {
  return {
    declaration: {
      name: "filter",
      signature: {
        typeParameters: ["T"],
        parameters: [
          parameterizedType("array", typeReference("T")),
          lambdaType([typeReference("T")], typeReference("boolean")),
        ],
        returnType: parameterizedType("array", typeReference("T")),
      },
    },
    implementation: {
      async execute(args: Value[], ctx: FunctionCallContext): Promise<Value> {
        const arr = asArray(args[0]!);
        const lambda = asLambda(ctx, 1);
        const results: Value[] = [];

        for (const item of arr.value.items) {
          const result = await evaluateLambda(ctx, lambda, item);
          if (result.type === "boolean" && result.value === true) {
            results.push(item);
          }
        }

        return { type: "array", value: { items: results } };
      },
    },
  };
}

function mapDefinition(): FunctionDefinition {
  return {
    declaration: {
      name: "map",
      signature: {
        typeParameters: ["T", "U"],
        parameters: [
          parameterizedType("array", typeReference("T")),
          lambdaType([typeReference("T")], typeReference("U")),
        ],
        returnType: parameterizedType("array", typeReference("U")),
      },
    },
    implementation: {
      async execute(args: Value[], ctx: FunctionCallContext): Promise<Value> {
        const arr = asArray(args[0]!);
        const lambda = asLambda(ctx, 1);
        const results: Value[] = [];

        for (const item of arr.value.items) {
          const result = await evaluateLambda(ctx, lambda, item);
          results.push(result);
        }

        return { type: "array", value: { items: results } };
      },
    },
  };
}

function sumDefinition(): FunctionDefinition {
  return {
    declaration: {
      name: "sum",
      signature: {
        typeParameters: [],
        parameters: [parameterizedType("array", typeReference("number"))],
        returnType: typeReference("number"),
      },
    },
    implementation: {
      execute(args: Value[]): Value {
        const arr = asArray(args[0]!);
        let total = 0;

        for (const item of arr.value.items) {
          total += asNumber(item);
        }

        return { type: "number", value: total } satisfies NumberValue;
      },
    },
  };
}

function anyDefinition(): FunctionDefinition {
  return {
    declaration: {
      name: "any",
      signature: {
        typeParameters: ["T"],
        parameters: [
          parameterizedType("array", typeReference("T")),
          lambdaType([typeReference("T")], typeReference("boolean")),
        ],
        returnType: typeReference("boolean"),
      },
    },
    implementation: {
      async execute(args: Value[], ctx: FunctionCallContext): Promise<Value> {
        const arr = asArray(args[0]!);
        const lambda = asLambda(ctx, 1);

        for (const item of arr.value.items) {
          const result = await evaluateLambda(ctx, lambda, item);
          if (result.type === "boolean" && result.value === true) {
            return TRUE_VALUE;
          }
        }

        return FALSE_VALUE;
      },
    },
  };
}

function everyDefinition(): FunctionDefinition {
  return {
    declaration: {
      name: "every",
      signature: {
        typeParameters: ["T"],
        parameters: [
          parameterizedType("array", typeReference("T")),
          lambdaType([typeReference("T")], typeReference("boolean")),
        ],
        returnType: typeReference("boolean"),
      },
    },
    implementation: {
      async execute(args: Value[], ctx: FunctionCallContext): Promise<Value> {
        const arr = asArray(args[0]!);
        const lambda = asLambda(ctx, 1);

        for (const item of arr.value.items) {
          const result = await evaluateLambda(ctx, lambda, item);
          if (result.type !== "boolean" || result.value !== true) {
            return FALSE_VALUE;
          }
        }

        return TRUE_VALUE;
      },
    },
  };
}

function coalesceDefinition(): FunctionDefinition {
  return {
    declaration: {
      name: "coalesce",
      signature: {
        typeParameters: ["T"],
        parameters: [parameterizedType("optional", typeReference("T")), typeReference("T")],
        returnType: typeReference("T"),
      },
    },
    implementation: {
      execute(args: Value[]): Value {
        const first = args[0] as Value | undefined;
        const second = args[1]!;

        if (first === undefined || first.type === "null") {
          return second;
        }

        return first;
      },
    },
  };
}

// ---- registration ----

export function registerBuiltinFunctions(registry: FunctionRegistry): void {
  registry.register(filterDefinition());
  registry.register(mapDefinition());
  registry.register(sumDefinition());
  registry.register(anyDefinition());
  registry.register(everyDefinition());
  registry.register(coalesceDefinition());
}
